import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { points, nearestIndex, insideLoop, normalAt, outwardSign, SAMPLES, ROAD_HALF } from './track.js'
import { nearBillboard } from './layout.js'
import { mulberry32, windowTexture, glowTexture } from './textures.js'
import { world } from './state.js'

const BOX = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
// Box faces regrouped as [sides, top + bottom]: a two-material box costs 2 draw calls instead of 6.
{
  const idx = BOX.index.array
  const faces = [0, 1, 4, 5, 2, 3].flatMap((f) => Array.from(idx.subarray(f * 6, f * 6 + 6)))
  BOX.setIndex(faces)
  BOX.clearGroups()
  BOX.addGroup(0, 24, 0)
  BOX.addGroup(24, 12, 1)
}
const ROOF = new THREE.ConeGeometry(0.72, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0)
// Gable roof: triangular prism, ridge along local z (gable end faces the road).
const GABLE = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]), {
  depth: 1, bevelEnabled: false,
}).translate(0, 0, -0.5)
const GROUND_GLOW = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)

const FADED = 0.2
const BODY = '#0d1019'
const TOP = '#080a10'
// Low buildings sit in front of the dark towers, so they get a slightly lifted tone to keep their outline.
const LOW = new Set(['house', 'house2', 'shop'])
const BODY_LOW = '#1a2030'
const TOP_LOW = '#2b3245'

// type: [w range, d range, h range, window texture params, units per texture repeat (x, y) or null for 1x1]
const TYPES = {
  tower: { w: [10, 16], d: [10, 16], h: [26, 62], win: [8, 16, 0.12], unit: [6, 12] },
  apartment: { w: [11, 17], d: [9, 13], h: [13, 24], win: [6, 8, 0.15], unit: [8, 10] },
  house: { w: [7, 9], d: [7, 9], h: [4, 5.5], win: [3, 2, 0.3], unit: null },
  house2: { w: [7, 10], d: [7, 9], h: [6.5, 8], win: [3, 3, 0.25], unit: null },
  shop: { w: [9, 12], d: [7, 9], h: [5, 7], win: [4, 2, 0.45], unit: null },
  warehouse: { w: [18, 24], d: [12, 16], h: [7, 9], win: [10, 3, 0.06], unit: null },
}
const AWNINGS = ['#6a3a2c', '#2f5248', '#45405a', '#6b5530']

function pickType(rng, inside, d) {
  const r = rng()
  // Low houses and shops line the road; towers stay in the back rows.
  if (inside) return r < 0.4 ? 'house' : r < 0.6 ? 'house2' : r < 0.85 ? 'shop' : 'apartment'
  if (d < 45) return r < 0.25 ? 'house' : r < 0.4 ? 'house2' : r < 0.7 ? 'shop' : r < 0.85 ? 'warehouse' : 'apartment'
  if (d < 80) return r < 0.45 ? 'apartment' : r < 0.65 ? 'warehouse' : 'tower'
  return r < 0.6 ? 'tower' : 'apartment'
}

