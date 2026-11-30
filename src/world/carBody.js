import * as THREE from 'three'

// Stylised two-door fastback coupe, lofted from cross-sections along its length
// (z: -2.3 rear .. +2.3 front, y up, x across). Low resolution and flat-shaded faces on purpose,
// so it sits with the low-poly trees and buildings instead of looking like a photo-real car.

const { smoothstep, lerp, clamp } = THREE.MathUtils
export const HALF_LEN = 2.3
const ROOF_Y = 1.32
const ROOF_HALF_W = 0.62 // cabin much narrower than the body: strong tumblehome
export const WHEEL_Z = 1.42
export const WHEEL_R = 0.44

// Shoulder line: long hood falling to the nose, rear deck rising into a ducktail lip.
export function beltY(z) {
  if (z > 0.9) return lerp(0.92, 0.66, smoothstep(z, 0.9, HALF_LEN))
  if (z < -1.7) return lerp(0.98, 1.06, smoothstep(-z, 1.7, 2.12)) - 0.18 * smoothstep(-z, 2.18, HALF_LEN)
  return lerp(0.98, 0.92, (z + 1.7) / 2.6)
}

// Greenhouse: raked windshield, short roof, long fastback slope down to the deck.
function roofY(z) {
  if (z > 0.15 && z <= 0.9) return 0.92 + (ROOF_Y - 0.92) * Math.sin(((0.9 - z) / 0.75) * (Math.PI / 2))
  if (z >= -0.45 && z <= 0.15) return ROOF_Y
  if (z >= -1.7 && z < -0.45) return 0.98 + (ROOF_Y - 0.98) * (1 - (1 - (z + 1.7) / 1.25) ** 1.6)
  return 0
}

export const topY = (z) => Math.max(beltY(z), roofY(z))
// Wide rear hips over the back wheels.
export const halfWidth = (z) =>
  0.95 * (1 - 0.1 * smoothstep(Math.abs(z), 1.7, HALF_LEN)) + 0.03 * Math.exp(-(((z + WHEEL_Z) / 0.45) ** 2))
export const bottomY = (z) => 0.26 + 0.12 * smoothstep(Math.abs(z), 1.95, HALF_LEN)
const hoodBulge = (z) => 0.035 * smoothstep(z, 0.95, 1.2) * (1 - smoothstep(z, 1.9, 2.2))

const K = 12 // points per half cross-section: low on purpose for the faceted look

