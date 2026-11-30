import { useMemo } from 'react'
import * as THREE from 'three'
import { points, tangents, normalAt, distToTrack, faceOncoming, wrap, SAMPLES, ROAD_HALF } from './track.js'
import { nearBillboard } from './layout.js'
import { getCity } from './City.jsx'
import { mulberry32, glowTexture, signTexture } from './textures.js'

const dummy = new THREE.Object3D()

function instanced(geometry, material, list) {
  const mesh = new THREE.InstancedMesh(geometry, material, list.length)
  list.forEach((t, k) => {
    dummy.position.set(t.x, t.y ?? 0, t.z)
    dummy.rotation.set(0, t.ry ?? 0, 0)
    dummy.scale.setScalar(t.s ?? 1)
    dummy.updateMatrix()
    mesh.setMatrixAt(k, dummy.matrix)
  })
  mesh.instanceMatrix.needsUpdate = true
  mesh.computeBoundingSphere()
  return mesh
}

// Point at signed offset from the road centre at sample i.
const roadside = (i, off) => {
  const n = normalAt(i)
  return { x: points[i].x + n.x * off, z: points[i].z + n.z * off }
}
const clearOfRoad = (p, margin) => distToTrack(p.x, p.z) >= ROAD_HALF + margin
const nearStation = (p, r) => getCity().some((b) => b.type === 'gas' && Math.hypot(b.x - p.x, b.z - p.z) < r)
const clearOfBuildings = (p, pad) => !getCity().some((b) => Math.hypot(b.x - p.x, b.z - p.z) < b.radius + pad)

function buildTrees(rng) {
  const trees = []
  // One loose row on both sides of the road: marks the edge the car is held to, with gaps so the
  // low houses, shops and gas stations behind it stay visible from the low camera.
  for (let i = 0; i < SAMPLES; i += 9) {
    for (const side of [-1, 1]) {
      if (rng() < 0.3) continue
      {
        const p = roadside(wrap(i + Math.floor(rng() * 4)), side * (ROAD_HALF + 5.5 + (rng() - 0.5) * 1.2))
        if (!clearOfRoad(p, 4) || nearBillboard(p.x, p.z, 8) || nearStation(p, 17)) continue
        trees.push({ ...p, s: 0.8 + rng() * 0.6, ry: rng() * 6 })
      }
    }
  }
  // Loose park trees in the gaps between buildings.
  for (let k = 0, park = 0; k < 1500 && park < 220; k++) {
    const p = { x: (rng() - 0.5) * 460, z: (rng() - 0.5) * 460 }
    if (!clearOfRoad(p, 12) || !clearOfBuildings(p, 2) || nearBillboard(p.x, p.z, 10)) continue
    trees.push({ ...p, s: 0.9 + rng() * 0.9, ry: rng() * 6 })
    park++
  }
  return trees
}

function buildLamps() {
  const lamps = []
  for (let i = 0, k = 0; i < SAMPLES; i += 28, k++) {
    const side = k % 2 ? 1 : -1
    const p = roadside(i, side * (ROAD_HALF + 2.2))
    if (!clearOfRoad(p, 1.5) || nearBillboard(p.x, p.z, 12) || nearStation(p, 16)) continue
    const n = normalAt(i)
    const ry = Math.atan2(-side * n.x, -side * n.z) // local +z toward the road
    lamps.push({ ...p, ry, glow: { x: p.x - side * n.x * 2.3, z: p.z - side * n.z * 2.3, y: 0.05 } })
  }
  return lamps
}

function buildFurniture(rng) {
  const out = { bench: [], hydrant: [], bin: [] }
  const kinds = Object.keys(out)
  for (let k = 0; k < 70; k++) {
    const i = Math.floor(rng() * SAMPLES)
    const side = rng() < 0.5 ? -1 : 1
    const p = roadside(i, side * (ROAD_HALF + 3.4))
    if (!clearOfRoad(p, 2.5) || nearBillboard(p.x, p.z, 10) || nearStation(p, 16)) continue
    const n = normalAt(i)
    out[kinds[k % 3]].push({ ...p, ry: Math.atan2(-side * n.x, -side * n.z) })
  }
  return out
}

