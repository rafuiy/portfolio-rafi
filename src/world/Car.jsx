import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { points, tangents, nearestIndex, normalAt, ROAD_HALF } from './track.js'
import { slots } from './layout.js'
import { PANEL_Y } from './Billboards.jsx'
import { world, readInput } from './state.js'

const MAX_SPEED = 30
const REVERSE_SPEED = 9
const ACCEL = 20
const BRAKE = 40
const TURN = 1.7
const LIMIT = ROAD_HALF - 1.3 // car centre stays this far from the road centre line
const OPEN_R = 22
const CLOSE_R = 30
const FOCUS_R = 75
// Low camera looking up past the car so billboards sit in the upper half of the frame.
const CAM_BACK = 12.5
const CAM_UP = 3.6
const CAM_AHEAD = 22
const LOOK_UP = 5.5

const WHEEL_R = 0.42
const WHEELS = [[0.86, -1.35], [-0.86, -1.35], [0.86, 1.35], [-0.86, 1.35]] // [x, z]; last two steer

// Side profile (x = length, y = height) extruded across the car's width, with bevels for rounded edges.
function extrudeSide(shape, width, bevel) {
  const depth = width - bevel * 2
  return new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 6, curveSegments: 20,
  })
    .translate(0, 0, -depth / 2)
    .rotateY(-Math.PI / 2) // profile x -> world +z (forward)
}

function bodyShape() {
  const s = new THREE.Shape()
  s.moveTo(-2.15, 0.42)
  s.lineTo(-2.22, 0.82)
  s.quadraticCurveTo(-2.2, 1.12, -1.8, 1.14)
  s.lineTo(1.2, 1.12)
  s.quadraticCurveTo(2.0, 1.06, 2.22, 0.84)
  s.quadraticCurveTo(2.3, 0.56, 2.12, 0.42)
  s.lineTo(1.97, 0.42)
  s.absarc(1.35, 0.42, 0.62, 0, Math.PI, false) // front wheel arch
  s.lineTo(-0.73, 0.42)
  s.absarc(-1.35, 0.42, 0.62, 0, Math.PI, false) // rear wheel arch
  s.lineTo(-2.15, 0.42)
  return s
}

function cabinShape() {
  const s = new THREE.Shape()
  s.moveTo(-1.45, 1.08)
  s.quadraticCurveTo(-1.0, 1.62, -0.45, 1.64)
  s.lineTo(0.3, 1.64)
  s.quadraticCurveTo(0.78, 1.6, 1.22, 1.08)
  s.lineTo(-1.45, 1.08)
  return s
}

const paint = new THREE.MeshStandardMaterial({ color: '#c4261e', emissive: '#5a0d09', emissiveIntensity: 0.6, roughness: 0.3, metalness: 0.25 })
const glass = new THREE.MeshStandardMaterial({ color: '#0f1218', roughness: 0.08, metalness: 0.8 })
const tyre = new THREE.MeshStandardMaterial({ color: '#0b0c0f', roughness: 0.9 })
const rim = new THREE.MeshStandardMaterial({ color: '#8a8f99', roughness: 0.35, metalness: 0.8 })
const headMat = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff3d6', emissiveIntensity: 4 })
const tailMat = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ff3b2f', emissiveIntensity: 2.5 })

const GEO = {
  body: extrudeSide(bodyShape(), 1.9, 0.16),
  cabin: extrudeSide(cabinShape(), 1.6, 0.14),
  roof: new RoundedBoxGeometry(1.0, 0.05, 1.36, 2, 0.02),
  tyre: new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.3, 32).rotateZ(Math.PI / 2),
  rim: new THREE.CylinderGeometry(0.26, 0.26, 0.31, 24).rotateZ(Math.PI / 2),
  head: new RoundedBoxGeometry(0.5, 0.13, 0.08, 2, 0.04),
  tail: new RoundedBoxGeometry(0.55, 0.12, 0.08, 2, 0.04),
}

