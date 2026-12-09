const CLI_ADAPTERS = Object.freeze({
  codex: {
    label: 'Codex',
    command: 'codex',
    args: (root) => ['exec', '--json', '-C', root, '-'],
    promptViaStdin: true,
  },
  claude: {
    label: 'Claude Code',
    command: 'claude',
    beforePrompt: ['-p'],
    afterPrompt: [],
  },
  copilot: {
    label: 'GitHub Copilot',
    command: 'copilot',
    beforePrompt: ['-p'],
    afterPrompt: ['-s'],
  },
  opencode: {
    label: 'OpenCode',
    command: 'opencode',
    beforePrompt: ['run'],
    afterPrompt: [],
  },
  gemini: {
    label: 'Gemini CLI',
    command: 'gemini',
    beforePrompt: ['-p'],
    afterPrompt: [],
  },
})

function getCliAdapter(id) {
  return CLI_ADAPTERS[id] ? { id, ...CLI_ADAPTERS[id] } : null
}

function listCliAdapters() {
  return Object.entries(CLI_ADAPTERS).map(([id, adapter]) => ({ id, label: adapter.label }))
}

module.exports = { CLI_ADAPTERS, getCliAdapter, listCliAdapters }