function buildSigns() {
  const signs = []
  let last = -999
  // Chevrons on the outside of the sharper bends.
  for (let i = 0; i < SAMPLES; i++) {
    const a = tangents[wrap(i - 8)]
    const b = tangents[wrap(i + 8)]
    if (a.angleTo(b) < 0.38 || i - last < 70) continue
    last = i
    const n = normalAt(i)
    const outer = -Math.sign(n.x * (b.x - a.x) + n.z * (b.z - a.z))
    signs.push({ i, kind: 'chevron', off: outer * (ROAD_HALF + 3) })
  }
  for (const [f, kind] of [[0.04, 'speed'], [0.37, 'speed'], [0.71, 'speed'], [0.2, 'park'], [0.84, 'park']]) {
    signs.push({ i: Math.round(f * SAMPLES), kind, off: (kind === 'park' ? -1 : 1) * (ROAD_HALF + 3) })
  }
  return signs
    .map((s) => ({ ...s, ...roadside(s.i, s.off) }))
    .filter((s) => clearOfRoad(s, 1.5) && !nearBillboard(s.x, s.z, 8) && !nearStation(s, 16))
    .map((s) => ({ ...s, ry: faceOncoming(s.x, s.z, s.i, 15) }))
}

function Sign({ s, tex }) {
  return (
    <group position={[s.x, 0, s.z]} rotation-y={s.ry}>
      <mesh position-y={1.3}>
        <cylinderGeometry args={[0.05, 0.05, 2.6, 6]} />
        <meshStandardMaterial color="#4a4f5c" />
      </mesh>
      <mesh position={[0, 2.7, 0.06]}>
        <planeGeometry args={[1.3, 1.3]} />
        <meshStandardMaterial map={tex} transparent alphaTest={0.1} roughness={0.6} />
      </mesh>
    </group>
  )
}

export default function Props() {
  const { meshes, signs, signTex } = useMemo(() => {
    const rng = mulberry32(21)
    const trees = buildTrees(rng)
    const lamps = buildLamps()
    const furniture = buildFurniture(rng)
    const dark = (color) => new THREE.MeshStandardMaterial({ color, roughness: 1 })
    const pole = dark('#4a4f5c')

    const meshes = [
      instanced(new THREE.CylinderGeometry(0.22, 0.32, 2.2, 5).translate(0, 1.1, 0), dark('#3a2c22'), trees),
      instanced(new THREE.IcosahedronGeometry(1.7, 0).scale(1, 1.25, 1).translate(0, 3.6, 0), dark('#1f4234'), trees),
      instanced(new THREE.CylinderGeometry(0.09, 0.13, 7, 6).translate(0, 3.5, 0), pole, lamps),
      instanced(new THREE.BoxGeometry(0.14, 0.14, 2.5).translate(0, 7, 1.2), pole, lamps),
      instanced(
        new THREE.BoxGeometry(0.7, 0.18, 0.9).translate(0, 6.9, 2.35),
        new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffc777', emissiveIntensity: 2 }),
        lamps,
      ),
      instanced(
        new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          map: glowTexture(), color: '#ffb54a', transparent: true, opacity: 0.26,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }),
        lamps.map((l) => l.glow),
      ),
      instanced(new THREE.BoxGeometry(1.8, 0.5, 0.6).translate(0, 0.45, 0), dark('#5a4a3c'), furniture.bench),
      instanced(new THREE.CylinderGeometry(0.22, 0.26, 0.8, 8).translate(0, 0.4, 0), dark('#a8382c'), furniture.hydrant),
      instanced(new THREE.CylinderGeometry(0.34, 0.3, 1, 8).translate(0, 0.5, 0), dark('#3c5a4a'), furniture.bin),
    ]
    const signTex = { chevron: signTexture('chevron'), speed: signTexture('speed'), park: signTexture('park') }
    return { meshes, signs: buildSigns(), signTex }
  }, [])

  return (
    <group>
      {meshes.map((m, k) => <primitive key={k} object={m} />)}
      {signs.map((s, k) => <Sign key={k} s={s} tex={signTex[s.kind]} />)}
    </group>
  )
}

