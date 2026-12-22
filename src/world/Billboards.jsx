import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import content from '../data/content.json'
import { slots, CONTACT_FIELDS, PHOTO_SIZE, contactLabel } from './layout.js'
import { billboardTexture, contactTexture, glowTexture } from './textures.js'
import { world } from './state.js'

export const PANEL_Y = 13
// Panel brightness multiplier, ramped by distance to the car. > 1 so only billboards cross the bloom threshold.
const DIM = 1.1
const LIT = 1.75
const NEAR = 12 // full brightness inside this distance
// Photos stay below the bloom threshold so their text stays readable; only placeholder posters glow.
const PHOTO_DIM = 0.8
const PHOTO_LIT = 0.95
const FAR = 70 // base brightness beyond this distance

const frameMat = new THREE.MeshStandardMaterial({ color: '#15171d', roughness: 0.7, metalness: 0.4 })
const glowTex = glowTexture()
const PANEL = new THREE.PlaneGeometry(16, 8)
const LAMP = new THREE.BoxGeometry(1.6, 0.18, 0.3)

  const [dim, lit] = slot.project.billboard || slot.project.image ? [PHOTO_DIM, PHOTO_LIT] : [DIM, LIT]
function Billboard({ slot }) {
  const { panel, lamp, glow } = useMemo(() => {
    const p = slot.project
    const map = p.kind === 'contact' ? contactTexture(content.owner, CONTACT_FIELDS, contactLabel) : billboardTexture(p, PHOTO_SIZE)
    return {
      panel: new THREE.MeshBasicMaterial({ map, toneMapped: false }),
      lamp: new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff1d6', emissiveIntensity: 2 }),
      glow: new THREE.MeshBasicMaterial({
        map: glowTex, color: p.color, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false,
      }),
    }
  }, [slot])

  useFrame(() => {
    const d = Math.hypot(slot.road.x - world.car.x, slot.road.z - world.car.z)
    const t = 1 - THREE.MathUtils.smoothstep(d, NEAR, FAR)
    panel.color.setScalar(THREE.MathUtils.lerp(dim, lit, t))
    lamp.emissiveIntensity = THREE.MathUtils.lerp(2, 5, t)
    glow.opacity = THREE.MathUtils.lerp(0.12, 0.32, t)
  })

  // Both faces carry the poster, so the billboard reads when driving the loop in either direction.
  const face = (back) => (
    <group rotation-y={back ? Math.PI : 0} position-z={back ? -0.7 : 0}>
      <mesh geometry={PANEL} material={panel} />
      {[-5.5, 0, 5.5].map((x) => (
        <mesh key={x} geometry={LAMP} material={lamp} position={[x, 4.75, 0.7]} />
      ))}
    </group>
  )

  return (
    <group position={[slot.pos.x, 0, slot.pos.z]} rotation-y={slot.yaw}>
      {[-4.5, 4.5].map((x) => (
        <mesh key={x} position={[x, 4.6, -0.35]} material={frameMat}>
          <cylinderGeometry args={[0.22, 0.28, 9.2, 8]} />
        </mesh>
      ))}
      <group position-y={PANEL_Y}>
        <mesh position-z={-0.35} material={frameMat}>
          <boxGeometry args={[16.8, 8.8, 0.6]} />
        </mesh>
        {face(false)}
        {face(true)}
      </group>
      <mesh position={[0, 0.06, 0]} rotation-x={-Math.PI / 2} material={glow}>
        <planeGeometry args={[22, 22]} />
      </mesh>
    </group>
  )
}

export default function Billboards() {
  return slots.map((s) => <Billboard key={s.project.id} slot={s} />)
}
