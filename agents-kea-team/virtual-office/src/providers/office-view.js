const vscode = require('vscode')
const path = require('node:path')
const { AGENTS } = require('../core/agents.cjs')
const { toJSON } = require('../core/event-protocol.cjs')
const { listCliAdapters } = require('../core/cli-adapters.cjs')

class OfficeViewProvider {
  constructor(extensionUri, state, history) {
    this.extensionUri = extensionUri
    this.state = state
    this.history = history
    this.codexResponse = null
    this.views = new Set()
    this.disposables = []
    this.fullscreenPanel = null
    this.executionBusy = false
    this.activeTaskId = null
    this.queueCount = 0
    this.selectedCli = 'codex'
    this.selectedModel = ''
    this.tokenUsage = []
    this.cliOptions = listCliAdapters()
  }

  resolveWebviewView(view) {
    view.webview.options = { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, 'webview'), vscode.Uri.joinPath(this.extensionUri, 'assets', 'icons')] }
    view.webview.html = this.html(view.webview)
    this.views.add(view.webview)
    const receive = view.webview.onDidReceiveMessage((message) => message?.type === 'ready' ? this.publishOne(view.webview) : this.onMessage(message))
    const dispose = view.onDidDispose(() => { this.views.delete(view.webview); receive.dispose() })
    this.disposables.push(dispose)
    this.publishOne(view.webview)
  }

  html(webview) {
    const motion = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'webview', 'motion.js'))
    const board = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'webview', 'board-rules.js'))
    const script = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'webview', 'app.js'))
    const style = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'webview', 'styles.css'))
    const agentStyle = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'webview', 'agents.css'))
    const logo = webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'assets', 'icons', 'kealex.png'))
    const nonce = require('node:crypto').randomBytes(18).toString('base64')
    return `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}'; img-src ${webview.cspSource} data:; font-src ${webview.cspSource};"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="kea-logo" content="${logo}"><link rel="stylesheet" href="${style}"><link rel="stylesheet" href="${agentStyle}"><title>KEA TEAM - LAB CANASTRA</title></head><body><div id="root" aria-live="polite"></div><script nonce="${nonce}" src="${motion}"></script><script nonce="${nonce}" src="${board}"></script><script nonce="${nonce}" src="${script}"></script></body></html>`
  }

  publishOne(webview) {
    webview.postMessage({ type: 'state', state: toJSON(this.state), history: this.history, tokenUsage: this.tokenUsage, fullscreen: webview === this.fullscreenPanel?.webview, executionBusy: this.executionBusy, activeTaskId: this.activeTaskId, queueCount: this.queueCount, selectedCli: this.selectedCli, selectedModel: this.selectedModel, cliOptions: this.cliOptions })
    if (this.codexResponse) webview.postMessage({ type: 'codex-response', ...this.codexResponse })
  }

  publishCodexResponse(text, status, executionId) {
    this.codexResponse = { text: String(text || '').slice(0, 40000), status, executionId }
    const payload = { type: 'codex-response', ...this.codexResponse }
    for (const view of this.views) view.postMessage(payload)
  }

  publish() {
    for (const view of this.views) view.postMessage({ type: 'state', state: toJSON(this.state), history: this.history, tokenUsage: this.tokenUsage, fullscreen: view === this.fullscreenPanel?.webview, executionBusy: this.executionBusy, activeTaskId: this.activeTaskId, queueCount: this.queueCount, selectedCli: this.selectedCli, selectedModel: this.selectedModel, cliOptions: this.cliOptions })
  }

  toggleFullscreen() {
    if (this.fullscreenPanel) {
      const panel = this.fullscreenPanel
      this.fullscreenPanel = null
      panel.dispose()
      vscode.commands.executeCommand('keaTeam.virtualOffice.focus')
      return
    }
    const panel = vscode.window.createWebviewPanel('keaTeam.officeFullscreen', 'Kea Virtual Office', vscode.ViewColumn.Active, {
      enableScripts: true,
      retainContextWhenHidden: true,
      localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, 'webview'), vscode.Uri.joinPath(this.extensionUri, 'assets', 'icons')],
    })
    this.fullscreenPanel = panel
    panel.webview.html = this.html(panel.webview)
    this.views.add(panel.webview)
    const receive = panel.webview.onDidReceiveMessage((message) => message?.type === 'ready' ? this.publishOne(panel.webview) : this.onMessage(message))
    panel.onDidDispose(() => {
      this.views.delete(panel.webview)
      receive.dispose()
      if (this.fullscreenPanel === panel) this.fullscreenPanel = null
    })
    this.publishOne(panel.webview)
  }

  onMessage(message) {
    if (!message || typeof message !== 'object') return
    if (message.type === 'open-agent' && AGENTS.some((agent) => agent.id === message.agentId)) {
      const agent = this.state.agents.get(message.agentId)
      vscode.window.showInformationMessage(`${agent.name} · ${agent.specialty} · ${agent.status}`)
    }
    if (message.type === 'execute-prompt') {
      if (typeof message.prompt === 'string' && message.prompt.length <= 20000 && (message.attachments === undefined || (Array.isArray(message.attachments) && message.attachments.length <= 5))) vscode.commands.executeCommand('keaTeam.executePrompt', { prompt: message.prompt, attachments: message.attachments || [] })
      else if (message.prompt === undefined) vscode.commands.executeCommand('keaTeam.executePrompt')
      else vscode.window.showWarningMessage('O prompt precisa ter até 20.000 caracteres.')
    }
    if (message.type === 'select-cli' && typeof message.cliId === 'string' && message.cliId.length <= 30) {
      vscode.commands.executeCommand('keaTeam.selectCli', message.cliId)
    }
    if (message.type === 'select-model' && typeof message.model === 'string' && message.model.length <= 100) {
      vscode.commands.executeCommand('keaTeam.selectModel', message.model)
    }
    if (message.type === 'create-activity') {
      if (typeof message.title !== 'string' || message.title.length > 180 ||
          (message.description !== undefined && (typeof message.description !== 'string' || message.description.length > 5000)) ||
          (message.attachments !== undefined && (!Array.isArray(message.attachments) || message.attachments.length > 5)) ||
          (message.agentId !== '' && !AGENTS.some((agent) => agent.id === message.agentId))) {
        vscode.window.showWarningMessage('Informe uma atividade válida e escolha um agente disponível.')
      } else vscode.commands.executeCommand('keaTeam.createActivity', { title: message.title, description: message.description || '', agentId: message.agentId || undefined, creatorCli: message.creatorCli, model: message.model, attachments: message.attachments || [] })
    }
    if (message.type === 'edit-backlog-activity') {
      if (typeof message.taskId !== 'string' || message.taskId.length > 100 || typeof message.title !== 'string' || message.title.length > 180 || typeof message.description !== 'string' || message.description.length > 5000) {
        vscode.window.showWarningMessage('Informe um título e uma descrição válidos para a atividade.')
      } else vscode.commands.executeCommand('keaTeam.editBacklogActivity', { taskId: message.taskId, title: message.title, description: message.description })
    }
    if (message.type === 'prioritize-backlog-activity' && typeof message.taskId === 'string' && message.taskId.length <= 100) {
      vscode.commands.executeCommand('keaTeam.prioritizeBacklogActivity', message.taskId)
    }
    if (message.type === 'remove-board-activity' && typeof message.taskId === 'string' && message.taskId.length <= 100) {
      vscode.commands.executeCommand('keaTeam.removeBoardActivity', message.taskId)
    }
    if (message.type === 'run-activity' && typeof message.taskId === 'string' && message.taskId.length <= 100) vscode.commands.executeCommand('keaTeam.runActivity', message.taskId)
    if (message.type === 'run-all-activities') vscode.commands.executeCommand('keaTeam.runAllActivities')
    if (message.type === 'remove-event' && typeof message.eventId === 'string' && message.eventId.length <= 100) {
      vscode.commands.executeCommand('keaTeam.removeActivityEvent', message.eventId)
    }
    if (message.type === 'clear-activity-events') vscode.commands.executeCommand('keaTeam.clearActivityEvents')
    if (message.type === 'maximize') this.toggleFullscreen()
    if (message.type === 'demo') vscode.commands.executeCommand('keaTeam.demoMode')
    if (message.type === 'open-history') vscode.commands.executeCommand('keaTeam.showHistory')
    if (message.type === 'stop') vscode.commands.executeCommand('keaTeam.stopExecution')
    if (message.type === 'export-history') vscode.commands.executeCommand('keaTeam.exportHistory')
    if (message.type === 'clear-history') vscode.commands.executeCommand('keaTeam.clearHistory')
    if (message.type === 'clear-token-usage') vscode.commands.executeCommand('keaTeam.clearTokenUsage')
  }

  dispose() { this.disposables.forEach((item) => item.dispose()); this.fullscreenPanel?.dispose(); this.views.clear() }
}

module.exports = { OfficeViewProvider }
