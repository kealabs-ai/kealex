const vscode = require('vscode')
const fs = require('node:fs/promises')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { sanitizeEvent, sanitizeText, createOfficeState, applyEvent, toJSON } = require('./core/event-protocol.cjs')
const { HistoryStore } = require('./core/history-store.cjs')
const { ActivityQueue, pendingActivities } = require('./core/activity-queue.cjs')
const { extractAgentResponse } = require('./core/codex-output.cjs')
const { OfficeViewProvider } = require('./providers/office-view')

let state, provider, statusBar, watcher, processChild, demoTimers = [], contextRef, eventsPath, historyStore
let readOffset = 0
let unfinished = ''
let demoBaseState = null
let demoEvents = []
let stopRequested = false
const activityQueue = new ActivityQueue()
let activityQueueRunning = false
let activityQueueBatch = false

function workspaceRoot() { return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath }

function codexExecutable() {
  const configured = vscode.workspace.getConfiguration('keaVirtualOffice').get('codexExecutablePath', '').trim()
  if (configured) return configured

  // VS Code extensions may not inherit PATH changes made after VS Code started.
  // Prefer the CLI bundled with the installed OpenAI VS Code extension.
  const codexExtension = vscode.extensions.getExtension('openai.chatgpt')
  if (codexExtension) {
    const platformDir = process.platform === 'win32' ? 'windows' : process.platform
    const architecture = process.arch === 'arm64' ? 'aarch64' : process.arch === 'x64' ? 'x86_64' : process.arch
    const executable = path.join(codexExtension.extensionPath, 'bin', `${platformDir}-${architecture}`, process.platform === 'win32' ? 'codex.exe' : 'codex')
    try { require('node:fs').accessSync(executable); return executable } catch { /* Fall back to PATH. */ }
  }

  return process.platform === 'win32' ? 'codex.exe' : 'codex'
}

function publish() {
  if (provider) {
    provider.executionBusy = Boolean(processChild || activityQueueRunning)
    provider.queueCount = activityQueue.count
  }
  updateStatusBar()
  provider?.publish()
}

function replaceState(next) {
  state = next
  if (provider) provider.state = next
  publish()
}

function updateStatusBar() {
  if (!statusBar || !state) return
  const active = [...state.agents.values()].filter((agent) => ['QUEUED', 'ANALYZING', 'PLANNING', 'WORKING', 'IMPLEMENTING', 'COLLABORATING', 'REVIEWING', 'VALIDATING', 'TESTING'].includes(agent.status)).length
  statusBar.text = `$(organization) KEA TEAM | ${active} ativo${active === 1 ? '' : 's'} | ${state.phase}`
  statusBar.tooltip = 'Abrir Kea Virtual Office'
  statusBar.show()
}

function persistEvent(event) {
  if (event.source === 'SIMULATED' || !historyStore || !provider) return
  try {
    historyStore.maxHistory = Math.max(20, Math.min(1000, Number(vscode.workspace.getConfiguration('keaVirtualOffice').get('maxHistory', 200)) || 200))
    historyStore.recordEvent(event, state.phase)
    provider.history = historyStore.listHistory()
  } catch (error) {
    console.error('Kea Virtual Office: não foi possível gravar o histórico SQLite.', error)
    vscode.window.showErrorMessage('Não foi possível gravar o histórico SQLite do Kea Virtual Office.')
  }
}

function receive(raw) {
  if (state?.demo && raw?.source !== 'SIMULATED') { demoEvents.push(raw); return false }
  let event
  try { event = sanitizeEvent(raw) } catch (error) {
    const invalid = { event_id: `invalid-${Date.now()}`, execution_id: 'unknown', timestamp: new Date().toISOString(), event_type: 'integration.disconnected', source: 'RUNTIME_OBSERVED', activity: `Evento ignorado: ${sanitizeText(error.message, 100)}` }
    state.events.push(invalid)
    publish()
    return false
  }
  if (historyStore?.isEventHidden(event.event_id)) return false
  if (!applyEvent(state, event)) return false
  state.source = event.source
  persistEvent(event)
  publish()
  return true
}

