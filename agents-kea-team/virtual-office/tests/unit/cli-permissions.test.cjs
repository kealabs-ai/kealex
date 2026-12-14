const test = require('node:test')
const assert = require('node:assert/strict')
const { parseClaudeRun, deniedToolNames, claudePermissionMessage, PERMISSION_YES, PERMISSION_NO } = require('../../src/core/cli-permissions.cjs')
const { getCliAdapter } = require('../../src/core/cli-adapters.cjs')
const { buildCliInvocation } = require('../../src/core/cli-invocation.cjs')

const SESSION = 'c0562d16-dd3c-47e7-9000-261bc37cf19a'

test('parses the JSON result, session and denied tool names without tool inputs', () => {
  const raw = JSON.stringify({
    type: 'result',
    result: 'Não consegui criar o arquivo.',
    session_id: SESSION,
    is_error: false,
    permission_denials: [{ tool_name: 'Write', tool_use_id: 'toolu_1', tool_input: { file_path: 'C:/secret/x.txt', content: 'dados' } }],
  })
  const run = parseClaudeRun(raw)
  assert.equal(run.result, 'Não consegui criar o arquivo.')
  assert.equal(run.sessionId, SESSION)
  assert.equal(run.isError, false)
  assert.deepEqual(run.permissionDenials, ['Write'])
  assert.equal(JSON.stringify(run).includes('secret'), false)
})

test('falls back to the raw text when the output is not the JSON result', () => {
  const run = parseClaudeRun('Erro inesperado do CLI')
  assert.equal(run.result, 'Erro inesperado do CLI')
  assert.equal(run.sessionId, '')
  assert.deepEqual(run.permissionDenials, [])
})

test('rejects session ids and tool names that are not plain identifiers', () => {
  const run = parseClaudeRun(JSON.stringify({
    result: 'ok',
    session_id: 'abc & calc',
    permission_denials: [{ tool_name: 'Bash & calc' }, { tool_name: 'Edit' }, { tool_name: '' }, null],
  }))
  assert.equal(run.sessionId, '')
  assert.deepEqual(run.permissionDenials, ['Edit'])
})

test('denied tool names are unique and filtered', () => {
  assert.deepEqual(deniedToolNames(['Write', 'Write', 'Bash', 'mcp__x__y', 'bad name']), ['Write', 'Bash', 'mcp__x__y'])
  assert.deepEqual(deniedToolNames(undefined), [])
})

test('permission message describes the tools in plain Portuguese', () => {
  const message = claudePermissionMessage(['Write', 'Bash', 'Grep'])
  assert.match(message, /gravar arquivos no workspace/)
  assert.match(message, /executar comandos no terminal/)
  assert.match(message, /usar a ferramenta Grep/)
  assert.match(message, /somente para esta atividade/)
})

test('permission dialog offers explicit Sim and Não buttons, so dismissing it never grants a permission', () => {
  assert.equal(PERMISSION_YES, 'Sim')
  assert.equal(PERMISSION_NO, 'Não')
  assert.notEqual(PERMISSION_YES, undefined)
})

test('Claude run arguments ask for JSON output and never wait for a prompt answer', () => {
  const cli = getCliAdapter('claude')
  const invocation = buildCliInvocation({ cli, executable: 'claude', root: '/work', model: '', prompt: 'p', platform: 'linux', env: {} })
  assert.deepEqual(invocation.args, ['-p', '--output-format', 'json', '--permission-prompts', 'none'])
})

test('resume invocation continues the session with only the approved tools and sends the prompt via stdin only', () => {
  const cli = getCliAdapter('claude')
  const invocation = buildCliInvocation({
    cli, executable: 'claude', root: '/work', model: 'sonnet', prompt: 'continuar', platform: 'linux', env: {},
    resume: { sessionId: SESSION, tools: ['Write', 'Edit'] },
  })
  assert.deepEqual(invocation.args, ['-p', '--output-format', 'json', '--permission-prompts', 'none', '--model', 'sonnet', '--resume', SESSION, '--allowedTools', 'Write', 'Edit'])
  assert.equal(invocation.args.includes('continuar'), false)
})

const { isCodexDeniedCommand } = require('../../src/core/cli-permissions.cjs')

test('a Codex command that failed without an exit code is a refused command, a real failure is not', () => {
  assert.equal(isCodexDeniedCommand({ type: 'command_execution', status: 'failed', exit_code: null }), true)
  assert.equal(isCodexDeniedCommand({ type: 'command_execution', status: 'failed', exit_code: 1 }), false)
  assert.equal(isCodexDeniedCommand({ type: 'command_execution', status: 'completed', exit_code: 0 }), false)
  assert.equal(isCodexDeniedCommand({ type: 'agent_message', status: 'failed' }), false)
  assert.equal(isCodexDeniedCommand(undefined), false)
})

test('elevated Codex invocation widens only the sandbox for write access and keeps the prompt on stdin', () => {
  const cli = getCliAdapter('codex')
  const normal = buildCliInvocation({ cli, executable: 'codex', root: '/work', model: '', prompt: 'p', platform: 'linux', env: {} })
  const elevated = buildCliInvocation({ cli, executable: 'codex', root: '/work', model: '', prompt: 'p', platform: 'linux', env: {}, elevated: true })
  assert.deepEqual(normal.args, ['exec', '--json', '-C', '/work', '-'])
  assert.deepEqual(elevated.args, ['exec', '--json', '--sandbox', 'workspace-write', '-C', '/work', '-'])
  assert.equal(elevated.args.includes('p'), false)
})
