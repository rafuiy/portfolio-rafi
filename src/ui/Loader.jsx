import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { sideSvg } from '../world/carBody.js'
import content from '../data/content.json'
import Icon from './Icon.jsx'
import { getCity } from '../world/City.jsx'
import { photoLoads } from '../world/textures.js'

const FRAMES_BEFORE_READY = 8 // let the first frames settle before revealing
const PHOTO_WAIT_MS = 8000 // a slow or missing photo must not hold the loader forever
const TEXTURE_SLOTS = ['map', 'emissiveMap', 'alphaMap']

// Lives inside <Canvas>. Does the first-drive work while the loader still covers the scene:
// waits for billboard photos, compiles every shader (also the see-through variant buildings use when fading),
// and uploads every texture to the GPU, so nothing stalls the first lap.
export function SceneReady({ onReady }) {
  const { gl, scene, camera } = useThree()
  const frames = useRef(-1) // -1: still preparing
  useEffect(() => {
    let alive = true
    const timeout = new Promise((r) => setTimeout(r, PHOTO_WAIT_MS))
    ;(async () => {
      await Promise.race([Promise.all(photoLoads), timeout])
      const flip = getCity().flatMap((b) => b.mats).filter((m) => !m.transparent && m.blending === THREE.NormalBlending)
      const setSeeThrough = (on) => flip.forEach((m) => { m.transparent = on; m.needsUpdate = true })
      setSeeThrough(true)
      await gl.compileAsync(scene, camera)
      setSeeThrough(false)
      await gl.compileAsync(scene, camera)
      scene.traverse((o) => {
        for (const m of [o.material].flat()) for (const k of TEXTURE_SLOTS) if (m?.[k]) gl.initTexture(m[k])
      })
      if (alive) frames.current = 0
    })()
    return () => { alive = false }
  }, [gl, scene, camera])
  useFrame(() => {
    if (frames.current >= 0 && ++frames.current === FRAMES_BEFORE_READY) onReady()
  })
  return null
}

// Side view of the scene's car, generated from the same profile as the 3D body, driving along the progress line.
const SIDE = sideSvg()

function LoaderCar() {
  const wheel = (cx) => (
    <g key={cx} className="loader-wheel">
      <circle cx={cx} cy={SIDE.wheelY} r="17.6" fill="#0b0c0f" />
      <circle cx={cx} cy={SIDE.wheelY} r="11" fill="#1c1d22" />
      <path d={`M${cx - 11} ${SIDE.wheelY}h22M${cx} ${SIDE.wheelY - 11}v22`} stroke="#3a3c44" strokeWidth="2" />
    </g>
  )
  return (
    <svg className="intro-car" viewBox="0 0 260 80">
      <defs>
        <linearGradient id="beam" x1="0" x2="1">
          <stop offset="0" stopColor="#fff1d6" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff1d6" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M186 48 L260 36 L260 70 Z" fill="url(#beam)" />
      <g className="loader-body">
        <path d={SIDE.body} fill="#c4261e" />
        <path d={SIDE.glass} fill="#10141b" />
        <rect x="181" y="47" width="8" height="4" rx="2" fill="#fff3d6" />
        <rect x="3" y="41" width="6" height="4" rx="2" fill="#ff3b2f" />
      </g>
      {SIDE.wheels.map(wheel)}
    </svg>
  )
}

const { name } = content.owner

// Welcome screen that doubles as the loader: the copy plays in while the scene prepares underneath,
// and the start button only appears once everything is ready, so the wait reads as an opening.
export default function Loader({ sceneMounted, sceneReady, onDone }) {
  const [fonts, setFonts] = useState(false)
  const [started, setStarted] = useState(false)
  const [gone, setGone] = useState(false)

  useEffect(() => {
    document.fonts.ready.then(() => setFonts(true))
  }, [])

  const ready = fonts && sceneMounted && sceneReady

  const start = () => {
    if (!ready || started) return
    setStarted(true)
    onDone()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    setTimeout(() => setGone(true), reduced ? 0 : 1700) // after .intro fade-out (350 ms delay + 1300 ms)
  }

  if (gone) return null
  return (
    <div className={`intro${started ? ' is-done' : ''}`}>
      <div className="intro-inner">
        <h1 className="intro-title">Halo, saya <em>{name}</em>.</h1>
        <p className="intro-text">Selamat datang di portofolio saya.</p>
        <div className="intro-track" aria-hidden="true">
          <LoaderCar />
          <div className="intro-road" />
        </div>
        <div className="intro-foot" role="status" aria-live="polite">
          {ready ? (
            <button className="intro-start" onClick={start} autoFocus>
              Mulai berkendara <Icon name="arrow" />
            </button>
          ) : (
            <span className="intro-wait">Menyalakan mesin…</span>
          )}
        </div>
      </div>
    </div>
  )
}
