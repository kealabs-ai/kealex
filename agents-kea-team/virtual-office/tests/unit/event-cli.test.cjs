const test = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

test('local event CLI records a sequenced lifecycle without persisting prompts', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'kea-virtual-office-'))
  const cli = path.resolve(__dirname, '../../scripts/kea-event.mjs')
  const run = (args) => spawnSync(process.execPath, [cli, ...args, '--workspace', temp, '--json'], { encoding: 'utf8' })
  try {
    const started = run(['start', '--agent', 'orchestrator', '--activity', 'Iniciando planejamento'])
    assert.equal(started.status, 0, started.stderr)
    const executionId = JSON.parse(started.stdout).execution_id
    const updated = run(['update', '--agent', 'frontend', '--status', 'WORKING', '--activity', 'Ajustando componente'])
    assert.equal(updated.status, 0, updated.stderr)
    const delegated = run(['delegate', '--agent', 'orchestrator', '--to-agent', 'qa', '--activity', 'Implementacao pronta para revisao'])
    assert.equal(delegated.status, 0, delegated.stderr)
    const completed = run(['complete', '--agent', 'orchestrator', '--activity', 'Entrega finalizada'])
    assert.equal(completed.status, 0, completed.stderr)
    const log = fs.readFileSync(path.join(temp, '.kea-team', 'runtime', 'events.jsonl'), 'utf8')
    const events = log.trim().split(/\r?\n/).map(JSON.parse)
    assert.equal(events[0].execution_id, executionId)
    assert.deepEqual(events.map((item) => item.sequence), [0, 1, 2, 3, 4])
    assert.equal(events[2].event_type, 'agent.delegated')
    assert.equal(events[2].target_agent_id, 'kea-qa')
    assert.ok(events.some((item) => item.event_type === 'execution.completed'))
    assert.ok(!log.includes('prompt secreto'))
  } finally { fs.rmSync(temp, { recursive: true, force: true }) }
})

test('local event CLI rejects unknown agents', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'kea-virtual-office-'))
  const cli = path.resolve(__dirname, '../../scripts/kea-event.mjs')
  try {
    const result = spawnSync(process.execPath, [cli, 'update', '--agent', 'stranger', '--workspace', temp], { encoding: 'utf8' })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Unknown agent/)
  } finally { fs.rmSync(temp, { recursive: true, force: true }) }
})
