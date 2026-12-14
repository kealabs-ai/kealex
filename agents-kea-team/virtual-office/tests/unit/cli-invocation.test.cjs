const test = require('node:test')
const assert = require('node:assert/strict')
const { buildCliInvocation } = require('../../src/core/cli-invocation.cjs')
const { getCliAdapter } = require('../../src/core/cli-adapters.cjs')

const prompt = 'Crie um resumo com "aspas" e acentuação: ação & teste'

test('claude receives the prompt through stdin and never in the command line', () => {
  const cli = getCliAdapter('claude')
  for (const platform of ['linux', 'win32']) {
    const invocation = buildCliInvocation({ cli, executable: 'claude', root: '/work', model: 'sonnet', prompt, platform, env: {} })
    assert.equal(cli.promptViaStdin, true)
    assert.equal(JSON.stringify(invocation).includes(prompt), false, `prompt leaked into ${platform} invocation`)
  }
})

test('claude on POSIX runs the executable directly with print mode and model', () => {
  const cli = getCliAdapter('claude')
  const invocation = buildCliInvocation({ cli, executable: 'claude', root: '/work', model: 'opus', prompt, platform: 'linux', env: {} })
  assert.equal(invocation.command, 'claude')
  assert.deepEqual(invocation.args, ['-p', '--output-format', 'json', '--permission-prompts', 'none', '--model', 'opus'])
})

test('claude without a model omits the model flag', () => {
  const cli = getCliAdapter('claude')
  const invocation = buildCliInvocation({ cli, executable: 'claude', root: '/work', model: '', prompt, platform: 'linux', env: {} })
  assert.deepEqual(invocation.args, ['-p', '--output-format', 'json', '--permission-prompts', 'none'])
})

test('claude on Windows goes through cmd.exe so the npm .cmd shim can run', () => {
  const cli = getCliAdapter('claude')
  const invocation = buildCliInvocation({ cli, executable: 'C:\\Program Files\\npm\\claude.cmd', root: 'C:\\work', model: 'haiku', prompt, platform: 'win32', env: {} })
  assert.equal(invocation.command, 'cmd.exe')
  assert.equal(invocation.windowsVerbatimArguments, true)
  assert.deepEqual(invocation.args.slice(0, 3), ['/d', '/s', '/c'])
  assert.equal(invocation.args[3], '""C:\\Program Files\\npm\\claude.cmd" -p --output-format json --permission-prompts none --model haiku"')
})

test('Windows cmd invocation rejects shell metacharacters in the executable path', () => {
  const cli = getCliAdapter('claude')
  assert.throws(
    () => buildCliInvocation({ cli, executable: 'C:\\tools\\claude & calc.cmd', root: 'C:\\work', model: '', prompt, platform: 'win32', env: {} }),
    /caracteres não permitidos/,
  )
})

test('codex keeps running the executable directly with the prompt on stdin', () => {
  const cli = getCliAdapter('codex')
  const invocation = buildCliInvocation({ cli, executable: 'codex', root: '/work', model: '', prompt, platform: 'win32', env: {} })
  assert.equal(invocation.command, 'codex')
  assert.deepEqual(invocation.args, ['exec', '--json', '-C', '/work', '-'])
  assert.equal(invocation.windowsVerbatimArguments, undefined)
})

test('prompt-as-argument CLIs keep the PowerShell path on Windows and pass the prompt by environment', () => {
  const cli = getCliAdapter('gemini')
  const invocation = buildCliInvocation({ cli, executable: 'gemini', root: 'C:\\work', model: '', prompt, platform: 'win32', env: { PATH: 'x' } })
  assert.equal(invocation.command, 'powershell.exe')
  assert.equal(invocation.env.KEALEX_CLI_PROMPT, prompt)
  assert.equal(invocation.env.PATH, 'x')
  assert.equal(JSON.stringify(invocation.args).includes(prompt), false)
})
