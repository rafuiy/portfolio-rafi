import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { EffectComposer, Bloom, ToneMapping, Vignette, SMAA } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import content from './data/content.json'
import Road from './world/Road.jsx'
import City from './world/City.jsx'
import Props from './world/Props.jsx'
import Billboards from './world/Billboards.jsx'
import Car from './world/Car.jsx'
import { world, LOW_POWER } from './world/state.js'
import { nextDpr } from './world/dpr.js'
import { entries } from './world/layout.js'
import Loader, { SceneReady } from './ui/Loader.jsx'
import Joystick from './ui/Joystick.jsx'
import Popup from './ui/Popup.jsx'
import ProjectList from './ui/ProjectList.jsx'

const { projects } = content
const SKY = '#0a0e1a'
const POPUP_EXIT_MS = 240 // matches .popup.is-leaving in styles.css
// Touch devices start at up to 2x (sharp on phone screens) and fall back toward 1.25x only if frames drop.
const MOBILE_DPR = Math.min(devicePixelRatio, 2)
const MOBILE_DPR_MIN = Math.min(MOBILE_DPR, 1.25)

function AdaptiveDpr() {
  const setDpr = useThree((s) => s.setDpr)
  const m = useRef({ dpr: MOBILE_DPR, frames: 0, time: -1 }) // first second after the loader skipped
  useFrame((_, delta) => {
    const s = m.current
    if (!world.ready || delta > 0.25) return // loader frames and hidden-tab gaps are not real driving frames
    s.time += delta
    if (s.time <= 0) return
    s.frames++
    if (s.time < 1) return
    const dpr = nextDpr(s.dpr, s.frames / s.time, MOBILE_DPR_MIN)
    if (dpr !== s.dpr) setDpr((s.dpr = dpr))
    s.frames = 0
    s.time = 0
  })
  return null
}

export default function App() {
  const [nearId, setNearId] = useState(null)
  const [pinnedId, setPinnedId] = useState(null) // opened from the list; stays until closed
  const [dismissedId, setDismissedId] = useState(null) // closed while still parked next to it
  const [listOpen, setListOpen] = useState(false)
  const [sceneMounted, setSceneMounted] = useState(false)
  const [sceneReady, setSceneReady] = useState(false)

  const shownId = pinnedId ?? (nearId !== dismissedId ? nearId : null)
  // Keep the last popup mounted for its exit animation after shownId clears.
  const [renderedId, setRenderedId] = useState(null)
  const leaving = shownId === null && renderedId !== null
  useEffect(() => {
    if (shownId !== null) return setRenderedId(shownId)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const id = setTimeout(() => setRenderedId(null), reduced ? 0 : POPUP_EXIT_MS)
    return () => clearTimeout(id)
  }, [shownId])
  const shownIndex = entries.findIndex((p) => p.id === (shownId ?? renderedId))

  const onNear = useCallback((id) => {
    setNearId(id)
    setDismissedId(null)
  }, [])

  const onLoaded = useCallback(() => {
    world.ready = true
    // Warm the cache so a popup's photo is already there while the panel slides in.
    for (const p of projects) if (p.image) new Image().src = p.image
  }, [])

  const close = useCallback(() => {
    if (listOpen) setListOpen(false)
    else if (pinnedId) setPinnedId(null)
    else setDismissedId(nearId)
  }, [listOpen, pinnedId, nearId])

  // Paint the loader first; building the city blocks the main thread for a moment.
  useEffect(() => {
    const id = requestAnimationFrame(() => setTimeout(() => setSceneMounted(true), 60))
    return () => cancelAnimationFrame(id)
  }, [])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && close()
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [close])

  return (
    <>
      {sceneMounted && (
        <Canvas dpr={LOW_POWER ? MOBILE_DPR : [1, 1.75]} gl={{ antialias: false }} camera={{ fov: 50, near: 0.5, far: 360, /* fog is solid sky colour from 340 */ position: [0, 30, -40] }}>
          <color attach="background" args={[SKY]} />
          <fog attach="fog" args={[SKY, 110, 340]} />
          <hemisphereLight args={['#3a4a7a', '#141824', 1.6]} />
          <directionalLight position={[-80, 120, -40]} color="#a9b8e6" intensity={0.8} />
          <Road />
          <City />
          <Props />
          <Billboards />
          <Car onNear={onNear} />
          <SceneReady onReady={() => setSceneReady(true)} />
          {LOW_POWER && <AdaptiveDpr />}
          <EffectComposer multisampling={LOW_POWER ? 0 : 4}>
            <Bloom mipmapBlur intensity={1.1} luminanceThreshold={0.95} luminanceSmoothing={0.2} />
            <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
            <Vignette offset={0.3} darkness={0.6} />
            {/* MSAA at phone resolutions is too costly; SMAA smooths edges for a fraction of it. */}
            {LOW_POWER && <SMAA />}
          </EffectComposer>
        </Canvas>
      )}

      <button className="all-btn" onClick={() => setListOpen(true)}>
        Semua project <span className="num">{projects.length}</span>
      </button>

      <Joystick />

      {shownIndex >= 0 && !listOpen && (
        <Popup key={entries[shownIndex].id} project={entries[shownIndex]} leaving={leaving} onClose={close} />
      )}
      {listOpen && (
        <ProjectList
          projects={projects}
          contact={entries[entries.length - 1]}
          onClose={close}
          onPick={(id) => { setPinnedId(id); setListOpen(false) }}
        />
      )}
      <Loader sceneMounted={sceneMounted} sceneReady={sceneReady} onDone={onLoaded} />
    </>
  )
}
