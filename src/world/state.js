import * as THREE from 'three'

// Per-frame shared state between scene parts. Kept out of React to avoid re-renders every frame.
export const world = {
  car: new THREE.Vector3(),
  focus: new THREE.Vector3(),
  hasFocus: false,
  ready: false, // input is ignored until the loader has gone
}

// Phones and tablets: smaller GPUs, so the scene trades some sharpness for a steady frame rate.
export const LOW_POWER = matchMedia('(pointer: coarse)').matches

export const input = { joyX: 0, joyY: 0, keys: new Set(), touched: false }

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
}

addEventListener('keydown', (e) => {
  const k = KEYMAP[e.code]
  if (!k) return
  e.preventDefault()
  input.keys.add(k)
  input.touched = true
})
addEventListener('keyup', (e) => input.keys.delete(KEYMAP[e.code]))
addEventListener('blur', () => input.keys.clear())

export function readInput() {
  const k = input.keys
  const throttle = input.joyY + (k.has('up') ? 1 : 0) - (k.has('down') ? 1 : 0)
  const steer = input.joyX + (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0)
  return { throttle: THREE.MathUtils.clamp(throttle, -1, 1), steer: THREE.MathUtils.clamp(steer, -1, 1) }
}