async function readNewEvents() {
  if (!eventsPath) return
  const MAX_LOG_BYTES = vscode.workspace.getConfiguration('keaVirtualOffice').get('maxEventBytes', 4 * 1024 * 1024)
  let info
  try { info = await fs.stat(eventsPath) } catch { return }
  if (info.size > MAX_LOG_BYTES) {
    readOffset = info.size
    unfinished = ''
    receive({ schema_version: 1, event_id: `oversize-${Date.now()}`, execution_id: 'runtime-log', timestamp: new Date().toISOString(), event_type: 'integration.disconnected', source: 'RUNTIME_OBSERVED', activity: 'Arquivo JSONL acima do limite foi ignorado' })
    return
  }
  if (info.size < readOffset) { readOffset = 0; unfinished = '' }
  if (info.size === readOffset) return
  const handle = await fs.open(eventsPath, 'r')
  try {
    const buffer = Buffer.alloc(info.size - readOffset)
    const result = await handle.read(buffer, 0, buffer.length, readOffset)
    readOffset += result.bytesRead
    const lines = (unfinished + buffer.subarray(0, result.bytesRead).toString('utf8')).split('\n')
    unfinished = lines.pop() || ''
    for (const line of lines) {
      if (!line.trim()) continue
      try { receive(JSON.parse(line)) } catch { receive(null) }
    }
  } finally { await handle.close() }
}

function watchLocalEvents(context) {
  const folder = vscode.workspace.workspaceFolders?.[0]
  if (!folder) return
  eventsPath = path.join(folder.uri.fsPath, '.kea-team', 'runtime', 'events.jsonl')
  watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(folder, '.kea-team/runtime/events.jsonl'))
  watcher.onDidChange(() => void readNewEvents())
  watcher.onDidCreate(() => { readOffset = 0; unfinished = ''; void readNewEvents() })
  watcher.onDidDelete(() => { readOffset = 0; unfinished = '' })
  context.subscriptions.push(watcher)
  void readNewEvents()
}

function codexEvent(message, executionId) {
  const base = { schema_version: 1, event_id: `codex-${Date.now()}-${Math.random().toString(36).slice(2)}`, execution_id: executionId, timestamp: new Date().toISOString(), source: 'RUNTIME_OBSERVED', activity: 'Atividade do Codex observada' }
  switch (message.type) {
    case 'thread.started': return { ...base, event_type: 'execution.started', phase: 'PLANNING', activity: 'Codex CLI iniciou a execução' }
    case 'turn.started': return { ...base, event_type: 'agent.status.changed', agent_id: 'kea-orchestrator', status: 'WORKING', phase: 'DEVELOPMENT', activity: 'Turno de execução iniciado' }
    case 'turn.completed': return { ...base, event_type: 'execution.completed', phase: 'COMPLETED', activity: 'Turno do Codex concluído', agent_id: 'kea-orchestrator', status: 'COMPLETED' }
    case 'turn.failed':
    case 'error': return { ...base, event_type: 'execution.failed', phase: 'FAILED', activity: 'Execução do Codex falhou', error: sanitizeText(message.message || message.error || 'Erro do CLI'), agent_id: 'kea-orchestrator', status: 'FAILED' }
    case 'item.started':
      if (message.item?.type === 'command_execution') {
        const command = String(message.item.command || '').toLowerCase()
        const isTest = /\b(test|pytest|vitest|playwright|jest)\b/.test(command)
        return { ...base, event_type: isTest ? 'test.started' : 'agent.activity.changed', phase: 'DEVELOPMENT', activity: isTest ? 'Codex iniciou comando de validação' : 'Codex iniciou operação de terminal' }
      }
      if (message.item?.type === 'file_change') return { ...base, event_type: 'agent.activity.changed', agent_id: 'kea-orchestrator', status: 'WORKING', activity: 'Codex iniciou alteração de arquivos' }
      return null
    case 'item.completed':
      if (message.item?.type === 'command_execution') {
        const command = String(message.item.command || '').toLowerCase()
        const isTest = /\b(test|pytest|vitest|playwright|jest)\b/.test(command)
        const testFailed = Number.isFinite(message.item.exit_code) && message.item.exit_code !== 0
        return { ...base, event_type: isTest ? (testFailed ? 'test.failed' : 'test.passed') : 'agent.activity.changed', activity: isTest ? (testFailed ? 'Comando de validação do Codex terminou com falha' : 'Comando de validação do Codex terminou sem erro') : 'Operação de terminal do Codex concluída' }
      }
      if (message.item?.type === 'file_change') return { ...base, event_type: 'agent.activity.changed', agent_id: 'kea-orchestrator', status: 'WORKING', activity: 'Codex registrou alteração de arquivos' }
      return null
    default: return null
  }
}

