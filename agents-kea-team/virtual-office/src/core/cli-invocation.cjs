const CMD_UNSAFE = /[&|<>^%!"\r\n]/

function quotePowerShell(value) {
  return `'${String(value).replace(/'/g, "''")}'`
}

function windowsPowerShellInvocation(executable, beforePrompt, afterPrompt) {
  const call = `& ${quotePowerShell(executable)} ${beforePrompt.map(quotePowerShell).join(' ')} $prompt ${afterPrompt.map(quotePowerShell).join(' ')}; $exitCode = $LASTEXITCODE`
  const script = `$prompt = $env:KEALEX_CLI_PROMPT; Remove-Item Env:KEALEX_CLI_PROMPT; $exitCode = 127; try { ${call} } catch { [Console]::Error.WriteLine($_.Exception.Message); $exitCode = 127 }; exit $exitCode`
  return { command: 'powershell.exe', args: ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script] }
}

// Runs a Windows command shim (for example the npm-installed claude.cmd), which spawn() cannot execute directly.
// Arguments are restricted to values without cmd.exe metacharacters, so they are never reinterpreted by the shell.
function windowsCmdInvocation(executable, args) {
  const parts = [executable, ...args].map(String)
  if (parts.some((part) => CMD_UNSAFE.test(part))) throw new Error('O caminho ou os argumentos do CLI contêm caracteres não permitidos.')
  const commandLine = parts.map((part) => (/\s/.test(part) ? `"${part}"` : part)).join(' ')
  return { command: 'cmd.exe', args: ['/d', '/s', '/c', `"${commandLine}"`], windowsVerbatimArguments: true }
}

// Builds the spawn description for a CLI run. The prompt is written to stdin when the adapter supports it,
// so it never appears in the process command line.
function buildCliInvocation({ cli, executable, root, model, prompt, platform = process.platform, env = process.env, resume = null, elevated = false }) {
  if (cli.promptViaStdin) {
    const args = resume && cli.resumeArgs ? cli.resumeArgs(model, resume) : elevated && cli.elevatedArgs ? cli.elevatedArgs(root, model) : cli.args(root, model)
    const invocation = platform === 'win32' && cli.windowsShim ? windowsCmdInvocation(executable, args) : { command: executable, args }
    return { ...invocation, env }
  }
  if (platform === 'win32') {
    return { ...windowsPowerShellInvocation(executable, cli.beforePrompt(model), cli.afterPrompt), env: { ...env, KEALEX_CLI_PROMPT: prompt } }
  }
  return { command: executable, args: [...cli.beforePrompt(model), prompt, ...cli.afterPrompt], env }
}

module.exports = { buildCliInvocation, windowsCmdInvocation }
