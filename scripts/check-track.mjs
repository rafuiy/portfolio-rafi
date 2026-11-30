// Sanity checks for track geometry helpers. Run: npm run check
import assert from 'node:assert/strict'
import { points, SAMPLES, ROAD_HALF, nearestIndex, distToTrack, insideLoop, billboardSlots } from '../src/world/track.js'

assert.equal(points.length, SAMPLES)
assert.equal(nearestIndex(points[123].x, points[123].z), 123)
assert.ok(insideLoop(0, 0), 'origin should be inside the loop')
assert.ok(!insideLoop(400, 400), 'far corner should be outside the loop')

const slots = billboardSlots(10)
for (const s of slots) {
  assert.ok(distToTrack(s.pos.x, s.pos.z) > ROAD_HALF + 5, 'billboard must sit off the road')
  assert.ok(!insideLoop(s.pos.x, s.pos.z), 'billboard must sit outside the loop')
}
const len = points.reduce((a, p, i) => a + p.distanceTo(points[(i + 1) % SAMPLES]), 0)
console.log(`track ok: length ${len.toFixed(0)} units, ${slots.length} billboards`)