async function executePrompt(promptFromOffice, taskContext) {
  const root = workspaceRoot()
  if (!root) return vscode.window.showWarningMessage('Abra uma pasta de projeto antes de iniciar o Codex.')
  if (!vscode.workspace.isTrusted) return vscode.window.showWarningMessage('Workspace Trust é necessário para iniciar o Codex CLI.')
  if (!vscode.workspace.getConfiguration('keaVirtualOffice').get('enableCodexCli', true)) return vscode.window.showInformationMessage('A execução do Codex CLI está desativada nas configurações.')
  if (processChild) return vscode.window.showInformationMessage('Já existe uma execução iniciada por esta extensão.')
  const prompt = typeof promptFromOffice === 'string'
    ? promptFromOffice.trim()
    : await vscode.window.showInputBox({ title: 'Kea Team: Execute Prompt', prompt: 'O histórico do Kea Virtual Office não armazenará o prompt nem a resposta completa.', ignoreFocusOut: true, validateInput: (value) => value.trim() ? undefined : 'Informe uma solicitação.' })
  if (!prompt) return
  if (prompt.length > 20000) return vscode.window.showWarningMessage('O prompt precisa ter até 20.000 caracteres.')
  if (typeof promptFromOffice !== 'string') {
    const consent = await vscode.window.showWarningMessage('Iniciar o Codex CLI neste workspace com as políticas e permissões configuradas no Codex?', { modal: true }, 'Iniciar')
    if (consent !== 'Iniciar') return
  }
  const runId = `KEA-CODEX-${Date.now()}`
  provider.publishCodexResponse('', 'running', runId)
  demoTimers.forEach(clearTimeout)
  demoTimers = []
  if (demoBaseState) { state = demoBaseState; demoBaseState = null; provider.state = state; demoEvents.forEach((item) => receive(item)); demoEvents = [] }
  stopRequested = false
  receive({ schema_version: 1, event_id: `launch-${runId}`, execution_id: runId, timestamp: new Date().toISOString(), event_type: 'execution.started', source: 'RUNTIME_OBSERVED', phase: 'PLANNING', agent_id: 'kea-orchestrator', status: 'PLANNING', activity: 'Codex CLI iniciado pelo comando Kea Team' })
  if (taskContext) receive({ schema_version: 1, event_id: `task-start-${runId}`, execution_id: runId, timestamp: new Date().toISOString(), event_type: 'task.started', source: 'RUNTIME_OBSERVED', phase: 'IMPLEMENTATION', agent_id: taskContext.agentId || 'kea-orchestrator', status: 'IMPLEMENTING', task_id: taskContext.id, activity: `Executando atividade: ${taskContext.title}` })
  processChild = spawn(codexExecutable(), ['exec', '--json', '-C', root, '-'], { cwd: root, shell: false, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })
  publish()
  processChild.stdin.end(prompt)
  let output = ''
  let diagnostics = ''
  const current = processChild
  const handleLine = (line) => {
    try {
      const data = JSON.parse(line)
      const response = extractAgentResponse(data)
      if (response !== null) provider.publishCodexResponse(response, 'completed', runId)
      const event = codexEvent(data, runId)
      if (event) receive(event)
    } catch { /* Do not retain raw Codex output. */ }
  }
  current.stdout.on('data', (chunk) => {
    output += chunk.toString('utf8')
    const lines = output.split(/\r?\n/)
    output = lines.pop() || ''
    lines.forEach(handleLine)
  })
  current.stderr.on('data', (chunk) => { diagnostics = (diagnostics + chunk.toString('utf8')).slice(-1600) })
  current.on('error', (error) => {
    provider.publishCodexResponse('O Codex CLI não pôde ser iniciado. Verifique se o comando codex está disponível no PATH.', 'failed', runId)
    receive({ schema_version: 1, event_id: `spawn-error-${runId}`, execution_id: runId, timestamp: new Date().toISOString(), event_type: 'execution.failed', source: 'RUNTIME_OBSERVED', phase: 'FAILED', activity: 'Codex CLI não pôde ser iniciado', error: sanitizeText(error.message) })
    processChild = null
  })
  current.on('close', (code, signal) => {
    if (output.trim()) handleLine(output)
    if (stopRequested) {
      provider.publishCodexResponse('Execução cancelada.', 'cancelled', runId)
      receive({ schema_version: 1, event_id: `close-${runId}`, execution_id: runId, timestamp: new Date().toISOString(), event_type: 'execution.cancelled', source: 'RUNTIME_OBSERVED', phase: 'CANCELLED', agent_id: 'kea-orchestrator', status: 'CANCELLED', activity: 'Execução cancelada pelo usuário' })
    } else if (code !== 0 && state.phase !== 'FAILED' && state.phase !== 'COMPLETED') {
      if (provider.codexResponse?.status !== 'completed') provider.publishCodexResponse('O Codex terminou com falha. Consulte a aba Atividades para ver os eventos reconhecidos.', 'failed', runId)
      receive({ schema_version: 1, event_id: `close-${runId}`, execution_id: runId, timestamp: new Date().toISOString(), event_type: 'execution.failed', source: 'RUNTIME_OBSERVED', phase: 'FAILED', agent_id: 'kea-orchestrator', status: 'FAILED', activity: signal ? 'Codex CLI interrompido' : 'Codex CLI terminou com falha', error: sanitizeText(diagnostics || `Exit code ${code}`) })
    }
    if (provider.codexResponse?.executionId === runId && provider.codexResponse.status === 'running') {
      const success = code === 0 && state.phase !== 'FAILED'
      provider.publishCodexResponse(success ? 'Execução concluída sem uma resposta textual.' : 'O Codex terminou com falha. Consulte a aba Atividades para ver os eventos reconhecidos.', success ? 'completed' : 'failed', runId)
    }
    const taskSucceeded = code === 0 && !stopRequested && state.phase !== 'FAILED'
    if (taskContext) receive({ schema_version: 1, event_id: `task-end-${runId}`, execution_id: runId, timestamp: new Date().toISOString(), event_type: taskSucceeded ? 'task.completed' : 'task.blocked', source: 'RUNTIME_OBSERVED', agent_id: taskContext.agentId || 'kea-orchestrator', ...(taskSucceeded ? { status: 'COMPLETED' } : {}), task_id: taskContext.id, activity: taskSucceeded ? `Atividade concluída: ${taskContext.title}` : `Atividade interrompida; revise antes de tentar novamente: ${taskContext.title}` })
    processChild = null
    stopRequested = false
    if (taskContext) {
      const outcome = activityQueue.finish(taskSucceeded)
      if (outcome.hasNext && activityQueueRunning) setImmediate(() => void runNextActivity())
      else {
        const completedBatch = taskSucceeded && activityQueueRunning && activityQueueBatch
        activityQueueRunning = false
        activityQueueBatch = false
        if (completedBatch) vscode.window.showInformationMessage('Todas as atividades da fila foram executadas.')
      }
    }
    publish()
  })
}

