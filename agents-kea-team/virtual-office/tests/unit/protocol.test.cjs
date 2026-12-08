const test = require('node:test')
const assert = require('node:assert/strict')
const { AGENTS } = require('../../src/core/agents.cjs')
const { sanitizeEvent, applyEvent, createOfficeState, toJSON } = require('../../src/core/event-protocol.cjs')

const event = (overrides = {}) => ({ schema_version: 1, event_id: 'event-000001', execution_id: 'run-001', timestamp: '2026-12-07T12:00:00Z', event_type: 'agent.status.changed', source: 'AGENT_DECLARED', agent_id: 'kea-frontend', status: 'WORKING', activity: 'Implementando interface', ...overrides })

test('registry includes the six declared Kea roles', () => {
  assert.deepEqual(AGENTS.map((agent) => agent.id), ['kea-orchestrator', 'kea-architect', 'kea-frontend', 'kea-backend', 'kea-qa', 'kea-business'])
})

test('event validation redacts personal identifiers and preserves safe fields', () => {
  const safe = sanitizeEvent(event({ activity: 'Contato celso@example.com CPF 123.456.789-01' }))
  assert.equal(safe.activity, 'Contato [redacted] CPF [redacted]')
  assert.equal(safe.agent_id, 'kea-frontend')
})

test('event validation rejects unknown agents and unsupported types', () => {
  assert.throws(() => sanitizeEvent(event({ agent_id: 'kea-sales' })), /Unknown agent_id/)
  assert.throws(() => sanitizeEvent(event({ event_type: 'agent.telepathic' })), /Unsupported event_type/)
})

test('state machine rejects invalid transitions and deduplicates IDs and sequence', () => {
  const state = createOfficeState()
  assert.equal(applyEvent(state, sanitizeEvent(event({ status: 'WORKING', sequence: 1 }))), true)
  assert.equal(state.agents.get('kea-frontend').status, 'WORKING')
  assert.equal(applyEvent(state, sanitizeEvent(event({ event_id: 'event-000002', status: 'IDLE', sequence: 2 }))), true)
  assert.equal(state.agents.get('kea-frontend').status, 'UNKNOWN')
  assert.equal(applyEvent(state, sanitizeEvent(event({ event_id: 'event-000001', sequence: 3 }))), false)
  assert.equal(applyEvent(state, sanitizeEvent(event({ event_id: 'event-000003', sequence: 1 }))), false)
})

test('workflow statuses are validated and displayed as event-backed agent state', () => {
  const state = createOfficeState()
  const analyzing = sanitizeEvent(event({ status: 'ANALYZING', activity: 'Analisando requisitos' }))
  assert.equal(applyEvent(state, analyzing), true)
  assert.equal(toJSON(state).agents.find((agent) => agent.id === 'kea-frontend').status, 'ANALYZING')
  assert.throws(() => sanitizeEvent(event({ status: 'SIMULATING' })), /Unknown status/)
  const complete = sanitizeEvent(event({ event_id: 'event-000002', status: 'COMPLETED', activity: 'Analise concluida' }))
  assert.equal(applyEvent(state, complete), true)
  assert.equal(state.agents.get('kea-frontend').status, 'COMPLETED')
})

test('delegation records a validated recipient and updates both stations', () => {
  const state = createOfficeState()
  const handoff = sanitizeEvent(event({ event_type: 'agent.delegated', status: undefined, agent_id: 'kea-orchestrator', target_agent_id: 'kea-qa', activity: 'Revisar implementacao' }))
  assert.equal(applyEvent(state, handoff), true)
  assert.equal(state.agents.get('kea-orchestrator').status, 'COLLABORATING')
  assert.equal(state.agents.get('kea-qa').status, 'QUEUED')
  assert.equal(state.events[0].target_agent_id, 'kea-qa')
  assert.throws(() => sanitizeEvent(event({ target_agent_id: 'kea-sales' })), /Unknown target_agent_id/)
})

test('activity tasks remain available after execution starts so a queue can resume', () => {
  const state = createOfficeState()
  assert.equal(applyEvent(state, sanitizeEvent(event({ event_id: 'task-create-001', event_type: 'task.created', task_id: 'task-queue-1', activity: 'Primeira atividade' }))), true)
  assert.equal(applyEvent(state, sanitizeEvent(event({ event_id: 'execution-next-1', execution_id: 'run-002', event_type: 'execution.started', agent_id: 'kea-orchestrator', status: 'PLANNING', activity: 'Iniciando atividade' }))), true)
  assert.equal(state.tasks.get('task-queue-1').title, 'Primeira atividade')
})

test('progress remains unknown until tasks have been recorded', () => {
  const state = createOfficeState()
  assert.equal(toJSON(state).progress, null)
  applyEvent(state, sanitizeEvent(event({ event_id: 'task-000001', event_type: 'task.created', task_id: 'task-1', sequence: 1 })))
  applyEvent(state, sanitizeEvent(event({ event_id: 'task-000002', event_type: 'task.completed', task_id: 'task-1', sequence: 2 })))
  assert.equal(toJSON(state).progress, 100)
})
