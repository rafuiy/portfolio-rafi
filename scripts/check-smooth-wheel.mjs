// Self-check for attachSmoothWheel with a fake element and a manual 60fps clock. Run: npm run check
import assert from 'node:assert/strict'
import { attachSmoothWheel } from '../src/ui/useSmoothWheel.js'

let handler
const el = { scrollTop: 0, scrollHeight: 1000, clientHeight: 400, addEventListener: (_, h) => (handler = h), removeEventListener() {} }
let queued = null
let t = 0
attachSmoothWheel(el, (fn) => ((queued = fn), 1), () => {}, () => t)
const run = (frames) => { for (let i = 0; i < frames && queued; i++) { const fn = queued; queued = null; t += 16.7; fn(t) } }
const wheel = (deltaY) => { let prevented = false; handler({ deltaY, deltaMode: 0, ctrlKey: false, preventDefault: () => (prevented = true) }); return prevented }

assert.ok(wheel(100), 'wheel is taken over')
run(1)
assert.ok(el.scrollTop > 0 && el.scrollTop < 100, 'moves part of the way on the first frame, not a jump')
run(120)
assert.equal(el.scrollTop, 100, 'settles exactly on the target')
assert.equal(queued, null, 'stops requesting frames once settled')
wheel(5000)
run(200)
assert.equal(el.scrollTop, 600, 'clamped to the scrollable range')
el.scrollTop = 50 // native scroll (drag, keyboard) while idle
wheel(10)
run(200)
assert.equal(el.scrollTop, 60, 'resyncs to the native position before easing')
console.log('smooth wheel ok')