function activityPrompt(task) {
  const assignee = task.agentId ? state.agents.get(task.agentId)?.name : 'Orchestrator'
  return [
    'Execute esta atividade registrada no Kea Virtual Office como uma solicitacao de desenvolvimento do projeto atual.',
    `Responsavel indicado para implementacao: ${assignee || 'Orchestrator'}. Siga as instrucoes do projeto e o fluxo obrigatorio Kea Agents Team; nao alegue execucao independente de agentes.`,
    `Atividade: ${task.title}`,
  ].join('\n\n')
}

async function runNextActivity() {
  if (!activityQueueRunning || processChild) return
  const task = activityQueue.takeNext()
  if (!task) {
    activityQueueRunning = false
    publish()
    vscode.window.showInformationMessage('Todas as atividades da fila foram executadas.')
    return
  }
  publish()
  await executePrompt(activityPrompt(task), task)
  if (!processChild) {
    activityQueue.finish(false)
    activityQueueRunning = false
    activityQueueBatch = false
    publish()
  }
}

function runActivity(taskId) {
  if (state.demo) return vscode.window.showInformationMessage('Encerre a demonstracao antes de executar atividades reais.')
  if (processChild || activityQueueRunning) return vscode.window.showInformationMessage('Aguarde a atividade atual terminar antes de iniciar outra.')
  const task = state.tasks.get(taskId)
  if (!task) return vscode.window.showWarningMessage('Esta atividade nao esta mais disponivel.')
  activityQueue.enqueue([task])
  activityQueueRunning = true
  activityQueueBatch = false
  void runNextActivity()
}

