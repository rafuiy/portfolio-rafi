// Sanity checks for adaptive dpr. Run: npm run check
import assert from 'node:assert/strict'
import { nextDpr } from '../src/world/dpr.js'

assert.equal(nextDpr(2, 60, 1.25), 2) // smooth: keep sharp
assert.equal(nextDpr(2, 30, 1.25), 1.75) // slow: one step down
assert.equal(nextDpr(1.25, 20, 1.25), 1.25) // never below the floor
console.log('dpr ok')