function buildCity() {
  const rng = mulberry32(7)
  const range = (a) => a[0] + rng() * (a[1] - a[0])
  const textures = Object.fromEntries(
    Object.entries(TYPES).map(([k, t]) => [k, [1, 2, 3].map((s) => windowTexture(...t.win, s * 31 + k.length))]),
  )
  const items = GAS_AT.map(gasStation)
  for (let gx = -240; gx <= 240; gx += 15) {
    for (let gz = -230; gz <= 230; gz += 15) {
      const x = gx + (rng() - 0.5) * 6
      const z = gz + (rng() - 0.5) * 6
      const i = nearestIndex(x, z)
      const d = Math.hypot(points[i].x - x, points[i].z - z)
      const type = pickType(rng, insideLoop(x, z), d)
      const t = TYPES[type]
      const w = range(t.w)
      const dd = range(t.d)
      const h = range(t.h)
      const radius = Math.hypot(w, dd) / 2
      if (d - radius < ROAD_HALF + 10) continue
      if (nearBillboard(x, z, radius + 10)) continue
      if (items.some((b) => Math.hypot(b.x - x, b.z - z) < b.radius + radius - 1)) continue

      const map = textures[type][Math.floor(rng() * 3)].clone()
      if (t.unit) map.repeat.set(Math.max(1, Math.round(w / t.unit[0])), Math.max(1, Math.round(h / t.unit[1])))
      map.needsUpdate = true
      const side = new THREE.MeshStandardMaterial({
        color: LOW.has(type) ? BODY_LOW : BODY, roughness: 0.95, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.85,
      })
      const top = new THREE.MeshStandardMaterial({ color: LOW.has(type) ? TOP_LOW : TOP, roughness: 1 })
      const mats = [side, top]
      const b = {
        type, x, z, w, d: dd, h, radius, mats, opacity: 1,
        rotY: Math.atan2(points[i].x - x, points[i].z - z), // local +z faces the road
        boxMats: [side, top],
        top,
      }
      if (type === 'tower' && rng() < 0.5) b.crown = 3 + rng() * 6
      if (type === 'house' || type === 'house2') {
        b.roof = 2.2 + rng() * 1.6
        b.gable = rng() < 0.7
        if (rng() < 0.4) b.chimney = [(rng() - 0.5) * b.w * 0.5, (rng() - 0.5) * b.d * 0.4]
        if (rng() < 0.5) {
          b.porch = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffcf8a', emissiveIntensity: 1.6 })
          mats.push(b.porch)
        }
      }
      if (type === 'shop') {
        b.awning = new THREE.MeshStandardMaterial({ color: AWNINGS[Math.floor(rng() * AWNINGS.length)], roughness: 1 })
        b.sign = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffcf8a', emissiveIntensity: 1.1 })
        mats.push(b.awning, b.sign)
      }
      items.push(b)
    }
  }
  return items
}

// Gas stations at fixed points on the loop (fractions of the lap), on the outer side, clear of billboards.
const GAS_AT = [0.19, 0.64]
const STATION = { w: 22, d: 20, h: 6, radius: 15, setback: ROAD_HALF + 13.5 }

