(() => {
  const vscode = acquireVsCodeApi()
  const root = document.getElementById('root')
  const logoUrl = document.querySelector('meta[name="kea-logo"]')?.content || ''
  let state = null
  let history = []
  let activeTab = 'office'
  let selectedAgent = null
  let compact = false
  let historyAgent = ''
  let historyStatus = ''
  let activityFormOpen = false
  let codexResponseText = ''
  let codexResponseStatus = 'idle'
  let fullscreen = false
  let executionBusy = false
  let queueCount = 0

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
  const prettyTime = (value) => value ? new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'
  const stateLabels = { IDLE: 'Aguardando execução', AWAITING: 'Aguardando execução', QUEUED: 'Na fila', ANALYZING: 'Analisando', PLANNING: 'Planejando', WORKING: 'Trabalhando', IMPLEMENTING: 'Implementando', COLLABORATING: 'Em colaboração', REVIEWING: 'Revisando', VALIDATING: 'Validando', TESTING: 'Executando testes', WAITING: 'Aguardando dependência', WAITING_CORRECTION: 'Aguardando correção', NOT_APPLICABLE: 'Não aplicável', BLOCKED: 'Bloqueado', FAILED: 'Erro', COMPLETED: 'Concluído', CANCELLED: 'Cancelado', UNKNOWN: 'Não confirmado', DISCONNECTED: 'Desconectado' }

  function robot(agent) {
    return `<svg class="robot" viewBox="0 0 64 64" role="img" aria-label="Personagem ${escapeHtml(agent.name)}"><path d="M32 7v7M27 7h10" stroke="${agent.color}" stroke-width="3" stroke-linecap="round"/><rect x="11" y="17" width="42" height="31" rx="12" fill="var(--robot-shell)" stroke="${agent.color}" stroke-width="3"/><circle cx="24" cy="31" r="3.3" fill="${agent.color}"/><circle cx="40" cy="31" r="3.3" fill="${agent.color}"/><path d="M24 40q8 6 16 0" fill="none" stroke="${agent.color}" stroke-width="2.5" stroke-linecap="round"/><path d="M17 49v7m30-7v7" stroke="${agent.color}" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="15" r="2" fill="${agent.color}"/></svg>`
  }

  function render() {
    if (!state) return
    const active = state.agents.filter((agent) => ['QUEUED', 'ANALYZING', 'PLANNING', 'WORKING', 'IMPLEMENTING', 'COLLABORATING', 'REVIEWING', 'VALIDATING', 'TESTING'].includes(agent.status)).length
    const blocked = state.agents.filter((agent) => ['BLOCKED', 'FAILED'].includes(agent.status)).length
    const progress = state.progress === null ? 'Sem dados suficientes' : `${state.progress}% · ${state.taskCounts.completed}/${state.taskCounts.total} tarefas`
    const demoFlag = state.demo ? '<span class="demo-flag">DEMO · EVENTOS SIMULADOS</span>' : ''
    const executionId = state.executionId ? escapeHtml(state.executionId) : 'Aguardando execução'
    root.innerHTML = `
      <div class="app-shell ${compact ? 'compact' : ''} ${fullscreen ? 'is-fullscreen' : ''}">
        <header class="topbar">
          <div class="brand-mark"><img src="${escapeHtml(logoUrl)}" alt="KeaLex"></div>
          <div class="brand"><div class="eyebrow">KEALEX · AGENTS TEAM</div><h1>Kea Virtual Office - Lab de Passos</h1></div>
          <div class="connection"><span class="live-dot ${state.source === 'LOCAL_EVENTS' ? 'local' : ''}"></span><span>${escapeHtml(state.source === 'SIMULATED' ? 'Modo demonstração' : state.source === 'RUNTIME_OBSERVED' ? 'Codex CLI observado' : 'Eventos locais')}</span>${demoFlag}</div>
          <button class="icon-button" data-action="compact" title="Alternar modo compacto" aria-label="Alternar modo compacto">${compact ? '↗' : '↙'}</button>
          <button class="icon-button" data-action="stop" title="Cancelar execução" aria-label="Cancelar execução" ${['IDLE', 'COMPLETED', 'FAILED', 'CANCELLED'].includes(state.phase) ? 'disabled' : ''}>■</button>
          <button class="icon-button" data-action="maximize" title="${fullscreen ? 'Restaurar ao painel lateral' : 'Expandir no editor'}" aria-label="${fullscreen ? 'Restaurar ao painel lateral' : 'Expandir no editor'}">${fullscreen ? '↙' : '⛶'}</button>
        </header>
        <section class="summary-strip" aria-label="Resumo da execução">
          <div class="summary-item"><span class="summary-label">EXECUÇÃO</span><strong title="${executionId}">${executionId}</strong></div>
          <div class="summary-item"><span class="summary-label">FASE</span><strong>${escapeHtml(state.phase)}</strong></div>
          <div class="summary-item"><span class="summary-label">EM ATIVIDADE</span><strong>${active} agente${active === 1 ? '' : 's'}</strong></div>
          <div class="summary-item"><span class="summary-label">PROGRESSO REGISTRADO</span><strong>${escapeHtml(progress)}</strong></div>
          <div class="summary-item alert-summary"><span class="summary-label">BLOQUEADOS / FALHAS</span><strong>${blocked}</strong></div>
        </section>
        <nav class="tabs" role="tablist" aria-label="Painéis do escritório">
          <button data-tab="office" class="tab ${activeTab === 'office' ? 'selected' : ''}" role="tab" aria-selected="${activeTab === 'office'}">Escritório</button>
          <button data-tab="activity" class="tab ${activeTab === 'activity' ? 'selected' : ''}" role="tab" aria-selected="${activeTab === 'activity'}">Atividades <span>${state.events.length}</span></button>
          <button data-tab="tests" class="tab ${activeTab === 'tests' ? 'selected' : ''}" role="tab" aria-selected="${activeTab === 'tests'}">Testes</button>
          <button data-tab="history" class="tab ${activeTab === 'history' ? 'selected' : ''}" role="tab" aria-selected="${activeTab === 'history'}">Histórico <span>${history.length}</span></button>
        </nav>
        <main>${renderMain()}</main>
      </div>`
    bind()
  }

  function renderMain() {
    if (activeTab === 'activity') return renderEvents()
    if (activeTab === 'tests') return renderTests()
    if (activeTab === 'history') return renderHistory()
    return renderOffice()
  }

  function renderCodexResponse() {
    if (codexResponseStatus === 'idle') return ''
    const running = codexResponseStatus === 'running'
    const label = running ? 'Processando solicitação…' : codexResponseStatus === 'completed' ? 'Concluído' : codexResponseStatus === 'cancelled' ? 'Cancelado' : 'Falha'
    const content = codexResponseText || (running ? 'Aguardando a resposta do modelo…' : 'O Codex não retornou texto.')
    return `<section class="codex-response ${escapeHtml(codexResponseStatus)}" aria-live="polite"><div class="response-heading"><span class="eyebrow">RESPOSTA DO CODEX</span><span>${label}</span></div><div class="response-body">${escapeHtml(content)}</div></section>`
  }

  function renderOffice() {
    const positions = ['pos-command', 'pos-architect', 'pos-business', 'pos-frontend', 'pos-backend', 'pos-qa']
    const people = state.agents.map((agent, index) => {
      const current = selectedAgent === agent.id ? 'focused' : ''
      const active = ['ANALYZING', 'WORKING', 'IMPLEMENTING', 'COLLABORATING', 'REVIEWING', 'VALIDATING', 'TESTING'].includes(agent.status)
      return `<button class="station ${positions[index]} ${current} state-${escapeHtml(agent.status.toLowerCase())}" data-agent="${agent.id}" title="${escapeHtml(agent.name)} · ${escapeHtml(stateLabels[agent.status] || agent.status)}">
        <div class="station-head"><span class="station-led ${escapeHtml(agent.status.toLowerCase())}"></span><span class="station-label">${escapeHtml(agent.station)}</span><span class="station-state">${escapeHtml(stateLabels[agent.status] || agent.status)}</span></div>
        <div class="desk-scene">
          <div class="monitor"><div class="monitor-glow"></div><div class="screen-lines"><i></i><i></i><i></i></div></div>
          <div class="person ${active ? 'is-active' : ''}">${robot(agent)}</div>
          <div class="desk"></div><div class="chair"></div>
          <span class="spark spark-one"></span><span class="spark spark-two"></span>
        </div>
        <div class="station-meta"><strong>${escapeHtml(agent.name)}</strong><span>${escapeHtml(agent.role)}</span></div>
        <p class="station-activity">${escapeHtml(agent.activity)}</p>
      </button>`
    }).join('')
    const pendingTasks = state.tasks.filter((task) => ['QUEUED', 'BLOCKED', 'WORKING'].includes(task.status)).length
    const taskCards = state.tasks.map((task) => `<div class="task-chip ${escapeHtml(task.status.toLowerCase())}"><span></span><strong>${escapeHtml(task.title)}</strong><small>${escapeHtml(task.status)}${task.agentId ? ` · ${escapeHtml(task.agentId.replace('kea-', ''))}` : ''}</small><button class="task-play" type="button" data-run-activity="${escapeHtml(task.id)}" title="Executar esta atividade" aria-label="Executar ${escapeHtml(task.title)}" ${executionBusy ? 'disabled' : ''}>▶</button></div>`).join('')
    const agentOptions = state.agents.map((agent) => `<option value="${escapeHtml(agent.id)}">${escapeHtml(agent.name)}</option>`).join('')
    const detail = state.agents.find((agent) => agent.id === selectedAgent)
    const activeAgent = state.agents.filter((agent) => ['ANALYZING', 'PLANNING', 'IMPLEMENTING', 'WORKING', 'COLLABORATING', 'REVIEWING', 'VALIDATING', 'TESTING', 'WAITING_CORRECTION'].includes(agent.status)).sort((left, right) => Date.parse(right.updatedAt || 0) - Date.parse(left.updatedAt || 0))[0]
    const owner = activeAgent ? `<div class="current-owner"><span class="eyebrow">RESPONSÁVEL PELA ETAPA ATUAL</span><strong>${escapeHtml(activeAgent.name)} · ${escapeHtml(stateLabels[activeAgent.status] || activeAgent.status)}</strong><span>${escapeHtml(activeAgent.activity)}</span></div>` : ''
    const queueLabel = executionBusy ? (queueCount ? `Fila em execução · ${queueCount}` : 'Outra execução em andamento') : `Executar todas (${pendingTasks})`
    const flowPanel = `<section class="panel-block flow-panel"><div class="panel-title"><div><span class="eyebrow">FLUXO ATUAL</span><h3>Quadro de trabalho</h3>${owner}</div><div class="flow-actions"><button class="button primary" type="button" data-action="run-all" ${executionBusy || !pendingTasks ? 'disabled' : ''}>▶ ${queueLabel}</button><button class="button subtle" type="button" data-action="toggle-activity">＋ Informar atividade</button></div></div>${activityFormOpen ? `<form class="activity-form" data-activity-form><label for="activity-title">Atividade</label><input id="activity-title" name="title" maxlength="180" placeholder="Descreva uma atividade" required><label for="activity-agent">Responsável</label><select id="activity-agent" name="agentId"><option value="">Sem responsável</option>${agentOptions}</select><div class="activity-form-actions"><button class="button subtle" type="button" data-action="cancel-activity">Cancelar</button><button class="button primary" type="submit">Adicionar ao fluxo</button></div></form>` : ''}<div class="task-list">${taskCards || '<div class="empty-note">Informe uma atividade ou aguarde eventos task.created, task.assigned ou task.started.</div>'}</div><div class="flow-count">${state.taskCounts.total} atividades registradas · progresso baseado somente em tarefas registradas. A fila executa uma atividade por vez.</div></section>`
    return `<section class="office-layout" aria-label="Escritório virtual isométrico">
      <form class="prompt-composer" data-prompt-form><label for="project-prompt"><span class="eyebrow">NOVA SOLICITAÇÃO</span><strong>O que o Kea Team deve executar neste projeto?</strong></label><textarea id="project-prompt" name="prompt" maxlength="20000" rows="3" placeholder="Descreva a tarefa para o projeto aberto no VS Code…" required></textarea><div class="prompt-submit-row"><span class="prompt-hint">Envia direto ao Codex CLI no workspace atual.</span><button class="button primary" type="submit">Enviar para execução</button></div></form>
      ${renderCodexResponse()}${flowPanel}<div class="scene-header"><div><span class="eyebrow">PLANTA DE OPERAÇÃO</span><h2>Um time. Seis especialidades.</h2></div><div class="scene-legend"><span><i class="legend-active"></i> Em atividade</span><span><i class="legend-waiting"></i> Aguardando</span></div></div>
      <div class="virtual-room"><div class="room-grid"></div><div class="room-beam beam-left"></div><div class="room-beam beam-right"></div><div class="meeting-room"><span class="meeting-light"></span><span>SALA DE REUNIÃO</span><div class="meeting-table"></div><div class="meeting-seat"></div></div>${people}<div class="room-sign">KEA TEAM · STUDIO 01</div><div class="room-plants plant-a">✦</div><div class="room-plants plant-b">✦</div></div>
      <div class="lower-panels single-panel"><section class="panel-block detail-block"><div class="panel-title"><div><span class="eyebrow">ESTAÇÃO SELECIONADA</span><h3>${detail ? escapeHtml(detail.name) : 'Clique em uma estação'}</h3></div></div>${detail ? `<p class="detail-specialty">${escapeHtml(detail.specialty)}</p><div class="detail-row"><span>Estado</span><strong>${escapeHtml(stateLabels[detail.status] || detail.status)}</strong></div><div class="detail-row"><span>Origem</span><strong>${escapeHtml(detail.source || 'Sem evento recebido')}</strong></div><div class="detail-row"><span>Última atualização</span><strong>${prettyTime(detail.updatedAt)}</strong></div>` : '<p class="empty-note">Cada estação mostra somente o estado confirmado por eventos.</p>'}</section></div>
    </section>`
  }

  function renderEvents() {
    const rows = state.events.slice().reverse().map((event) => `<article class="event-row"><span class="event-time">${prettyTime(event.timestamp)}</span><span class="event-source ${escapeHtml(event.source.toLowerCase())}">${escapeHtml(event.source.replace('_', ' '))}</span><div><strong>${escapeHtml(event.event_type)}</strong><p>${escapeHtml(event.activity)}</p></div><span class="event-agent">${escapeHtml(event.agent_id?.replace('kea-', '') || event.phase || '')}${event.target_agent_id ? ` → ${escapeHtml(event.target_agent_id.replace('kea-', ''))}` : ''}</span><button class="remove-event" type="button" data-remove-event="${escapeHtml(event.event_id)}" title="Remover esta linha" aria-label="Remover evento">×</button></article>`).join('')
    return `<section class="data-panel"><div class="panel-title"><div><span class="eyebrow">REGISTROS OPERACIONAIS</span><h2>Atividades recebidas</h2></div><div class="activity-history-actions"><span class="quiet-count">${state.events.length} eventos</span><button class="button subtle" data-action="clear-activity-events" ${state.events.length ? '' : 'disabled'}>Limpar tudo</button></div></div><div class="event-list">${rows || '<div class="empty-state"><div class="empty-orbit">⌁</div><strong>Aguardando eventos</strong><p>Inicie uma execução ou emita um evento local para acompanhar as etapas reais.</p></div>'}</div></section>`
  }

  function renderTests() {
    const tests = state.events.filter((event) => event.event_type.startsWith('test.') || event.event_type.startsWith('build.')).slice().reverse()
    return `<section class="data-panel"><div class="panel-title"><div><span class="eyebrow">EVIDÊNCIAS DE QUALIDADE</span><h2>Testes e builds</h2></div><span class="quiet-count">${tests.length} eventos observados</span></div><div class="event-list">${tests.map((event) => `<article class="event-row"><span class="event-time">${prettyTime(event.timestamp)}</span><span class="test-status ${event.event_type.endsWith('failed') ? 'failed' : event.event_type.endsWith('passed') || event.event_type.endsWith('completed') ? 'passed' : 'running'}">${escapeHtml(event.event_type)}</span><div><p>${escapeHtml(event.activity)}</p></div></article>`).join('') || '<div class="empty-state"><div class="empty-orbit">✓</div><strong>Nenhum teste reportado</strong><p>A extensão não inicia testes automaticamente. Eventos de teste só aparecem quando um processo ou agente os registra.</p></div>'}</div></section>`
  }

  function renderHistory() {
    const matching = history.filter((item) => (!historyAgent || item.agents?.includes(historyAgent)) && (!historyStatus || item.status === historyStatus))
    const rows = matching.slice().reverse().map((item) => `<article class="event-row"><span class="event-time">${prettyTime(item.startedAt)}</span><span class="test-status ${escapeHtml((item.status || 'RUNNING').toLowerCase())}">${escapeHtml(item.status || 'RUNNING')}</span><div><strong>${escapeHtml(item.phase)} · ${escapeHtml(item.activity)}</strong><p>${escapeHtml(item.id)} · ${item.eventCount} eventos · ${escapeHtml(item.agents?.join(', ') || 'sem agente identificado')}${item.finishedAt ? ` · finalizado ${prettyTime(item.finishedAt)}` : ''}</p></div></article>`).join('')
    const agents = [...new Set(history.flatMap((item) => item.agents || []))]
    return `<section class="data-panel"><div class="panel-title"><div><span class="eyebrow">ARMAZENAMENTO LOCAL</span><h2>Histórico de execuções</h2></div><span class="quiet-count">${matching.length} execuções · prompts não armazenados</span></div><div class="history-tools"><select data-history-agent aria-label="Filtrar por agente"><option value="">Todos os agentes</option>${agents.map((agent) => `<option value="${escapeHtml(agent)}" ${historyAgent === agent ? 'selected' : ''}>${escapeHtml(agent)}</option>`).join('')}</select><select data-history-status aria-label="Filtrar por status"><option value="">Todos os estados</option>${['RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED'].map((status) => `<option value="${status}" ${historyStatus === status ? 'selected' : ''}>${status}</option>`).join('')}</select><button class="button subtle" data-action="export-history">Exportar</button><button class="button subtle" data-action="clear-history" ${history.length ? '' : 'disabled'}>Limpar histórico</button></div><div class="event-list">${rows || '<div class="empty-state"><div class="empty-orbit">⌂</div><strong>Seu histórico está vazio</strong><p>Eventos reais são resumidos localmente. Eventos simulados ficam de fora.</p></div>'}</div></section>`
  }

  function bind() {
    root.querySelectorAll('[data-remove-event]').forEach((button) => button.addEventListener('click', () => {
      vscode.postMessage({ type: 'remove-event', eventId: button.dataset.removeEvent })
    }))
    root.querySelectorAll('[data-run-activity]').forEach((button) => button.addEventListener('click', () => {
      vscode.postMessage({ type: 'run-activity', taskId: button.dataset.runActivity })
    }))
    root.querySelector('[data-activity-form]')?.addEventListener('submit', (event) => {
      event.preventDefault()
      const form = event.currentTarget
      const data = new FormData(form)
      const title = String(data.get('title') || '').trim()
      if (!title) return
      vscode.postMessage({ type: 'create-activity', title, agentId: String(data.get('agentId') || '') })
      activityFormOpen = false
      render()
    })
    root.querySelector('[data-prompt-form]')?.addEventListener('submit', (event) => {
      event.preventDefault()
      const input = root.querySelector('#project-prompt')
      const prompt = input?.value.trim()
      if (!prompt) { input?.focus(); return }
      vscode.postMessage({ type: 'execute-prompt', prompt })
      input.value = ''
    })
    root.querySelectorAll('[data-tab]').forEach((button) => button.addEventListener('click', () => { activeTab = button.dataset.tab; render() }))
    root.querySelectorAll('[data-agent]').forEach((button) => button.addEventListener('click', () => { selectedAgent = button.dataset.agent; render() }))
    root.querySelector('[data-history-agent]')?.addEventListener('change', (event) => { historyAgent = event.target.value; render() })
    root.querySelector('[data-history-status]')?.addEventListener('change', (event) => { historyStatus = event.target.value; render() })
    root.querySelectorAll('[data-action]').forEach((button) => button.addEventListener('click', () => {
      const actions = { compact: () => { compact = !compact; render() }, execute: () => { activeTab = 'office'; render(); root.querySelector('#project-prompt')?.focus() }, maximize: () => vscode.postMessage({ type: 'maximize' }), 'run-all': () => vscode.postMessage({ type: 'run-all-activities' }), stop: () => vscode.postMessage({ type: 'stop' }), 'export-history': () => vscode.postMessage({ type: 'export-history' }), 'clear-history': () => vscode.postMessage({ type: 'clear-history' }), 'clear-activity-events': () => vscode.postMessage({ type: 'clear-activity-events' }), 'toggle-activity': () => { activityFormOpen = !activityFormOpen; render() }, 'cancel-activity': () => { activityFormOpen = false; render() } }
      actions[button.dataset.action]?.()
    }))
  }

  window.addEventListener('message', (event) => {
    if (event.data?.type === 'codex-response') {
      codexResponseText = typeof event.data.text === 'string' ? event.data.text : ''
      codexResponseStatus = ['running', 'completed', 'failed', 'cancelled'].includes(event.data.status) ? event.data.status : 'idle'
      render()
    } else if (event.data?.type === 'state') {
      state = event.data.state
      history = event.data.history || []
      fullscreen = event.data.fullscreen === true
      executionBusy = event.data.executionBusy === true
      queueCount = Number(event.data.queueCount) || 0
      render()
    }
  })
  vscode.postMessage({ type: 'ready' })
})()