export default function Car({ onNear }) {
  const group = useRef()
  const wheels = useRef([])
  const spot = useRef()
  const target = useMemo(() => new THREE.Object3D(), [])
  const s = useRef({ x: points[0].x, z: points[0].z, yaw: Math.atan2(tangents[0].x, tangents[0].z), speed: 0, spin: 0, near: null })
  const look = useMemo(() => new THREE.Vector3(), [])
  const camGoal = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    spot.current.target = target
  }, [target])

  useFrame(({ camera }, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20)
    const c = s.current
    const { throttle, steer } = world.ready ? readInput() : { throttle: 0, steer: 0 }

    if (throttle > 0) c.speed += throttle * ACCEL * dt
    else if (throttle < 0) c.speed += throttle * (c.speed > 0 ? BRAKE : ACCEL * 0.6) * dt
    c.speed -= c.speed * (throttle === 0 ? 1.2 : 0.25) * dt
    c.speed = THREE.MathUtils.clamp(c.speed, -REVERSE_SPEED, MAX_SPEED)

    c.yaw -= steer * TURN * dt * THREE.MathUtils.clamp(c.speed / 8, -1, 1)
    const fx = Math.sin(c.yaw)
    const fz = Math.cos(c.yaw)
    c.x += fx * c.speed * dt
    c.z += fz * c.speed * dt

    // Keep the car on the road: clamp its sideways offset from the centre line.
    const i = nearestIndex(c.x, c.z)
    const n = normalAt(i)
    const lat = (c.x - points[i].x) * n.x + (c.z - points[i].z) * n.z
    if (Math.abs(lat) > LIMIT) {
      const push = lat - Math.sign(lat) * LIMIT
      c.x -= n.x * push
      c.z -= n.z * push
      c.speed *= 1 - Math.min(1, dt * 2)
    }

    group.current.position.set(c.x, 0, c.z)
    group.current.rotation.y = c.yaw
    c.spin += (c.speed * dt) / WHEEL_R
    wheels.current.forEach((w, k) => {
      w.rotation.set(c.spin, k > 1 ? -steer * 0.4 : 0, 0, 'YXZ')
    })
    world.car.set(c.x, 0, c.z)

    // Billboard proximity with hysteresis so the popup does not flicker at the edge.
    let nearest = null
    let best = Infinity
    for (const b of slots) {
      const d = Math.hypot(b.road.x - c.x, b.road.z - c.z)
      if (d < best) { best = d; nearest = b }
    }
    const nearId = best < OPEN_R || (c.near === nearest.project.id && best < CLOSE_R) ? nearest.project.id : null
    if (nearId !== c.near) {
      c.near = nearId
      onNear(nearId)
    }
    world.hasFocus = best < FOCUS_R
    world.focus.set(nearest.pos.x, PANEL_Y, nearest.pos.z)

    const fov = camera.aspect < 1 ? 66 : 50 // portrait phones need a wider view to see road and billboard
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix() }
    const k = c.placed ? 1 - Math.exp(-dt * 4) : 1 // first frame: snap, no fly-in through the trees
    c.placed = true
    camGoal.set(c.x - fx * CAM_BACK, CAM_UP, c.z - fz * CAM_BACK)
    camera.position.lerp(camGoal, k)
    look.lerp(camGoal.set(c.x + fx * CAM_AHEAD, LOOK_UP, c.z + fz * CAM_AHEAD), Math.min(1, k * 1.5))
    camera.lookAt(look)
  })

  return (
    <group ref={group}>
      <mesh geometry={GEO.body} material={paint} />
      <mesh geometry={GEO.cabin} material={glass} />
      <mesh geometry={GEO.roof} material={paint} position={[0, 1.77, -0.08]} />
      {WHEELS.map(([x, z], k) => (
        <group key={k} position={[x, WHEEL_R, z]} ref={(el) => (wheels.current[k] = el)}>
          <mesh geometry={GEO.tyre} material={tyre} />
          <mesh geometry={GEO.rim} material={rim} />
        </group>
      ))}
      {[-0.6, 0.6].map((x) => (
        <group key={x}>
          <mesh geometry={GEO.head} material={headMat} position={[x, 0.86, 2.34]} rotation-x={-0.2} />
          <mesh geometry={GEO.tail} material={tailMat} position={[x, 0.92, -2.37]} />
        </group>
      ))}
      <spotLight ref={spot} position={[0, 1.2, 2]} color="#fff1d6" intensity={420} distance={60} angle={0.5} penumbra={0.6} decay={1.6} />
      <primitive object={target} position={[0, 0, 16]} />
    </group>
  )
}
