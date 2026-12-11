#!/usr/bin/env node
import { appendFile, mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const agents = ['orchestrator', 'architect', 'frontend', 'backend', 'qa', 'business']
const statuses = ['IDLE', 'AWAITING', 'QUEUED', 'ANALYZING', 'PLANNING', 'WORKING', 'IMPLEMENTING', 'COLLABORATING', 'REVIEWING', 'VALIDATING', 'TESTING', 'WAITING', 'WAITING_CORRECTION', 'NOT_APPLICABLE', 'BLOCKED', 'FAILED', 'COMPLETED', 'CANCELLED', 'UNKNOWN', 'DISCONNECTED']
const maxBytes = 2 * 1024 * 1024
const clean = (value, max = 240) => String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ')
  .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[redacted]')
  .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[redacted]')
  .replace(/\b(?:bearer\s+)[A-Z0-9._~+/-]+=*/gi, '[redacted]')
  .replace(/\b(?:api[_ -]?key|token|password|secret)\s*[:=]\s*\S+/gi, '[redacted]')
  .trim().slice(0, max)

function parseArgs(args) {
  const [command, ...rest] = args
  const flags = {}
  for (let i = 0; i < rest.length; i += 1) {
    if (!rest[i].startsWith('--')) throw new Error(`Unexpected argument: ${rest[i]}`)
    const key = rest[i].slice(2)
    if (key === 'help' || key === 'json') flags[key] = true
    else {
      const value = rest[++i]
      if (!value || value.startsWith('--')) throw new Error(`Missing value for --${key}`)
      flags[key] = value
    }
  }
  return { command, flags }
}

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2))
  if (!command || flags.help) {
    console.log('Usage: node scripts/kea-event.mjs <start|update|complete|blocked|phase|task|task-create|task-assign|task-complete|delegate|test-start|test-pass|test-fail|build-start|build-complete|security-issue|approval-required|approval-resolved|failed|cancel> [--agent ID] [--to-agent ID] [--activity TEXT] [--status STATE] [--phase PHASE] [--task-id ID] [--execution-id ID] [--workspace PATH] [--json]')
    return
  }
  const workspace = path.resolve(flags.workspace || process.cwd())
  const dir = path.join(workspace, '.kea-team', 'runtime')
  const eventsPath = path.join(dir, 'events.jsonl')
  const currentPath = path.join(dir, 'current-execution.json')
  await mkdir(dir, { recursive: true })
  let current = null
  try { current = JSON.parse(await readFile(currentPath, 'utf8')) } catch { /* no active execution */ }
  const agentId = flags.agent?.toLowerCase()
  if (agentId && !agents.includes(agentId)) throw new Error(`Unknown agent. Choose: ${agents.join(', ')}`)
  const definitions = {
    start: ['execution.started', 'PLANNING'], update: ['agent.status.changed', flags.status || 'WORKING'],
    delegate: ['agent.delegated', 'COLLABORATING'],
    complete: ['agent.completed', 'COMPLETED'], blocked: ['task.blocked', 'BLOCKED'], phase: ['workflow.phase.changed'],
    task: ['task.started', 'WORKING'], 'task-create': ['task.created', 'QUEUED'], 'task-assign': ['task.assigned', 'QUEUED'], 'task-complete': ['task.completed', 'COMPLETED'],
    'test-start': ['test.started', 'TESTING'], 'test-pass': ['test.passed', 'COMPLETED'], 'test-fail': ['test.failed', 'FAILED'],
    'build-start': ['build.started', 'WORKING'], 'build-complete': ['build.completed', 'COMPLETED'],
    'security-issue': ['security.issue.detected'], 'approval-required': ['approval.required', 'WAITING'], 'approval-resolved': ['approval.resolved', 'WORKING'],
    failed: ['agent.failed', 'FAILED'], cancel: ['execution.cancelled', 'CANCELLED'],
  }
  const [eventType, defaultStatus] = definitions[command] || []
  if (!eventType) throw new Error(`Unknown command: ${command}`)
  if (['update', 'complete', 'blocked', 'task', 'task-create', 'task-assign', 'task-complete', 'delegate', 'test-start', 'test-pass', 'test-fail', 'build-start', 'build-complete', 'failed'].includes(command) && !agentId) throw new Error(`--agent is required for ${command}`)
  if (command === 'delegate' && !flags['to-agent']) throw new Error('--to-agent is required for delegate')
  if (flags['to-agent'] && !agents.includes(flags['to-agent'].toLowerCase())) throw new Error('Unknown --to-agent. Choose: ' + agents.join(', '))
  if (flags.status && !statuses.includes(flags.status.toUpperCase())) throw new Error('Invalid --status')
  if (command === 'phase' && !flags.phase) throw new Error('--phase is required')
  if (['task', 'task-create', 'task-assign', 'task-complete'].includes(command) && !flags['task-id']) throw new Error(`--task-id is required for ${command}`)
  const executionId = flags['execution-id'] || ((command === 'start' || !current?.execution_id || current.finished_at) ? `KEA-${Date.now()}-${randomUUID().slice(0, 8)}` : current.execution_id)
  let contents = ''
  try { contents = await readFile(eventsPath, 'utf8') } catch { /* new stream */ }
  let sequence = current?.execution_id === executionId ? (current.sequence ?? -1) : -1
  for (const line of contents.split(/\r?\n/)) {
    try { const event = JSON.parse(line); if (event.execution_id === executionId && Number.isSafeInteger(event.sequence)) sequence = Math.max(sequence, event.sequence) } catch { /* ignore partial/corrupt historical rows */ }
  }
  const timestamp = new Date().toISOString()
  const event = {
    schema_version: 1, event_id: randomUUID(), execution_id: executionId, timestamp,
    sequence: sequence + 1, event_type: eventType, source: 'AGENT_DECLARED',
    ...(agentId ? { agent_id: `kea-${agentId}` } : {}),
    ...(flags['to-agent'] ? { target_agent_id: `kea-${flags['to-agent'].toLowerCase()}` } : {}),
    ...(defaultStatus ? { status: defaultStatus.toUpperCase() } : {}),
    ...(flags.phase ? { phase: clean(flags.phase, 60).toUpperCase() } : {}),
    ...(flags['task-id'] ? { task_id: clean(flags['task-id'], 100) } : {}),
    activity: clean(flags.activity || command),
  }
  if (command === 'blocked') event.error = clean(flags.reason || flags.activity || 'Bloqueio declarado')
  const write = async (entry) => appendFile(eventsPath, `${JSON.stringify(entry)}\n`, 'utf8')
  const size = (await stat(eventsPath).catch(() => ({ size: 0 }))).size
  const lineSize = Buffer.byteLength(`${JSON.stringify(event)}\n`)
  if (size + lineSize > maxBytes) await rename(eventsPath, `${eventsPath}.1`).catch(() => {})
  await write(event)
  if (command === 'start') await writeFile(currentPath, JSON.stringify({ execution_id: executionId, started_at: timestamp, sequence: event.sequence }), 'utf8')
  if (['complete', 'failed', 'cancel'].includes(command)) {
    const finalType = command === 'complete' ? 'execution.completed' : command === 'failed' ? 'execution.failed' : 'execution.cancelled'
    await write({ ...event, event_id: randomUUID(), sequence: event.sequence + 1, event_type: finalType, status: undefined })
    await writeFile(currentPath, JSON.stringify({ execution_id: executionId, finished_at: timestamp, sequence: event.sequence + 1 }), 'utf8')
  }
  if (!['start', 'complete', 'failed', 'cancel'].includes(command)) await writeFile(currentPath, JSON.stringify({ execution_id: executionId, started_at: current?.started_at || timestamp, sequence: event.sequence }), 'utf8')
  console.log(flags.json ? JSON.stringify({ ok: true, execution_id: executionId, event_id: event.event_id, event_type: eventType }) : `Registered ${eventType} (${executionId})`)
}

main().catch((error) => { console.error(`kea-event: ${clean(error.message, 300)}`); process.exitCode = 1 })
