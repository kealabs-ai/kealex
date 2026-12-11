const test = require('node:test')
const assert = require('node:assert/strict')
const { ActivityQueue, pendingActivities } = require('../../src/core/activity-queue.cjs')

test('activity queue runs one item at a time in insertion order', () => {
  const queue = new ActivityQueue()
  const first = { id: 'task-1', status: 'QUEUED' }
  const second = { id: 'task-2', status: 'QUEUED' }
  assert.equal(queue.enqueue([first, second]), true)
  assert.equal(queue.count, 2)
  assert.equal(queue.takeNext(), first)
  assert.equal(queue.takeNext(), null)
  assert.equal(queue.count, 2)
  assert.deepEqual(queue.finish(true), { finished: first, hasNext: true })
  assert.equal(queue.takeNext(), second)
  assert.deepEqual(queue.finish(true), { finished: second, hasNext: false })
  assert.equal(queue.count, 0)
})

test('a failed activity stops the batch and pending selection skips completed tasks', () => {
  const queue = new ActivityQueue()
  const tasks = [
    { id: 'done', status: 'COMPLETED' },
    { id: 'retry', status: 'BLOCKED' },
    { id: 'pending', status: 'QUEUED' },
  ]
  assert.deepEqual(pendingActivities(tasks).map((task) => task.id), ['retry', 'pending'])
  queue.enqueue(tasks.slice(1))
  assert.equal(queue.takeNext(), tasks[1])
  assert.deepEqual(queue.finish(false), { finished: tasks[1], hasNext: false })
  assert.equal(queue.count, 0)
})