function runAllActivities() {
  if (state.demo) return vscode.window.showInformationMessage('Encerre a demonstracao antes de executar atividades reais.')
  if (processChild || activityQueueRunning) return vscode.window.showInformationMessage('Ja existe uma atividade em execucao. A fila atual sera concluida primeiro.')
  if (!activityQueue.enqueue(pendingActivities(state.tasks.values()))) return vscode.window.showInformationMessage('Nao ha atividades pendentes para executar.')
  activityQueueRunning = true
  activityQueueBatch = true
  void runNextActivity()
}

function stopExecution() {
  if (!processChild) return vscode.window.showInformationMessage('Não há execução do Codex iniciada pela extensão.')
  stopRequested = true
  processChild.kill('SIGINT')
  vscode.window.showInformationMessage('Sinal de cancelamento enviado ao Codex CLI.')
}

function runDemo() {
  demoTimers.forEach(clearTimeout)
  demoTimers = []
  if (demoBaseState) { state = demoBaseState; demoBaseState = null; provider.state = state }
  demoBaseState = state
  demoEvents = []
  const demoState = createOfficeState()
  demoState.demo = true
  demoState.source = 'SIMULATED'
  replaceState(demoState)
  const id = `DEMO-${Date.now()}`
  const plan = [
    { type: 'execution.started', activity: 'Demonstração fictícia do fluxo Kea Agents Team', phase: 'PLANNING' },
    { type: 'agent.status.changed', agent: 'orchestrator', status: 'PLANNING', activity: 'Definindo plano de demonstração', phase: 'DISCOVERY' },
    { type: 'agent.status.changed', agent: 'business', status: 'WORKING', activity: 'Definindo critérios fictícios', phase: 'DISCOVERY' },
    { type: 'agent.status.changed', agent: 'architect', status: 'REVIEWING', activity: 'Revisando contratos de exemplo', phase: 'ARCHITECTURE' },
    { type: 'agent.status.changed', agent: 'frontend', status: 'WORKING', activity: 'Implementando interface de exemplo', phase: 'DEVELOPMENT' },
    { type: 'agent.status.changed', agent: 'backend', status: 'WORKING', activity: 'Implementando serviço de exemplo', phase: 'DEVELOPMENT' },
    { type: 'agent.status.changed', agent: 'qa', status: 'TESTING', activity: 'Executando cenário fictício', phase: 'TESTING' },
    { type: 'test.failed', agent: 'qa', activity: 'DEMO: critério fictício de responsividade reprovado', phase: 'TESTING' },
    { type: 'agent.status.changed', agent: 'frontend', status: 'WORKING', activity: 'DEMO: corrigindo cenário fictício', phase: 'DEVELOPMENT' },
    { type: 'test.passed', agent: 'qa', status: 'COMPLETED', activity: 'DEMO: nova validação fictícia aprovada', phase: 'REVIEW' },
    { type: 'agent.status.changed', agent: 'business', status: 'COMPLETED', activity: 'Critérios fictícios revisados', phase: 'REVIEW' },
    { type: 'agent.status.changed', agent: 'architect', status: 'COMPLETED', activity: 'Revisão fictícia concluída', phase: 'REVIEW' },
    { type: 'agent.status.changed', agent: 'frontend', status: 'COMPLETED', activity: 'Interface fictícia concluída', phase: 'REVIEW' },
    { type: 'agent.status.changed', agent: 'backend', status: 'COMPLETED', activity: 'Serviço fictício concluído', phase: 'REVIEW' },
    { type: 'agent.status.changed', agent: 'orchestrator', status: 'COMPLETED', activity: 'Consolidação fictícia concluída', phase: 'COMPLETED' },
    { type: 'execution.completed', activity: 'DEMO encerrada; nenhum trabalho de produção foi executado', phase: 'COMPLETED' },
  ]
  plan.forEach((item, index) => {
    demoTimers.push(setTimeout(() => receive({ schema_version: 1, event_id: `${id}-${index}`, execution_id: id, sequence: index, timestamp: new Date().toISOString(), event_type: item.type, source: 'SIMULATED', ...(item.agent ? { agent_id: `kea-${item.agent}` } : {}), ...(item.status ? { status: item.status } : {}), activity: item.activity, phase: item.phase }), index * 1400))
  })
  demoTimers.push(setTimeout(() => {
    state = demoBaseState || createOfficeState()
    provider.state = state
    demoBaseState = null
    const queued = demoEvents
    demoEvents = []
    queued.forEach((event) => receive(event))
    publish()
  }, plan.length * 1400 + 3000))
  vscode.window.showInformationMessage('DEMO — EVENTOS SIMULADOS. Nenhum evento será salvo no histórico real.')
}

