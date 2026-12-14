const test = require('node:test')
const assert = require('node:assert/strict')
const { MOTION_STATUSES, isMotionStatus } = require('../../webview/motion.js')
const { STATES } = require('../../src/core/agents.cjs')

test('every working status from the event protocol animates the character', () => {
  for (const status of ['ANALYZING', 'PLANNING', 'WORKING', 'IMPLEMENTING', 'COLLABORATING', 'REVIEWING', 'VALIDATING', 'TESTING', 'WAITING_CORRECTION']) {
    assert.equal(isMotionStatus(status), true, `${status} should animate`)
  }
  assert.equal(MOTION_STATUSES.length, 9)
})

test('non-working statuses never animate the character', () => {
  const still = STATES.filter((status) => !MOTION_STATUSES.includes(status))
  assert.ok(still.includes('IDLE') && still.includes('QUEUED') && still.includes('COMPLETED') && still.includes('FAILED') && still.includes('UNKNOWN'))
  for (const status of still) assert.equal(isMotionStatus(status), false, `${status} must not animate`)
})

test('workflow phase names are not treated as agent motion', () => {
  for (const phase of ['DISCOVERY', 'BUSINESS', 'ARCHITECTURE', 'DEVELOPMENT', 'IMPLEMENTATION', 'TESTING_PHASE', 'CONSOLIDATION', 'REVIEW']) {
    assert.equal(isMotionStatus(phase), false, `phase ${phase} must not drive motion`)
  }
})

test('motion statuses are a closed set that exists in the protocol', () => {
  for (const status of MOTION_STATUSES) assert.ok(STATES.includes(status), `${status} is not a protocol state`)
  assert.equal(Object.isFrozen(MOTION_STATUSES), true)
})
