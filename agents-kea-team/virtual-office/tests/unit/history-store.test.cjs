const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { HistoryStore } = require('../../src/core/history-store.cjs')

test('SQLite keeps execution summaries and activities across restarts and clears them together', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'kea-history-'))
  let store
  try {
    store = new HistoryStore(directory)
    store.recordEvent({ event_id: 'event-start-001', execution_id: 'run-1', timestamp: '2026-12-07T12:00:00.000Z', event_type: 'execution.started', source: 'AGENT_DECLARED', activity: 'Started' }, 'PLANNING')
    store.recordEvent({ event_id: 'event-task-001', execution_id: 'run-1', timestamp: '2026-12-07T12:00:01.000Z', event_type: 'task.created', source: 'AGENT_DECLARED', agent_id: 'kea-frontend', task_id: 'task-1', activity: 'Criar tela' }, 'PLANNING')
    store.recordEvent({ event_id: 'event-task-002', execution_id: 'run-1', timestamp: '2026-12-07T12:00:02.000Z', event_type: 'task.completed', source: 'AGENT_DECLARED', agent_id: 'kea-frontend', task_id: 'task-1', activity: 'Criar tela' }, 'REVIEW')
    store.recordEvent({ event_id: 'event-end-001', execution_id: 'run-1', timestamp: '2026-12-07T12:00:03.000Z', event_type: 'execution.completed', source: 'AGENT_DECLARED', agent_id: 'kea-orchestrator', activity: 'Done' }, 'COMPLETED')
    store.close()

    store = new HistoryStore(directory)
    const [summary] = store.listHistory()
    assert.equal(summary.id, 'run-1')
    assert.equal(summary.status, 'COMPLETED')
    assert.equal(summary.eventCount, 4)
    assert.deepEqual(summary.agents, ['kea-frontend', 'kea-orchestrator'])
    assert.deepEqual(store.listActivities('run-1'), [{ id: 'task-1', title: 'Criar tela', status: 'COMPLETED', agentId: 'kea-frontend' }])
    store.clear()
    assert.deepEqual(store.listHistory(), [])
    assert.deepEqual(store.listActivities('run-1'), [])
  } finally {
    try { store?.close() } finally { fs.rmSync(directory, { recursive: true, force: true }) }
  }
})