function showHistory() {
  const rows = (provider?.history || []).slice().reverse()
  if (!rows.length) return vscode.window.showInformationMessage('Ainda não há eventos reais resumidos no histórico local.')
  return vscode.window.showQuickPick(rows.map((item) => ({ label: `${item.status} · ${item.phase} · ${item.activity}`, description: `${item.id} · ${new Date(item.startedAt).toLocaleString()}`, detail: `${item.source}${item.agents?.length ? ` · ${item.agents.join(', ')}` : ''}` })), { title: 'Histórico Kea · prompts não armazenados' })
}

async function exportHistory() {
  const rows = provider?.history || []
  if (!rows.length) return vscode.window.showInformationMessage('Não há histórico para exportar.')
  const target = await vscode.window.showSaveDialog({ saveLabel: 'Exportar histórico', defaultUri: vscode.Uri.file(path.join(workspaceRoot() || require('node:os').tmpdir(), 'kea-execution-history.json')), filters: { JSON: ['json'], Markdown: ['md'] } })
  if (!target) return
  const markdown = target.fsPath.toLowerCase().endsWith('.md')
  const content = markdown
    ? `# Kea Virtual Office — histórico resumido\n\n${rows.map((item) => `- **${item.status} · ${item.phase}** — ${item.activity}\n  - Execução: \`${item.id}\`\n  - Início: ${item.startedAt}\n  - Agentes: ${(item.agents || []).join(', ') || 'não identificados'}\n  - Eventos: ${item.eventCount}`).join('\n')}`
    : JSON.stringify(rows, null, 2)
  await fs.writeFile(target.fsPath, content, 'utf8')
  vscode.window.showInformationMessage('Histórico resumido exportado. Prompts e respostas completos não fazem parte do arquivo.')
}

async function clearHistory() {
  const answer = await vscode.window.showWarningMessage('Excluir o histórico resumido local? Esta ação não pode ser desfeita.', { modal: true }, 'Excluir histórico')
  if (answer !== 'Excluir histórico') return
  provider.history = []
  historyStore?.clear()
  state.tasks.clear()
  state.events = []
  provider.publish()
  vscode.window.showInformationMessage('Histórico local excluído.')
}

function removeActivityEvent(eventId) {
  if (!state.events.some((event) => event.event_id === eventId)) return
  historyStore?.deleteEvent(eventId)
  state.events = state.events.filter((event) => event.event_id !== eventId)
  provider.publish()
}

async function clearActivityEvents() {
  const answer = await vscode.window.showWarningMessage('Remover todos os eventos da aba Atividades? Os resumos de execução da aba Histórico serão mantidos.', { modal: true }, 'Limpar atividades')
  if (answer !== 'Limpar atividades') return
  historyStore?.clearEvents()
  state.events = []
  provider.publish()
}

function showAgents() {
  return vscode.window.showQuickPick([...state.agents.values()].map((agent) => ({ label: `${agent.name} · ${agent.status}`, description: agent.activity, detail: agent.source || 'Nenhum evento observado' })), { title: 'Agentes Kea' })
}

async function resetOffice() {
  const answer = await vscode.window.showWarningMessage('Limpar o estado visível do escritório? O histórico salvo não será removido.', { modal: true }, 'Limpar estado')
  if (answer !== 'Limpar estado') return
  demoTimers.forEach(clearTimeout)
  demoTimers = []
  demoBaseState = null
  demoEvents = []
  replaceState(createOfficeState())
}

async function testIntegration() {
  if (!eventsPath) return vscode.window.showWarningMessage('Abra uma pasta de projeto para testar eventos locais.')
  await fs.mkdir(path.dirname(eventsPath), { recursive: true })
  const now = new Date().toISOString()
  const event = { schema_version: 1, event_id: `integration-${Date.now()}`, execution_id: `CHECK-${Date.now()}`, timestamp: now, event_type: 'integration.tested', source: 'AGENT_DECLARED', activity: 'Teste do canal local solicitado pelo usuário' }
  await fs.appendFile(eventsPath, `${JSON.stringify(event)}\n`, 'utf8')
  vscode.window.showInformationMessage('Evento de integração gravado; aguardando confirmação do watcher.')
}

function createActivity({ title, agentId }) {
  if (state.demo) return vscode.window.showInformationMessage('Encerre a demonstração antes de adicionar uma atividade real.')
  const safeTitle = sanitizeText(title, 180)
  const allowedAgents = new Set([...state.agents.keys()])
  if (!safeTitle) return vscode.window.showWarningMessage('Informe o nome da atividade.')
  if (agentId && !allowedAgents.has(agentId)) return vscode.window.showWarningMessage('Agente inválido para esta atividade.')
  if (!state.executionId || ['COMPLETED', 'FAILED', 'CANCELLED'].includes(state.phase)) {
    const executionId = `KEA-ACTIVITY-${Date.now()}`
    receive({ schema_version: 1, event_id: `activity-run-${executionId}`, execution_id: executionId,
      timestamp: new Date().toISOString(), event_type: 'execution.started', source: 'AGENT_DECLARED',
      phase: 'PLANNING', activity: 'Fluxo de atividades iniciado pelo Virtual Office' })
  }
  const taskId = `TASK-${require('node:crypto').randomUUID()}`
  receive({ schema_version: 1, event_id: require('node:crypto').randomUUID(), execution_id: state.executionId,
    timestamp: new Date().toISOString(), event_type: 'task.created', source: 'AGENT_DECLARED',
    task_id: taskId, ...(agentId ? { agent_id: agentId, status: 'QUEUED' } : {}), activity: safeTitle })
}

function activate(context) {
  contextRef = context
  state = createOfficeState()
  try {
    historyStore = new HistoryStore(context.globalStorageUri.fsPath,
      vscode.workspace.getConfiguration('keaVirtualOffice').get('maxHistory', 200))
    historyStore.importLegacy(context.globalState.get('keaVirtualOffice.history.v1', []))
    void context.globalState.update('keaVirtualOffice.history.v1', [])
    for (const event of historyStore.listEvents()) applyEvent(state, event)
    const history = historyStore.listHistory()
    const latest = history.at(-1)
    if (latest) {
      state.executionId = latest.id
      state.startedAt = latest.startedAt
      state.phase = latest.status === 'RUNNING' ? latest.phase : latest.status
      for (const activity of historyStore.listActivities(latest.id)) state.tasks.set(activity.id, {
        id: activity.id, title: activity.title, status: activity.status, agentId: activity.agentId,
      })
    }
    provider = new OfficeViewProvider(context.extensionUri, state, history)
  } catch (error) {
    console.error('Kea Virtual Office: SQLite indisponível.', error)
    provider = new OfficeViewProvider(context.extensionUri, state, [])
    historyStore = null
    vscode.window.showErrorMessage('SQLite indisponível. Atualize o VS Code para a versão 1.101 ou posterior.')
  }
  context.subscriptions.push(vscode.window.registerWebviewViewProvider('keaTeam.virtualOffice', provider, { webviewOptions: { retainContextWhenHidden: true } }))
  statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 50)
  statusBar.command = 'keaTeam.openOffice'
  context.subscriptions.push(statusBar)
  const folder = vscode.workspace.workspaceFolders?.[0]
  if (folder) {
    eventsPath = path.join(folder.uri.fsPath, '.kea-team', 'runtime', 'events.jsonl')
    watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(folder, '.kea-team/runtime/events.jsonl'))
    watcher.onDidChange(() => void readNewEvents())
    watcher.onDidCreate(() => { readOffset = 0; unfinished = ''; void readNewEvents() })
    watcher.onDidDelete(() => { readOffset = 0; unfinished = '' })
    context.subscriptions.push(watcher)
    void readNewEvents()
  }
  const register = (name, fn) => context.subscriptions.push(vscode.commands.registerCommand(`keaTeam.${name}`, fn))
  register('openOffice', () => {
    const panel = vscode.window.createWebviewPanel('keaTeam.office', 'Kea Virtual Office - Lab de Passos', vscode.ViewColumn.Beside, { enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'webview'), vscode.Uri.joinPath(context.extensionUri, 'assets', 'icons')] })
    panel.webview.html = provider.html(panel.webview)
    provider.views.add(panel.webview)
    const messageSub = panel.webview.onDidReceiveMessage((message) => message?.type === 'ready' ? provider.publishOne(panel.webview) : provider.onMessage(message))
    panel.onDidDispose(() => { provider.views.delete(panel.webview); messageSub.dispose() })
    provider.publish()
  })
  register('executePrompt', executePrompt)
  register('runActivity', runActivity)
  register('runAllActivities', runAllActivities)
  register('showAgents', showAgents)
  register('stopExecution', stopExecution)
  register('showHistory', showHistory)
  register('exportHistory', exportHistory)
  register('clearHistory', clearHistory)
  register('removeActivityEvent', removeActivityEvent)
  register('clearActivityEvents', clearActivityEvents)
  register('showEventConsole', () => vscode.commands.executeCommand('keaTeam.virtualOffice.focus'))
  register('resetOffice', resetOffice)
  register('toggleFullscreen', () => provider.toggleFullscreen())
  register('testIntegration', testIntegration)
  register('demoMode', runDemo)
  register('createActivity', createActivity)
  updateStatusBar()
}

function deactivate() {
  demoTimers.forEach(clearTimeout)
  if (processChild) processChild.kill('SIGINT')
  watcher?.dispose()
  provider?.dispose()
  statusBar?.dispose()
  historyStore?.close()
}

module.exports = { activate, deactivate, codexEvent }
