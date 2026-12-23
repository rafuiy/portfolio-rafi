import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import content from '../data/content.json'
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

const { name } = content.owner
const HELLO = 'Halo, saya '
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches
const PLAY_MS = 4300 // greeting, rings and the typed word; keep in step with the delays in .intro (styles.css)
const EXIT_MS = 1500 // .intro.is-done fade (250 ms delay + 1200 ms)

// One span per character so CSS can type them in, each one on its own --i delay step.
const chars = (text, from = 0) => [...text].map((c, i) => (
  <span key={i} className="type-ch" style={{ '--i': from + i }}><span>{c}</span></span>
))

// Welcome screen that doubles as the loader: it plays while the scene prepares underneath,
// then hands over by itself once both the animation and the scene are done.
export default function Loader({ sceneMounted, sceneReady, onDone }) {
  const [fonts, setFonts] = useState(false)
  const [played, setPlayed] = useState(false)
  const [gone, setGone] = useState(false)

  useEffect(() => {
    document.fonts.ready.then(() => setFonts(true))
  }, [])

  // The animation starts with the fonts (no fallback-font flash), so time it from there.
  useEffect(() => {
    if (!fonts) return
    const id = setTimeout(() => setPlayed(true), REDUCED ? 0 : PLAY_MS)
    return () => clearTimeout(id)
  }, [fonts])

  const done = played && sceneMounted && sceneReady
  useEffect(() => {
    if (!done) return
    onDone()
    const id = setTimeout(() => setGone(true), REDUCED ? 0 : EXIT_MS)
    return () => clearTimeout(id)
  }, [done, onDone])

  if (gone) return null
  return (
    <div className={`intro${done ? ' is-done' : ''}`}>
      <div className="intro-glow" aria-hidden="true"><i /><i /><i /></div>
      {fonts && (
        <div className="intro-stage">
          <svg className="intro-rings" viewBox="-500 -300 1000 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            {[[0, -330, 250], [0, 330, 250], [-560, 0, 300], [560, 0, 300]].map(([x, y, r], k) => (
              <g key={k} className="ring" style={{ '--k': k }}>
                <circle cx={x} cy={y} r={r} />
                <circle className="ring-streak" cx={x} cy={y} r={r} pathLength="100" />
              </g>
            ))}
            <circle className="intro-spark" r="6" />
          </svg>
          <p className="intro-hello" aria-hidden="true">
            {chars(HELLO)}
            <em>{chars(name, HELLO.length)}</em>
          </p>
          <h1 className="intro-word">
            <span className="sr-only">Halo, saya {name}. Portfolio</span>
            <span aria-hidden="true">{chars('Portfolio')}</span>
          </h1>
        </div>
      )}
      <p className={`intro-wait${played && !done ? ' is-on' : ''}`} role="status">
        {played && !done ? 'Menyiapkan kota…' : ''}
      </p>
    </div>
  )
}