function gasStation(f) {
  const i = Math.round(f * SAMPLES) % SAMPLES
  const n = normalAt(i)
  const s = outwardSign(i)
  const x = points[i].x + n.x * s * STATION.setback
  const z = points[i].z + n.z * s * STATION.setback
  const m = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o })
  const lit = (color, emissiveIntensity) => m({ color: '#000', emissive: color, emissiveIntensity })
  const store = windowTexture(6, 2, 0.8, 99)
  const g = {
    canopy: m({ color: '#11141c' }),
    fascia: lit('#e8e2d4', 0.7),
    under: lit('#fff4de', 0.9),
    pillar: m({ color: '#2a2e38' }),
    pump: m({ color: '#2a2e38' }),
    screen: lit('#ffcf8a', 0.8),
    storeSide: m({ color: '#0d1019', emissive: '#ffffff', emissiveMap: store, emissiveIntensity: 0.9 }),
    storeTop: m({ color: '#080a10' }),
    glow: new THREE.MeshBasicMaterial({
      map: glowTexture(), color: '#fff1d6', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  }
  return {
    type: 'gas', x, z, ...STATION, opacity: 1, g,
    mats: Object.values(g),
    rotY: Math.atan2(points[i].x - x, points[i].z - z),
  }
}

// Local +z faces the road: canopy and pumps in front, shop behind.
function GasStation({ b }) {
  const { g } = b
  return (
    <group position={[b.x, 0, b.z]} rotation-y={b.rotY}>
      <mesh geometry={BOX} position={[0, 5, 3]} scale={[14, 0.7, 9]} material={g.canopy} />
      <mesh geometry={BOX} position={[0, 4.98, 3]} scale={[13.4, 0.04, 8.4]} material={g.under} />
      <mesh geometry={BOX} position={[0, 5.15, 7.52]} scale={[14, 0.35, 0.06]} material={g.fascia} />
      {[-5, 5].flatMap((px) => [0.2, 5.8].map((pz) => (
        <mesh key={`${px}${pz}`} geometry={BOX} position={[px, 0, pz]} scale={[0.4, 5, 0.4]} material={g.pillar} />
      )))}
      {[-3, 3].map((px) => (
        <group key={px} position={[px, 0, 3]}>
          <mesh geometry={BOX} scale={[0.9, 1.6, 2.2]} material={g.pump} />
          <mesh geometry={BOX} position={[0, 1.1, 1.11]} scale={[0.6, 0.35, 0.02]} material={g.screen} />
        </group>
      ))}
      <mesh geometry={BOX} position={[0, 0, -6]} scale={[11, 4.5, 6]} material={[g.storeSide, g.storeTop]} />
      <mesh geometry={GROUND_GLOW} position={[0, 0.05, 3]} scale={[22, 1, 18]} material={g.glow} />
    </group>
  )
}

let cache
export const getCity = () => (cache ??= buildCity())

// Does the segment a -> p pass through building b (bounding cylinder)?
function blocks(a, p, b) {
  const sx = p.x - a.x
  const sz = p.z - a.z
  const len2 = sx * sx + sz * sz || 1
  const t = THREE.MathUtils.clamp(((b.x - a.x) * sx + (b.z - a.z) * sz) / len2, 0, 1)
  const cx = a.x + sx * t - b.x
  const cz = a.z + sz * t - b.z
  if (cx * cx + cz * cz > b.radius * b.radius) return false
  return a.y + (p.y - a.y) * t < b.h + (b.crown || b.roof || 0) + 0.5
}

function Building({ b }) {
  if (b.type === 'gas') return <GasStation b={b} />
  return (
    <group position={[b.x, 0, b.z]} rotation-y={b.rotY}>
      <mesh geometry={BOX} scale={[b.w, b.h, b.d]} material={b.boxMats} />
      {b.crown && <mesh geometry={BOX} position-y={b.h} scale={[b.w * 0.6, b.crown, b.d * 0.6]} material={b.boxMats} />}
      {b.roof && (
        b.gable
          ? <mesh geometry={GABLE} position-y={b.h} scale={[b.w * 1.08, b.roof, b.d * 1.04]} material={b.top} />
          : <mesh geometry={ROOF} position-y={b.h} scale={[b.w, b.roof, b.d]} material={b.top} />
      )}
      {b.chimney && <mesh geometry={BOX} position={[b.chimney[0], b.h, b.chimney[1]]} scale={[0.8, b.roof + 0.8, 0.8]} material={b.top} />}
      {b.porch && <mesh geometry={BOX} position={[b.w * 0.25, 2.3, b.d / 2 + 0.05]} scale={[0.35, 0.25, 0.1]} material={b.porch} />}
      {b.awning && (
        <>
          <mesh geometry={BOX} position={[0, b.h * 0.5, b.d / 2 + 0.9]} scale={[b.w * 0.9, 0.25, 1.8]} material={b.awning} />
          <mesh geometry={BOX} position={[0, b.h - 1.3, b.d / 2]} scale={[b.w * 0.6, 0.8, 0.12]} material={b.sign} />
        </>
      )}
    </group>
  )
}

export default function City() {
  const items = useMemo(getCity, [])
  const car = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ camera }, dt) => {
    car.copy(world.car).setY(1)
    const k = Math.min(1, dt * 8)
    for (const b of items) {
      const hit = blocks(camera.position, car, b) || (world.hasFocus && blocks(camera.position, world.focus, b))
      const target = hit ? FADED : 1
      if (Math.abs(target - b.opacity) < 0.002) continue
      b.opacity += (target - b.opacity) * k
      const fading = b.opacity < 0.98
      for (const m of b.mats) {
        m.opacity = b.opacity
        m.depthWrite = !fading
        // Opaque unless fading: opaque meshes draw front to back and skip hidden pixels, a big saving on phones.
        if (m.blending === THREE.NormalBlending && m.transparent !== fading) {
          m.transparent = fading
          m.needsUpdate = true
        }
      }
    }
  })

  return items.map((b, k) => <Building key={k} b={b} />)
}
