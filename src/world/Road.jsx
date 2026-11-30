import { useMemo } from 'react'
import * as THREE from 'three'
import { points, tangents, SAMPLES, ROAD_HALF } from './track.js'
import { roadTexture } from './textures.js'

const DASH_LENGTH = 12 // world units per texture repeat along the road

function ribbon(half, y) {
  const pos = []
  const uv = []
  const idx = []
  let along = 0
  for (let k = 0; k <= SAMPLES; k++) {
    const i = k % SAMPLES
    if (k > 0) along += points[i].distanceTo(points[k - 1])
    const p = points[i]
    const nx = -tangents[i].z
    const nz = tangents[i].x
    pos.push(p.x + nx * half, y, p.z + nz * half, p.x - nx * half, y, p.z - nz * half)
    uv.push(0, along / DASH_LENGTH, 1, along / DASH_LENGTH)
    if (k < SAMPLES) idx.push(2 * k, 2 * k + 2, 2 * k + 1, 2 * k + 1, 2 * k + 2, 2 * k + 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export default function Road() {
  const { road, shoulder, tex } = useMemo(
    () => ({ road: ribbon(ROAD_HALF, 0.03), shoulder: ribbon(ROAD_HALF + 2.6, 0.015), tex: roadTexture() }),
    [],
  )
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[900, 900]} />
        <meshStandardMaterial color="#121620" roughness={1} />
      </mesh>
      <mesh geometry={shoulder}>
        <meshStandardMaterial color="#262a36" roughness={1} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={road}>
        <meshStandardMaterial map={tex} roughness={0.85} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}