function halfSection(z) {
  const w = halfWidth(z)
  const y0 = bottomY(z)
  const belt = beltY(z)
  const top = topY(z)
  const h = top - belt
  const s = clamp(h / 0.3, 0, 1)
  const ctrl = [
    [0, y0],
    [w * 0.82, y0],
    [w * 0.99, y0 + 0.12],
    [w, (y0 + belt) / 2 + 0.04],
    [w * 0.95, belt],
    [lerp(w * 0.72, ROOF_HALF_W, s), belt + Math.max(h * 0.8, 0.015)],
    [lerp(w * 0.42, ROOF_HALF_W * 0.7, s), top + 0.03],
    [0, top + 0.04 + hoodBulge(z)],
  ]
  return new THREE.CatmullRomCurve3(ctrl.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getPoints(K - 1)
}

const PAINT = new THREE.Color('#c4261e')
const GLASS = new THREE.Color('#10141b')
const TRIM = new THREE.Color('#15161a')
const ARCH = new THREE.Color('#060607')

export function colorAt(x, y, z) {
  const ax = Math.abs(x)
  const w = halfWidth(z)
  const belt = beltY(z)
  const top = topY(z)
  if (y < bottomY(z) + 0.09) return TRIM
  if (ax > w * 0.8 && [-WHEEL_Z, WHEEL_Z].some((zc) => Math.hypot(z - zc, y - WHEEL_R) < 0.54)) return ARCH
  const v = (z - 0.62) * 0.8 // side vent: a short dark slash behind the front wheel
  if (ax > w * 0.85 && z > 0.62 && z < 0.82 && y > 0.5 + v && y < 0.62 + v) return TRIM
  if (y > belt + 0.03 && top - belt > 0.1) {
    const side = z > -0.85 && z < 0.8 && y < top - 0.035 && ax > ROOF_HALF_W * 0.72
    const windshield = z > 0.2 && z < 0.85 && ax < ROOF_HALF_W * 0.9
    const rear = z > -1.55 && z < -0.5 && ax < ROOF_HALF_W * 0.85
    if (side || windshield || rear) return GLASS
  }
  return PAINT
}

export function buildCarBody() {
  // Stations along the length, plus two shrinking caps at each end to round off nose and tail.
  const stations = []
  const N = 44
  stations.push([-HALF_LEN - 0.08, 0.2], [-HALF_LEN - 0.05, 0.65])
  for (let k = 0; k <= N; k++) stations.push([lerp(-HALF_LEN, HALF_LEN, k / N), 1])
  stations.push([HALF_LEN + 0.05, 0.65], [HALF_LEN + 0.08, 0.2])

  const ring = 2 * (K - 1) // right half bottom->top, then left half top->bottom (centres shared)
  const pos = []
  const centre = (z) => (bottomY(z) + topY(z)) / 2
  for (const [z, scale] of stations) {
    const zz = clamp(z, -HALF_LEN, HALF_LEN)
    const half = halfSection(zz)
    const cy = centre(zz)
    for (const p of [...half, ...half.slice(1, -1).reverse().map((q) => new THREE.Vector3(-q.x, q.y, 0))]) {
      pos.push(p.x * scale, cy + (p.y - cy) * scale, z)
    }
  }
  const idx = []
  for (let s = 0; s < stations.length - 1; s++) {
    for (let r = 0; r < ring; r++) {
      const a = s * ring + r
      const b = s * ring + ((r + 1) % ring)
      idx.push(a, b, a + ring, b, b + ring, a + ring) // outward-facing
    }
  }
  const cap = (s) => {
    pos.push(0, centre(clamp(stations[s][0], -HALF_LEN, HALF_LEN)), stations[s][0])
    return pos.length / 3 - 1
  }
  const rearC = cap(0)
  const frontC = cap(stations.length - 1)
  const last = (stations.length - 1) * ring
  for (let r = 0; r < ring; r++) {
    idx.push(rearC, (r + 1) % ring, r)
    idx.push(frontC, last + r, last + ((r + 1) % ring))
  }

  const indexed = new THREE.BufferGeometry()
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  indexed.setIndex(idx)
  // Non-indexed: every face gets its own flat normal. Colour is taken per quad (its two triangles
  // together), so window and trim edges step cleanly instead of zig-zagging.
  const g = indexed.toNonIndexed()
  const p = g.attributes.position
  const col = new Float32Array(p.count * 3)
  const quadTris = (stations.length - 1) * ring * 2
  for (let t = 0; t < p.count / 3; t++) {
    const first = t < quadTris ? t - (t % 2) : t // quad: both triangles share one colour
    const n = t < quadTris ? 6 : 3
    let cx = 0, cy = 0, cz = 0
    for (let v = first * 3; v < first * 3 + n; v++) { cx += p.getX(v); cy += p.getY(v); cz += p.getZ(v) }
    const c = colorAt(cx / n, cy / n, clamp(cz / n, -HALF_LEN, HALF_LEN))
    for (let v = 0; v < 3; v++) col.set([c.r, c.g, c.b], (t * 3 + v) * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.computeVertexNormals()
  // One normal per quad: each facet reads as a single flat panel, with no sawtooth highlights
  // from the two triangles of a non-planar quad catching light differently.
  const nrm = g.attributes.normal
  for (let t = 0; t < quadTris; t += 2) {
    let nx = 0, ny = 0, nz = 0
    for (let v = t * 3; v < t * 3 + 6; v++) { nx += nrm.getX(v); ny += nrm.getY(v); nz += nrm.getZ(v) }
    const len = Math.hypot(nx, ny, nz) || 1
    for (let v = t * 3; v < t * 3 + 6; v++) nrm.setXYZ(v, nx / len, ny / len, nz / len)
  }
  return g
}

// Side silhouette as SVG paths (40px per metre, front to the right), for the loading screen car.
export function sideSvg() {
  const X = (z) => ((z + 2.4) * 40).toFixed(1)
  const Y = (y) => (75 - y * 40).toFixed(1)
  const zs = Array.from({ length: 47 }, (_, k) => -HALF_LEN + (k * 2 * HALF_LEN) / 46)
  const r = (0.54 * 40).toFixed(1)
  const yb = bottomY(0)
  const dz = Math.sqrt(0.54 ** 2 - (yb - WHEEL_R) ** 2)
  const arch = (zc) => `L${X(zc + dz)} ${Y(yb)} A${r} ${r} 0 0 0 ${X(zc - dz)} ${Y(yb)} `
  const body =
    `M${X(-HALF_LEN)} ${Y(bottomY(-HALF_LEN))} ` +
    zs.map((z) => `L${X(z)} ${Y(topY(z))}`).join(' ') +
    ` L${X(HALF_LEN)} ${Y(bottomY(HALF_LEN))} ` +
    arch(WHEEL_Z) + arch(-WHEEL_Z) + 'Z'
  const wz = zs.filter((z) => z > -0.85 && z < 0.8)
  const glass =
    wz.map((z, k) => `${k ? 'L' : 'M'}${X(z)} ${Y(topY(z) - 0.06)}`).join(' ') +
    ' ' + [...wz].reverse().map((z) => `L${X(z)} ${Y(beltY(z) + 0.05)}`).join(' ') + ' Z'
  return { body, glass, wheels: [X(-WHEEL_Z), X(WHEEL_Z)], wheelY: Y(WHEEL_R) }
}
