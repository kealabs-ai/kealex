const SESSION_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TOOL_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_]{0,63}$/
const MAX_PERMISSION_ROUNDS = 3
const PERMISSION_YES = 'Sim'
const PERMISSION_NO = 'Não'
const CLAUDE_RESUME_PROMPT = 'A permissão solicitada foi concedida pelo usuário para esta atividade. Continue a tarefa e repita a ação que foi negada.'

const TOOL_LABELS = Object.freeze({
  Write: 'gravar arquivos no workspace',
  Edit: 'editar arquivos no workspace',
  MultiEdit: 'editar arquivos no workspace',
  NotebookEdit: 'editar notebooks no workspace',
  Bash: 'executar comandos no terminal',
})

// Parses the single JSON result printed by `claude -p --output-format json`.
// Falls back to the raw text when the output is not that JSON, so the caller never loses the response.
function parseClaudeRun(text) {
  const raw = String(text || '')
  let data = null
  try {
    data = JSON.parse(raw.trim())
  } catch {
    data = null
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { result: raw, sessionId: '', isError: false, permissionDenials: [] }
  const denials = Array.isArray(data.permission_denials) ? data.permission_denials : []
  return {
    result: typeof data.result === 'string' ? data.result : '',
    sessionId: typeof data.session_id === 'string' && SESSION_ID_PATTERN.test(data.session_id) ? data.session_id : '',
    isError: data.is_error === true,
    // Only the tool name is kept; tool inputs can contain user content and are never stored.
    permissionDenials: denials
      .map((item) => (item && typeof item.tool_name === 'string' ? item.tool_name : ''))
      .filter((name) => TOOL_NAME_PATTERN.test(name)),
  }
}

function deniedToolNames(permissionDenials) {
  return [...new Set((permissionDenials || []).filter((name) => TOOL_NAME_PATTERN.test(name)))]
}

// Codex exec reports a command that its sandbox or approval policy refused as a failed command without an exit code.
function isCodexDeniedCommand(item) {
  return Boolean(item) && item.type === 'command_execution' && item.status === 'failed' && (item.exit_code === null || item.exit_code === undefined)
}

function codexPermissionMessage() {
  return 'O Codex tentou executar um comando que o modo somente leitura bloqueou. Reexecutar esta atividade do início com permissão de escrita no workspace?'
}

function claudePermissionMessage(tools) {
  const described = tools.map((tool) => TOOL_LABELS[tool] || `usar a ferramenta ${tool}`)
  return `O Claude Code precisa de permissão para ${described.join(', ')}. Conceder essa permissão somente para esta atividade e continuar?`
}

module.exports = {
  CLAUDE_RESUME_PROMPT,
  MAX_PERMISSION_ROUNDS,
  PERMISSION_NO,
  PERMISSION_YES,
  claudePermissionMessage,
  codexPermissionMessage,
  deniedToolNames,
  isCodexDeniedCommand,
  parseClaudeRun,
}
