const test = require('node:test')
const assert = require('node:assert/strict')
const { recoverInterruptedTasks, createTaskRunReporter, taskEndEvent, isInFlight } = require('../../src/core/task-guardrails.cjs')
const { taskColumnFor } = require('../../webview/board-rules.js')

const task = (overrides = {}) => ({ id: 'TASK-1', title: 'Atividade', status: 'QUEUED', kanbanColumn: 'BACKLOG', priority: false, agentId: '', ...overrides })

test('a failed or cancelled run emits task.blocked and returns the task to To Do', async () => {
  const events = []
  const moved = []
  const report = createTaskRunReporter({ taskContext: task({ status: 'WORKING' }), runId: 'RUN-1', receive: (event) => events.push(event), moveToTodo: async (id) => moved.push(id) })
  assert.equal(await report(false), true)
  assert.equal(events[0].event_type, 'task.blocked')
  assert.equal(events[0].task_id, 'TASK-1')
  assert.deepEqual(moved, ['TASK-1'])
})

test('a successful run emits task.completed and leaves the task where the run put it', async () => {
  const events = []
  const moved = []
  const report = createTaskRunReporter({ taskContext: task(), runId: 'RUN-2', receive: (event) => events.push(event), moveToTodo: async (id) => moved.push(id) })
  await report(true)
  assert.equal(events[0].event_type, 'task.completed')
  assert.equal(events[0].status, 'COMPLETED')
  assert.deepEqual(moved, [])
})

test('spawn error and close both firing report the outcome exactly once', async () => {
  const events = []
  const moved = []
  const report = createTaskRunReporter({ taskContext: task(), runId: 'RUN-3', receive: (event) => events.push(event), moveToTodo: async (id) => moved.push(id) })
  await report(false)
  await report(false)
  assert.equal(events.length, 1)
  assert.deepEqual(moved, ['TASK-1'])
})

test('runs without a task context never report task outcomes', async () => {
  const events = []
  const report = createTaskRunReporter({ taskContext: null, runId: 'RUN-4', receive: (event) => events.push(event), moveToTodo: async () => assert.fail('must not move') })
  assert.equal(await report(false), false)
  assert.equal(events.length, 0)
})

test('task.blocked is reported with an activity that names the To Do return', () => {
  const event = taskEndEvent({ runId: 'RUN-5', taskContext: task({ title: 'Login' }), succeeded: false, timestamp: '2026-01-01T00:00:00.000Z' })
  assert.equal(event.event_id, 'task-end-RUN-5')
  assert.match(event.activity, /To Do/)
  assert.match(event.activity, /Login/)
})

test('tasks left in progress with no owning run are recovered to To Do', () => {
  const tasks = [
    task({ id: 'A', status: 'WORKING' }),
    task({ id: 'B', status: 'IN_TEST' }),
    task({ id: 'C', status: 'COMPLETED' }),
    task({ id: 'D', status: 'QUEUED' }),
  ]
  const recovered = recoverInterruptedTasks(tasks, null)
  assert.deepEqual(recovered, ['A', 'B'])
  assert.equal(tasks[0].status, 'BLOCKED')
  assert.equal(tasks[0].kanbanColumn, 'TODO')
  assert.equal(tasks[2].status, 'COMPLETED')
  assert.equal(tasks[3].status, 'QUEUED')
})

test('the task owned by the active run is not recovered', () => {
  const tasks = [task({ id: 'A', status: 'WORKING' }), task({ id: 'B', status: 'WORKING' })]
  assert.deepEqual(recoverInterruptedTasks(tasks, 'A'), ['B'])
  assert.equal(tasks[0].status, 'WORKING')
})

test('isInFlight covers exactly the in-progress and in-test statuses', () => {
  assert.equal(isInFlight('WORKING'), true)
  assert.equal(isInFlight('IN_TEST'), true)
  for (const status of ['QUEUED', 'BLOCKED', 'COMPLETED']) assert.equal(isInFlight(status), false)
})

test('In Progress shows only the task whose run is executing', () => {
  assert.equal(taskColumnFor(task({ id: 'A', status: 'WORKING' }), 'A'), 'IN_PROGRESS')
  assert.equal(taskColumnFor(task({ id: 'A', status: 'IN_TEST' }), 'A'), 'IN_TEST')
  assert.equal(taskColumnFor(task({ id: 'A', status: 'WORKING' }), null), 'TODO')
  assert.equal(taskColumnFor(task({ id: 'A', status: 'WORKING' }), 'B'), 'TODO')
  assert.equal(taskColumnFor(task({ id: 'A', status: 'IN_TEST' }), null), 'TODO')
})

test('blocked and interrupted tasks render in To Do; completed tasks in Done', () => {
  assert.equal(taskColumnFor(task({ status: 'BLOCKED' }), null), 'TODO')
  assert.equal(taskColumnFor(task({ status: 'COMPLETED' }), null), 'DONE')
})

test('backlog, priority and assigned tasks keep their column rules', () => {
  assert.equal(taskColumnFor(task({ kanbanColumn: 'BACKLOG' }), null), 'BACKLOG')
  assert.equal(taskColumnFor(task({ kanbanColumn: 'TODO' }), null), 'TODO')
  assert.equal(taskColumnFor(task({ priority: true }), null), 'TODO')
  assert.equal(taskColumnFor(task({ agentId: 'kea-backend' }), null), 'TODO')
})
