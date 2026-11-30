import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'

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

const STEPS = ['Memuat huruf', 'Membangun kota', 'Menyalakan lampu']

export default function Loader({ name, sceneMounted, sceneReady, onDone }) {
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
      <div className="loader-inner">
        <p className="loader-name">{name}</p>
        <div className="loader-bar" aria-hidden="true">
          <span style={{ transform: `scaleX(${done / STEPS.length})` }} />
        </div>
        <p className="loader-step">
          <span className="num">{done}/{STEPS.length}</span> {finished ? 'Siap. Selamat berkendara' : STEPS[done]}
        </p>
      </div>
    </div>
  )
}
