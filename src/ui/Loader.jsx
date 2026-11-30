import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { sideSvg } from '../world/carBody.js'

const FRAMES_BEFORE_READY = 8 // let shaders compile and the first frames settle before revealing

// Lives inside <Canvas>: compiles every material up front, then reports after a few real frames.
export function SceneReady({ onReady }) {
  const { gl, scene, camera } = useThree()
  const frames = useRef(0)
  useEffect(() => {
    gl.compile(scene, camera)
  }, [gl, scene, camera])
  useFrame(() => {
    if (++frames.current === FRAMES_BEFORE_READY) onReady()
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
    <svg className="loader-car" viewBox="0 0 260 80">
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

const STEPS = ['Memuat huruf', 'Membangun kota', 'Menyalakan lampu']

export default function Loader({ sceneMounted, sceneReady, onDone }) {
  const [fonts, setFonts] = useState(false)
  const [gone, setGone] = useState(false)

  useEffect(() => {
    document.fonts.ready.then(() => setFonts(true))
  }, [])

  const done = [fonts, sceneMounted, sceneReady].filter(Boolean).length
  const finished = done === STEPS.length

  useEffect(() => {
    if (!finished) return
    onDone()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const id = setTimeout(() => setGone(true), reduced ? 0 : 700)
    return () => clearTimeout(id)
  }, [finished, onDone])

  if (gone) return null
  return (
    <div className={`loader${finished ? ' is-done' : ''}`} role="status" aria-live="polite">
      <div className="loader-inner" style={{ '--p': done / STEPS.length }}>
        <div className="loader-track" aria-hidden="true">
          <LoaderCar />
          <div className="loader-road" />
        </div>
        <p className="loader-step">
          <span className="num">{done}/{STEPS.length}</span> {finished ? 'Siap. Selamat berkendara' : STEPS[done]}
        </p>
      </div>
    </div>
  )
}
