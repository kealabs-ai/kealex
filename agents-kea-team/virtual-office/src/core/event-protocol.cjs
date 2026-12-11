const { AGENTS, STATES } = require('./agents.cjs')

const AGENT_IDS = new Set(AGENTS.map((agent) => agent.id))
const EVENT_TYPES = new Set([
  'execution.started', 'execution.completed', 'execution.failed', 'execution.cancelled', 'workflow.phase.changed',
  'task.created', 'task.assigned', 'task.started', 'task.completed', 'task.blocked', 'agent.activated',
  'agent.status.changed', 'agent.activity.changed', 'agent.delegated', 'agent.review.started',
  'agent.review.completed', 'agent.failed', 'agent.completed', 'test.started', 'test.passed', 'test.failed',
  'build.started', 'build.completed', 'security.issue.detected', 'approval.required', 'approval.resolved',
  'integration.disconnected', 'integration.tested',
])
const SENSITIVE = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g,
  /\b(?:bearer\s+)[A-Z0-9._~+/-]+=*/gi,
  /\b(?:api[_ -]?key|token|password|secret)\s*[:=]\s*\S+/gi,
]
const TRANSITIONS = {
  IDLE: ['AWAITING', 'QUEUED', 'ANALYZING', 'PLANNING', 'WORKING', 'IMPLEMENTING', 'COLLABORATING', 'REVIEWING', 'VALIDATING', 'TESTING', 'NOT_APPLICABLE', 'DISCONNECTED', 'UNKNOWN'],
  AWAITING: ['QUEUED', 'ANALYZING', 'PLANNING', 'WORKING', 'IMPLEMENTING', 'VALIDATING', 'TESTING', 'NOT_APPLICABLE', 'BLOCKED', 'UNKNOWN', 'DISCONNECTED'],
  QUEUED: ['IDLE', 'ANALYZING', 'PLANNING', 'WORKING', 'IMPLEMENTING', 'WAITING', 'WAITING_CORRECTION', 'BLOCKED', 'CANCELLED', 'UNKNOWN', 'DISCONNECTED'],
  ANALYZING: ['PLANNING', 'WORKING', 'IMPLEMENTING', 'COLLABORATING', 'REVIEWING', 'VALIDATING', 'TESTING', 'WAITING', 'WAITING_CORRECTION', 'BLOCKED', 'FAILED', 'COMPLETED', 'NOT_APPLICABLE', 'CANCELLED', 'UNKNOWN', 'DISCONNECTED'],
  PLANNING: ['ANALYZING', 'WORKING', 'IMPLEMENTING', 'COLLABORATING', 'REVIEWING', 'VALIDATING', 'TESTING', 'WAITING', 'WAITING_CORRECTION', 'BLOCKED', 'FAILED', 'COMPLETED', 'NOT_APPLICABLE', 'CANCELLED', 'UNKNOWN', 'DISCONNECTED'],
  WORKING: ['COLLABORATING', 'IMPLEMENTING', 'REVIEWING', 'VALIDATING', 'TESTING', 'WAITING', 'WAITING_CORRECTION', 'BLOCKED', 'FAILED', 'COMPLETED', 'NOT_APPLICABLE', 'CANCELLED', 'UNKNOWN', 'DISCONNECTED'],
  IMPLEMENTING: ['WORKING', 'COLLABORATING', 'REVIEWING', 'VALIDATING', 'TESTING', 'WAITING', 'WAITING_CORRECTION', 'BLOCKED', 'FAILED', 'COMPLETED', 'CANCELLED', 'UNKNOWN', 'DISCONNECTED'],
  COLLABORATING: ['WORKING', 'IMPLEMENTING', 'REVIEWING', 'VALIDATING', 'TESTING', 'WAITING', 'WAITING_CORRECTION', 'BLOCKED', 'FAILED', 'COMPLETED', 'CANCELLED', 'UNKNOWN', 'DISCONNECTED'],
  REVIEWING: ['WORKING', 'IMPLEMENTING', 'VALIDATING', 'TESTING', 'WAITING', 'WAITING_CORRECTION', 'BLOCKED', 'FAILED', 'COMPLETED', 'CANCELLED', 'UNKNOWN', 'DISCONNECTED'],
  VALIDATING: ['WORKING', 'IMPLEMENTING', 'REVIEWING', 'TESTING', 'WAITING', 'WAITING_CORRECTION', 'BLOCKED', 'FAILED', 'COMPLETED', 'CANCELLED', 'UNKNOWN', 'DISCONNECTED'],
  TESTING: ['WORKING', 'IMPLEMENTING', 'REVIEWING', 'VALIDATING', 'WAITING', 'WAITING_CORRECTION', 'BLOCKED', 'FAILED', 'COMPLETED', 'CANCELLED', 'UNKNOWN', 'DISCONNECTED'],
  WAITING: ['QUEUED', 'ANALYZING', 'PLANNING', 'WORKING', 'IMPLEMENTING', 'COLLABORATING', 'REVIEWING', 'VALIDATING', 'TESTING', 'WAITING_CORRECTION', 'BLOCKED', 'FAILED', 'COMPLETED', 'CANCELLED', 'UNKNOWN', 'DISCONNECTED'],
  WAITING_CORRECTION: ['QUEUED', 'ANALYZING', 'PLANNING', 'WORKING', 'IMPLEMENTING', 'REVIEWING', 'VALIDATING', 'TESTING', 'BLOCKED', 'FAILED', 'COMPLETED', 'CANCELLED', 'UNKNOWN', 'DISCONNECTED'],
  NOT_APPLICABLE: ['QUEUED', 'ANALYZING', 'PLANNING', 'UNKNOWN', 'DISCONNECTED'],
  BLOCKED: ['QUEUED', 'ANALYZING', 'PLANNING', 'WORKING', 'IMPLEMENTING', 'VALIDATING', 'TESTING', 'WAITING', 'WAITING_CORRECTION', 'FAILED', 'COMPLETED', 'CANCELLED', 'UNKNOWN', 'DISCONNECTED'],
  FAILED: ['IDLE', 'QUEUED', 'UNKNOWN', 'DISCONNECTED'],
  COMPLETED: ['IDLE', 'QUEUED', 'UNKNOWN', 'DISCONNECTED'],
  CANCELLED: ['IDLE', 'QUEUED', 'UNKNOWN', 'DISCONNECTED'],
  UNKNOWN: STATES.filter((status) => status !== 'UNKNOWN'),
  DISCONNECTED: ['IDLE', 'QUEUED', 'UNKNOWN', 'DISCONNECTED'],
}
function sanitizeText(value, max = 240) {
  if (typeof value !== 'string') return ''
  let output = value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()
  for (const pattern of SENSITIVE) output = output.replace(pattern, '[redacted]')
  return output.slice(0, max)
}
function sanitizeEvent(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Event must be an object')
  if (input.schema_version !== 1) throw new Error('Unsupported schema_version')
  if (typeof input.event_id !== 'string' || input.event_id.length < 8 || input.event_id.length > 100) throw new Error('Invalid event_id')
  if (typeof input.execution_id !== 'string' || !/^[A-Za-z0-9._:-]{1,100}$/.test(input.execution_id)) throw new Error('Invalid execution_id')
  if (!EVENT_TYPES.has(input.event_type)) throw new Error('Unsupported event_type')
  if (!['RUNTIME_OBSERVED', 'AGENT_DECLARED', 'SIMULATED'].includes(input.source)) throw new Error('Invalid source')
  if (typeof input.timestamp !== 'string' || Number.isNaN(Date.parse(input.timestamp))) throw new Error('Invalid timestamp')
  const event = {
    schema_version: 1,
    event_id: input.event_id,
    execution_id: input.execution_id,
    timestamp: new Date(input.timestamp).toISOString(),
    event_type: input.event_type,
    source: input.source,
    activity: sanitizeText(input.activity, 240),
  }
  if (input.agent_id !== undefined) {
    if (!AGENT_IDS.has(input.agent_id)) throw new Error('Unknown agent_id')
    event.agent_id = input.agent_id
  }
  if (input.target_agent_id !== undefined) {
    if (!AGENT_IDS.has(input.target_agent_id)) throw new Error('Unknown target_agent_id')
    event.target_agent_id = input.target_agent_id
  }
  if (input.status !== undefined) {
    if (!STATES.includes(input.status)) throw new Error('Unknown status')
    event.status = input.status
  }
  if (input.phase !== undefined) event.phase = sanitizeText(input.phase, 60).toUpperCase().replace(/[^A-Z0-9_ -]/g, '')
  if (input.task_id !== undefined) event.task_id = sanitizeText(input.task_id, 100)
  if (input.sequence !== undefined && Number.isSafeInteger(input.sequence) && input.sequence >= 0) event.sequence = input.sequence
  if (input.progress !== undefined && Number.isFinite(input.progress) && input.progress >= 0 && input.progress <= 100) event.progress = input.progress
  if (input.error !== undefined) event.error = sanitizeText(input.error, 240)
  if (input.result !== undefined) event.result = sanitizeText(input.result, 240)
  return event
}
function applyEvent(state, event) {
  if (state.seen.has(event.event_id)) return false
  state.seen.add(event.event_id)
  if (event.sequence !== undefined) {
    const last = state.sequence.get(event.execution_id) ?? -1
    if (event.sequence <= last) return false
    state.sequence.set(event.execution_id, event.sequence)
  }
  if (event.phase) state.phase = event.phase
  if (event.event_type === 'execution.started') {
    state.executionId = event.execution_id
    state.startedAt = event.timestamp
    state.phase = event.phase || 'PLANNING'
    for (const agent of state.agents.values()) {
      agent.status = 'IDLE'
      agent.activity = 'Aguardando atividade registrada'
      agent.taskId = null
    }
  }
  if (event.task_id) {
    const task = state.tasks.get(event.task_id) || { id: event.task_id, title: event.activity || event.task_id, status: 'QUEUED' }
    if (event.event_type === 'task.completed') task.status = 'COMPLETED'
    else if (event.event_type === 'task.blocked') task.status = 'BLOCKED'
    else if (event.event_type === 'task.started') task.status = 'WORKING'
    else if (event.event_type === 'task.created' || event.event_type === 'task.assigned') task.status = 'QUEUED'
    else if (event.event_type.startsWith('test.') || event.event_type.startsWith('build.')) {
      if (task.status !== 'COMPLETED') task.status = 'IN_TEST'
    } else if (event.event_type === 'workflow.phase.changed') {
      if (task.status !== 'COMPLETED') {
        task.status = /TEST|VALIDAT|QA/.test(event.phase || '') ? 'IN_TEST' : 'WORKING'
      }
    } else if (event.agent_id && task.status !== 'COMPLETED') {
      const agentStatus = event.status || (event.event_type === 'agent.review.started' ? 'REVIEWING' : '')
      if (['TESTING', 'VALIDATING'].includes(agentStatus)) task.status = 'IN_TEST'
      else if (['ANALYZING', 'PLANNING', 'WORKING', 'IMPLEMENTING', 'COLLABORATING', 'REVIEWING', 'WAITING_CORRECTION'].includes(agentStatus)) task.status = 'WORKING'
    }
    if (event.agent_id) task.agentId = event.agent_id
    state.tasks.set(event.task_id, task)
  }
  if (event.agent_id) {
    const agent = state.agents.get(event.agent_id)
    if (agent) {
      let nextStatus = event.status
      if (!nextStatus && ['agent.activated', 'agent.review.started'].includes(event.event_type)) nextStatus = 'WORKING'
      if (!nextStatus && event.event_type === 'agent.delegated') nextStatus = 'COLLABORATING'
      if (!nextStatus && event.event_type === 'test.started') nextStatus = 'TESTING'
      if (!nextStatus && ['agent.completed', 'agent.review.completed'].includes(event.event_type)) nextStatus = 'COMPLETED'
      if (!nextStatus && event.event_type === 'agent.failed') nextStatus = 'FAILED'
      if (nextStatus && nextStatus !== agent.status) {
        if ((TRANSITIONS[agent.status] || []).includes(nextStatus)) agent.status = nextStatus
        else {
          agent.status = 'UNKNOWN'
          agent.activity = 'Transição de estado inválida; aguardando nova atualização'
        }
      }
      agent.activity = event.activity || agent.activity
      agent.taskId = event.task_id || agent.taskId
      agent.updatedAt = event.timestamp
      agent.source = event.source
    }
  }
  if (event.event_type === 'agent.delegated' && event.target_agent_id) {
    const recipient = state.agents.get(event.target_agent_id)
    if (recipient) {
      if (recipient.status !== 'QUEUED') {
        if ((TRANSITIONS[recipient.status] || []).includes('QUEUED')) recipient.status = 'QUEUED'
        else recipient.status = 'UNKNOWN'
      }
      recipient.activity = `Handoff recebido: ${event.activity}`
      recipient.taskId = event.task_id || recipient.taskId
      recipient.updatedAt = event.timestamp
      recipient.source = event.source
    }
  }
  if (event.event_type === 'execution.completed') state.phase = 'COMPLETED'
  if (event.event_type === 'execution.failed') state.phase = 'FAILED'
  if (event.event_type === 'execution.cancelled') state.phase = 'CANCELLED'
  state.events.push(event)
  if (state.events.length > 500) state.events.shift()
  return true
}
function createOfficeState() {
  return {
    executionId: null,
    phase: 'IDLE',
    startedAt: null,
    source: 'LOCAL_EVENTS',
    demo: false,
    agents: new Map(AGENTS.map((agent) => [agent.id, { ...agent, status: 'IDLE', activity: 'Aguardando atividade registrada', updatedAt: null, source: null, taskId: null }])),
    tasks: new Map(), events: [], seen: new Set(), sequence: new Map(),
  }
}
function toJSON(state) {
  const tasks = [...state.tasks.values()].map(({ attachments, ...task }) => task)
  const completed = tasks.filter((task) => task.status === 'COMPLETED').length
  return {
    executionId: state.executionId,
    phase: state.phase,
    startedAt: state.startedAt,
    source: state.source,
    demo: state.demo,
    progress: tasks.length ? Math.round((completed / tasks.length) * 100) : null,
    taskCounts: { total: tasks.length, completed, blocked: tasks.filter((task) => task.status === 'BLOCKED').length },
    agents: [...state.agents.values()], tasks,
    events: state.events.slice(-120),
  }
}
module.exports = { EVENT_TYPES, sanitizeText, sanitizeEvent, applyEvent, createOfficeState, toJSON }
