import * as THREE from 'three'

// Loop traced from the user's sketch (pixel coords, y down). Converted to world x/z below.
const SKETCH = [
  [500, 8], [548, 45], [566, 130], [578, 235], [600, 300], [645, 365], [668, 435], [668, 505],
  [640, 560], [590, 592], [515, 600], [455, 585], [412, 552], [360, 528], [260, 530], [160, 540],
  [100, 520], [75, 460], [72, 390], [90, 320], [150, 258], [245, 215], [315, 160], [352, 95],
  [395, 40], [450, 12],
]
const SCALE = 0.5

export const ROAD_HALF = 6
export const SAMPLES = 800

export const curve = new THREE.CatmullRomCurve3(
  SKETCH.map(([x, y]) => new THREE.Vector3((x - 370) * SCALE, 0, (y - 300) * SCALE)),
  true,
  'centripetal',
)

export const points = curve.getSpacedPoints(SAMPLES)
points.pop() // closed curve: last point equals the first
export const tangents = points.map((_, i) => curve.getTangentAt(i / SAMPLES))

export const wrap = (i) => ((i % SAMPLES) + SAMPLES) % SAMPLES
export const normalAt = (i) => ({ x: -tangents[i].z, z: tangents[i].x })

export function nearestIndex(x, z) {
  let best = 0
  let bestD = Infinity
  for (let i = 0; i < SAMPLES; i++) {
    const dx = points[i].x - x
    const dz = points[i].z - z
    const d = dx * dx + dz * dz
    if (d < bestD) { bestD = d; best = i }
  }
  return best
}

export function distToTrack(x, z) {
  const p = points[nearestIndex(x, z)]
  return Math.hypot(p.x - x, p.z - z)
}

export function insideLoop(x, z) {
  let inside = false
  for (let i = 0, j = SAMPLES - 1; i < SAMPLES; j = i++) {
    const a = points[i]
    const b = points[j]
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside
  }
  return inside
}

// +1 if the track normal at i points away from the loop interior.
export function outwardSign(i) {
  const p = points[i]
  const n = normalAt(i)
  return insideLoop(p.x + n.x * 3, p.z + n.z * 3) ? -1 : 1
}

// Yaw that makes local +z face from (x, z) toward a road point `back` samples behind i (the oncoming car).
export function faceOncoming(x, z, i, back) {
  const q = points[wrap(i - back)]
  return Math.atan2(q.x - x, q.z - z)
}

export function billboardSlots(count) {
  return Array.from({ length: count }, (_, k) => {
    const i = Math.round(((k + 0.5) / count) * SAMPLES) % SAMPLES
    const n = normalAt(i)
    const s = outwardSign(i)
    const off = ROAD_HALF + 10
    const x = points[i].x + n.x * s * off
    const z = points[i].z + n.z * s * off
    return { i, road: points[i], pos: { x, z }, yaw: faceOncoming(x, z, i, 30) }
  })
}
