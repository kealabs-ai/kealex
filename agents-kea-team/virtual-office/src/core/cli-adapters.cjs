const CLI_ADAPTERS = Object.freeze({
  codex: {
    label: 'Codex',
    models: [
      { id: '', label: 'Padrão do Codex' },
      { id: 'gpt-6.2-sol', label: 'GPT-6.2 Sol' },
      { id: 'gpt-6.2-astra', label: 'GPT-6.2 Astra' },
      { id: 'gpt-6.1-terra', label: 'GPT-6.1 Terra' },
    ],
    command: 'codex',
    args: (root, model) => ['exec', '--json', ...(model ? ['--model', model] : []), '-C', root, '-'],
    promptViaStdin: true,
  },
  claude: {
    label: 'Claude Code',
    models: [
      { id: '', label: 'Padrão do Claude' },
      { id: 'sonnet', label: 'Claude Sonnet' },
      { id: 'opus', label: 'Claude Opus' },
      { id: 'haiku', label: 'Claude Haiku' },
    ],
    command: 'claude',
    beforePrompt: (model) => ['-p', ...(model ? ['--model', model] : [])],
    afterPrompt: [],
  },
  copilot: {
    label: 'GitHub Copilot',
    models: [
      { id: '', label: 'Padrão do Copilot' },
      { id: 'auto', label: 'Automático' },
      { id: 'gpt-5.4', label: 'GPT-5.4' },
      { id: 'claude-sonnet-5.5', label: 'Claude Sonnet 5.5' },
      { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash' },
    ],
    command: 'copilot',
    beforePrompt: (model) => [...(model ? ['--model', model] : []), '-p'],
    afterPrompt: ['-s'],
  },
  opencode: {
    label: 'OpenCode',
    models: [
      { id: '', label: 'Padrão do OpenCode' },
      { id: 'openai/gpt-6.2-sol', label: 'OpenAI · GPT-6.2 Sol' },
      { id: 'anthropic/claude-sonnet-5-5', label: 'Anthropic · Claude Sonnet 5.5' },
      { id: 'google/gemini-3.8-flash', label: 'Google · Gemini 3.8 Flash' },
    ],
    command: 'opencode',
    beforePrompt: (model) => ['run', ...(model ? ['--model', model] : [])],
    afterPrompt: [],
  },
  gemini: {
    label: 'Gemini CLI',
    models: [
      { id: '', label: 'Padrão do Gemini' },
      { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash' },
      { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite' },
    ],
    command: 'gemini',
    beforePrompt: (model) => ['-p', ...(model ? ['--model', model] : [])],
    afterPrompt: [],
  },
})

function getCliAdapter(id) {
  return CLI_ADAPTERS[id] ? { id, ...CLI_ADAPTERS[id] } : null
}

function listCliAdapters() {
  return Object.entries(CLI_ADAPTERS).map(([id, adapter]) => ({ id, label: adapter.label, models: adapter.models }))
}

module.exports = { CLI_ADAPTERS, getCliAdapter, listCliAdapters }
