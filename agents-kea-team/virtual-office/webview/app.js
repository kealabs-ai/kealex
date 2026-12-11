(() => {
  const vscode = acquireVsCodeApi()
  const root = document.getElementById('root')
  const logoUrl = document.querySelector('meta[name="kea-logo"]')?.content || ''
  let state = null
  let history = []
  let tokenUsage = []
  let activeTab = 'office'
  let selectedAgent = null
  let compact = false
  let historyAgent = ''
  let historyStatus = ''
  let activityFormOpen = false
  let activityFiles = []
  let activityDraft = { title: '', description: '', agentId: '', creatorCli: 'codex', model: '' }
  let editingTaskId = null
  let editingTaskDraft = { title: '', description: '' }
  let draggingTaskId = null
  let promptFiles = []
  let promptDraft = ''
  let activityError = ''
  let promptError = ''
  let codexResponseText = ''
  let codexResponseStatus = 'idle'
  let fullscreen = false
  let executionBusy = false
  let queueCount = 0
  let selectedCli = 'codex'
  let selectedModel = ''

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
  const prettyTime = (value) => value ? new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'
  const stateLabels = { IDLE: 'Aguardando execução', AWAITING: 'Aguardando execução', QUEUED: 'Na fila', ANALYZING: 'Analisando', PLANNING: 'Planejando', WORKING: 'Trabalhando', IMPLEMENTING: 'Implementando', COLLABORATING: 'Em colaboração', REVIEWING: 'Revisando', VALIDATING: 'Validando', TESTING: 'Executando testes', WAITING: 'Aguardando dependência', WAITING_CORRECTION: 'Aguardando correção', NOT_APPLICABLE: 'Não aplicável', BLOCKED: 'Bloqueado', FAILED: 'Erro', COMPLETED: 'Concluído', CANCELLED: 'Cancelado', UNKNOWN: 'Não confirmado', DISCONNECTED: 'Desconectado' }
  let cliOptions = [
    { id: 'codex', label: 'Codex', models: [{ id: '', label: 'Padrão do Codex' }] },
    { id: 'claude', label: 'Claude Code', models: [{ id: '', label: 'Padrão do Claude' }] },
    { id: 'copilot', label: 'GitHub Copilot', models: [{ id: '', label: 'Padrão do Copilot' }] },
    { id: 'opencode', label: 'OpenCode', models: [{ id: '', label: 'Padrão do OpenCode' }] },
    { id: 'gemini', label: 'Gemini CLI', models: [{ id: '', label: 'Padrão do Gemini' }] },
  ]
  const cliLabel = () => cliOptions.find((cli) => cli.id === selectedCli)?.label || 'Codex'
  const cliModels = (cliId) => cliOptions.find((cli) => cli.id === cliId)?.models || [{ id: '', label: 'Padrão do CLI' }]
  const modelLabel = (cliId, modelId) => cliModels(cliId).find((model) => model.id === modelId)?.label || ''
  const boardColumns = [
    { id: 'BACKLOG', label: 'Backlog' },
    { id: 'TODO', label: 'To Do' },
    { id: 'IN_PROGRESS', label: 'In Progress' },
    { id: 'IN_TEST', label: 'In Test' },
    { id: 'DONE', label: 'Done' },
  ]
  const motionStatuses = new Set(['ANALYZING', 'PLANNING', 'WORKING', 'IMPLEMENTING', 'COLLABORATING', 'REVIEWING', 'VALIDATING', 'TESTING', 'WAITING_CORRECTION'])
  const phaseMotionAgents = {
    DISCOVERY: ['kea-business'],
    BUSINESS: ['kea-business'],
    PLANNING: ['kea-orchestrator'],
    ARCHITECTURE: ['kea-architect'],
    DEVELOPMENT: ['kea-frontend', 'kea-backend'],
    IMPLEMENTATION: ['kea-frontend', 'kea-backend'],
    TESTING: ['kea-qa'],
    VALIDATION: ['kea-qa'],
    REVIEW: ['kea-qa'],
    CONSOLIDATION: ['kea-orchestrator'],
  }
  function taskColumn(task) {
    if (task.status === 'COMPLETED') return 'DONE'
    if (task.status === 'IN_TEST') return 'IN_TEST'
    if (task.status === 'WORKING') return 'IN_PROGRESS'
    if (task.status === 'BLOCKED') return 'TODO'
    return task.kanbanColumn === 'TODO' || task.agentId || task.priority ? 'TODO' : 'BACKLOG'
  }

  const allowedFileExtensions = new Set(['pdf', 'doc', 'docx', 'txt', 'md', 'png', 'jpg', 'jpeg', 'webp'])
  function validateAttachments(files, current = []) {
    const combined = [...current, ...files]
    if (combined.length > 5) return 'Selecione no máximo 5 arquivos por solicitação.'
    if (combined.reduce((total, file) => total + file.size, 0) > 20 * 1024 * 1024) return 'O tamanho total dos anexos deve ser de até 20 MB.'
    for (const file of files) {
      const extension = file.name.split('.').pop()?.toLowerCase() || ''
      if (!allowedFileExtensions.has(extension)) return `${file.name}: formato não suportado.`
      if (!file.size || file.size > 10 * 1024 * 1024) return `${file.name}: cada arquivo deve ter até 10 MB.`
    }
    return ''
  }
  function readAttachment(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onerror = () => reject(new Error(`Não foi possível ler ${file.name}.`))
      reader.onload = () => {
        const dataUrl = String(reader.result || '')
        const separator = dataUrl.indexOf(',')
        if (separator < 0) return reject(new Error(`Não foi possível ler ${file.name}.`))
        resolve({ name: file.name, mimeType: file.type, data: dataUrl.slice(separator + 1) })
      }
      reader.readAsDataURL(file)
    })
  }
  async function serializeAttachments(files) {
    return Promise.all(files.map(readAttachment))
  }
  function renderAttachmentList(files, scope) {
    if (!files.length) return ''
    return `<ul class="attachment-list" aria-label="Arquivos selecionados">${files.map((file, index) => `<li><span>${escapeHtml(file.name)}</span><small>${Math.ceil(file.size / 1024)} KB</small><button type="button" data-remove-attachment="${scope}" data-index="${index}" aria-label="Remover ${escapeHtml(file.name)}">×</button></li>`).join('')}</ul>`
  }

  const characterLooks = [
    { skin: '#A86F52', hair: '#172536', hairPath: 'M17 27q1-16 15-16t15 16q-5-7-10-8-7 7-20 8' },
    { skin: '#F0C9A5', hair: '#31241F', hairPath: 'M16 27q0-16 16-16 13 0 16 15l-5 6-2-10q-12 3-24-1l-1 12z' },
    { skin: '#D69A73', hair: '#51372F', hairPath: 'M17 28q-2-17 15-17 16 0 15 17l-5-5-2-5q-9 7-22 6z' },
    { skin: '#8D5B45', hair: '#20252B', hairPath: 'M17 29q-2-18 15-18 16 0 15 18-5-8-12-9-8 8-18 9' },
    { skin: '#E8B992', hair: '#7A4A2A', hairPath: 'M17 27q0-16 15-16t15 16l-4 3q-4-6-11-8-7 4-15 5z' },
    { skin: '#BD8060', hair: '#302722', hairPath: 'M16 28q-1-17 16-17 16 0 16 17l-5-4-2-7q-12 8-24 5z' },
  ]

  function character(agent, index) {
    const look = characterLooks[index % characterLooks.length]
    const accent = escapeHtml(agent.color)
    return `<svg class="character" viewBox="0 0 64 72" role="img" aria-label="Agente ${escapeHtml(agent.name)}"><ellipse class="character-shadow" cx="32" cy="68" rx="18" ry="3" fill="#081b33" opacity=".16"/><g class="character-body"><path d="M13 67q1-21 19-21t19 21" fill="${accent}"/><path d="M25 45h14v10q-7 7-14 0z" fill="${look.skin}"/><path d="M17 68q1-17 15-17l-5 17m20 0q-1-17-15-17l5 17" fill="${accent}"/><rect x="27" y="59" width="10" height="6" rx="2" fill="#ffffff" opacity=".82"/></g><g class="character-head"><ellipse cx="32" cy="30" rx="16" ry="18" fill="${look.skin}"/><path d="${look.hairPath}" fill="${look.hair}"/><circle class="character-eye" cx="26" cy="31" r="1.5" fill="#172b3a"/><circle class="character-eye" cx="38" cy="31" r="1.5" fill="#172b3a"/><path d="M28 39q4 3 8 0" fill="none" stroke="#8b5142" stroke-width="1.5" stroke-linecap="round"/><path d="M21 29q5-3 10 0m2 0q5-3 10 0" fill="none" stroke="${look.hair}" stroke-width="2.3" stroke-linecap="round"/><circle class="character-pin" cx="48" cy="25" r="2" fill="${accent}"/></g></svg>`
  }

  function render() {
    if (!state) return
    const active = state.agents.filter((agent) => motionStatuses.has(agent.status)).length
    const blocked = state.agents.filter((agent) => ['BLOCKED', 'FAILED'].includes(agent.status)).length
    const progress = state.progress === null ? 'Sem dados suficientes' : `${state.progress}% · ${state.taskCounts.completed}/${state.taskCounts.total} tarefas`
    const demoFlag = state.demo ? '<span class="demo-flag">DEMO · EVENTOS SIMULADOS</span>' : ''
    const executionId = state.executionId ? escapeHtml(state.executionId) : 'Aguardando execução'
    root.innerHTML = `
      <div class="app-shell ${compact ? 'compact' : ''} ${fullscreen ? 'is-fullscreen' : ''}">
        <header class="topbar">
          <div class="brand-mark"><img src="${escapeHtml(logoUrl)}" alt="KeaLex"></div>
          <div class="brand"><div class="eyebrow">KEALEX · AGENTS TEAM</div><h1>KEA TEAM - LAB CANASTRA</h1></div>
          <div class="connection"><span class="live-dot ${state.source === 'LOCAL_EVENTS' ? 'local' : ''}"></span><span>${escapeHtml(state.source === 'SIMULATED' ? 'Modo demonstração' : state.source === 'RUNTIME_OBSERVED' ? 'CLI observado' : 'Eventos locais')}</span>${demoFlag}</div>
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
          <button data-tab="tokens" class="tab ${activeTab === 'tokens' ? 'selected' : ''}" role="tab" aria-selected="${activeTab === 'tokens'}">Consumo de tokens</button>
          <button data-tab="history" class="tab ${activeTab === 'history' ? 'selected' : ''}" role="tab" aria-selected="${activeTab === 'history'}">Histórico <span>${history.length}</span></button>
        </nav>
        <main>${renderMain()}</main>
      </div>`
    root.querySelectorAll('input[type="file"]').forEach((input) => { input.accept = '.pdf,.doc,.docx,.txt,.md,.png,.jpg,.jpeg,.webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown,image/png,image/jpeg,image/webp' })
    const promptInput = root.querySelector('#project-prompt')
    if (promptInput) promptInput.value = promptDraft
    const activityTitle = root.querySelector('#activity-title')
    const activityDescription = root.querySelector('#activity-description')
    const activityAgent = root.querySelector('#activity-agent')
    if (activityTitle) activityTitle.value = activityDraft.title
    if (activityDescription) activityDescription.value = activityDraft.description
    if (activityAgent) activityAgent.value = activityDraft.agentId
    bind()
  }

  function renderMain() {
    if (activeTab === 'activity') return renderEvents()
    if (activeTab === 'tests') return renderTests()
    if (activeTab === 'tokens') return renderTokenUsage()
    if (activeTab === 'history') return renderHistory()
    return renderOffice()
  }

  function renderCodexResponse() {
    if (codexResponseStatus === 'idle') return ''
    const running = codexResponseStatus === 'running'
    const label = running ? 'Processando solicitação…' : codexResponseStatus === 'completed' ? 'Concluído' : codexResponseStatus === 'cancelled' ? 'Cancelado' : 'Falha'
    const content = codexResponseText || (running ? 'Aguardando a resposta do modelo…' : `${cliLabel()} não retornou texto.`)
    return `<section class="codex-response ${escapeHtml(codexResponseStatus)}" aria-live="polite"><div class="response-heading"><span class="eyebrow">RESPOSTA · ${escapeHtml(cliLabel())}</span><span>${label}</span></div><div class="response-body">${escapeHtml(content)}</div></section>`
  }

  function renderOffice() {
    const positions = ['pos-command', 'pos-architect', 'pos-business', 'pos-frontend', 'pos-backend', 'pos-qa']
    const specialistActive = state.agents.some((agent) => agent.id !== 'kea-orchestrator' && motionStatuses.has(agent.status))
    const phaseActors = new Set(executionBusy && !specialistActive ? (phaseMotionAgents[String(state.phase || '').toUpperCase()] || []) : [])
    const people = state.agents.map((agent, index) => {
      const current = selectedAgent === agent.id ? 'focused' : ''
      const active = motionStatuses.has(agent.status)
      const stageMotion = phaseActors.has(agent.id) && !active
      const moving = active || stageMotion
      return `<button class="station ${positions[index]} ${current} state-${escapeHtml(agent.status.toLowerCase())} ${active ? 'is-active' : ''} ${stageMotion ? 'is-stage-motion is-active' : ''}" data-agent="${agent.id}" title="${escapeHtml(agent.name)} · ${escapeHtml(stateLabels[agent.status] || agent.status)}">
        <div class="station-head"><span class="station-led ${escapeHtml(agent.status.toLowerCase())}"></span><span class="station-label">${escapeHtml(agent.station)}</span><span class="station-state">${escapeHtml(stateLabels[agent.status] || agent.status)}</span></div>
        <div class="desk-scene">
          <div class="monitor"><div class="monitor-glow"></div><div class="screen-lines"><i></i><i></i><i></i></div></div>
          <div class="person ${moving ? 'is-active' : ''}">${character(agent, index)}</div>
          <div class="desk"></div><div class="chair"></div>
          <span class="spark spark-one"></span><span class="spark spark-two"></span><span class="spark spark-three"></span>
        </div>
        <div class="station-meta"><strong>${escapeHtml(agent.name)}</strong><span>${escapeHtml(agent.role)}</span></div>
        <p class="station-activity">${escapeHtml(agent.activity)}</p>
      </button>`
    }).join('')
    const pendingTasks = state.tasks.filter((task) => ['QUEUED', 'BLOCKED', 'WORKING', 'IN_TEST'].includes(task.status)).length
    const taskCards = boardColumns.map((column) => {
      const columnTasks = state.tasks.filter((task) => taskColumn(task) === column.id)
        .sort((left, right) => Number(Boolean(right.priority)) - Number(Boolean(left.priority)))
      const cards = columnTasks.map((task) => {
        const done = task.status === 'COMPLETED'
        const blocked = task.status === 'BLOCKED'
        const backlog = column.id === 'BACKLOG' && task.status === 'QUEUED' && !task.agentId
        if (editingTaskId === task.id && backlog) {
          return `<article class="task-card task-editing"><form class="task-edit-form" data-edit-task-form="${escapeHtml(task.id)}"><label for="edit-title-${escapeHtml(task.id)}">Título</label><input id="edit-title-${escapeHtml(task.id)}" name="title" maxlength="180" required value="${escapeHtml(editingTaskDraft.title)}"><label for="edit-description-${escapeHtml(task.id)}">Descrição</label><textarea id="edit-description-${escapeHtml(task.id)}" name="description" maxlength="5000" rows="4">${escapeHtml(editingTaskDraft.description)}</textarea><div class="task-edit-actions"><button class="button subtle" type="button" data-cancel-task-edit>Cancelar</button><button class="button primary" type="submit">Salvar</button></div></form></article>`
        }
        const manufacturer = cliOptions.find((cli) => cli.id === task.creatorCli)?.label
        const selectedModelLabel = task.model ? modelLabel(task.creatorCli, task.model) : ''
        const removable = task.status === 'QUEUED' && ['BACKLOG', 'TODO'].includes(column.id)
        const backlogActions = backlog ? `<button class="task-card-action" type="button" data-edit-backlog="${escapeHtml(task.id)}" aria-label="Editar ${escapeHtml(task.title)}">Editar</button><button class="task-card-action emphasize" type="button" data-prioritize-backlog="${escapeHtml(task.id)}">Priorizar · To Do</button>` : ''
        const removeAction = removable ? `<button class="task-card-action danger" type="button" data-remove-activity="${escapeHtml(task.id)}" aria-label="Remover ${escapeHtml(task.title)}">Remover</button>` : ''
        return `<article class="task-card ${escapeHtml(task.status.toLowerCase())} ${task.priority ? 'task-prioritized' : ''}" ${backlog && editingTaskId !== task.id ? `draggable="true" data-backlog-card="${escapeHtml(task.id)}" title="Arraste para To Do para priorizar"` : ''}><div class="task-card-copy"><strong>${escapeHtml(task.title)}</strong>${task.description ? `<p>${escapeHtml(task.description)}</p>` : ''}<small>${manufacturer ? `Criado por ${escapeHtml(manufacturer)}${selectedModelLabel ? ` · ${escapeHtml(selectedModelLabel)}` : ''} · ` : ''}${task.priority ? 'Prioridade alta · ' : ''}${blocked ? 'Bloqueado · pode ser retomado' : column.label}${task.agentId ? ` · ${escapeHtml(task.agentId.replace('kea-', ''))}` : ''}${task.attachmentCount ? ` · ${task.attachmentCount} anexo${task.attachmentCount === 1 ? '' : 's'}` : ''}</small></div><div class="task-card-actions">${backlogActions}${removeAction}${done ? '<span class="task-done" aria-label="Atividade concluída">✓</span>' : `<button class="task-play" type="button" data-run-activity="${escapeHtml(task.id)}" title="Executar esta atividade" aria-label="Executar ${escapeHtml(task.title)}" ${executionBusy ? 'disabled' : ''}>▶</button>`}</div></article>`
      }).join('')
      return `<section class="kanban-column kanban-${column.id.toLowerCase()}" data-drop-column="${column.id}" aria-label="${column.id === 'TODO' ? 'To Do, solte aqui para mover e priorizar cards do Backlog' : column.label}"><header><strong>${column.label}</strong><span>${columnTasks.length}</span></header><div class="kanban-cards">${cards || '<div class="kanban-empty">Sem atividades</div>'}</div></section>`
    }).join('')
    const agentOptions = state.agents.map((agent) => `<option value="${escapeHtml(agent.id)}">${escapeHtml(agent.name)}</option>`).join('')
    const detail = state.agents.find((agent) => agent.id === selectedAgent)
    const activeAgent = state.agents.filter((agent) => ['ANALYZING', 'PLANNING', 'IMPLEMENTING', 'WORKING', 'COLLABORATING', 'REVIEWING', 'VALIDATING', 'TESTING', 'WAITING_CORRECTION'].includes(agent.status)).sort((left, right) => Date.parse(right.updatedAt || 0) - Date.parse(left.updatedAt || 0))[0]
    const owner = activeAgent ? `<div class="current-owner"><span class="eyebrow">RESPONSÁVEL PELA ETAPA ATUAL</span><strong>${escapeHtml(activeAgent.name)} · ${escapeHtml(stateLabels[activeAgent.status] || activeAgent.status)}</strong><span>${escapeHtml(activeAgent.activity)}</span></div>` : ''
    const queueLabel = executionBusy ? (queueCount ? `Fila em execução · ${queueCount}` : 'Outra execução em andamento') : `Executar todas (${pendingTasks})`
    const flowPanel = `<section class="panel-block flow-panel"><div class="panel-title"><div><span class="eyebrow">FLUXO ATUAL</span><h3>Quadro de trabalho</h3>${owner}</div><div class="flow-actions"><button class="button primary" type="button" data-action="run-all" ${executionBusy || !pendingTasks ? 'disabled' : ''}>▶ ${queueLabel}</button><button class="button subtle" type="button" data-action="toggle-activity">＋ Informar atividade</button></div></div>${activityFormOpen ? `<form class="activity-form" data-activity-form><label for="activity-title">Título</label><input id="activity-title" name="title" maxlength="180" placeholder="Nome da atividade" required><label for="activity-description">Descrição longa</label><textarea id="activity-description" name="description" maxlength="5000" rows="5" placeholder="Descreva o contexto, o resultado esperado e os critérios da atividade…"></textarea><label for="activity-creator">Fabricante / criador</label><select id="activity-creator" name="creatorCli">${cliOptions.map((cli) => `<option value="${cli.id}" ${selectedCli === cli.id ? 'selected' : ''}>${escapeHtml(cli.label)}</option>`).join('')}</select><label for="activity-model">Modelo</label><select id="activity-model" name="model">${cliModels(selectedCli).map((model) => `<option value="${escapeHtml(model.id)}" ${selectedModel === model.id ? 'selected' : ''}>${escapeHtml(model.label)}</option>`).join('')}</select><label for="activity-agent">Responsável</label><select id="activity-agent" name="agentId"><option value="">Sem responsável</option>${agentOptions}</select><div class="attachment-controls"><input id="activity-attachments" type="file" multiple accept=".pdf,.doc,.docx,.txt,.md,.png,.jpg,.jpeg,.webp,image/*"><label class="button subtle" for="activity-attachments">＋ Anexar arquivos ou imagens</label>${renderAttachmentList(activityFiles, 'activity')}${activityError ? `<span class="attachment-error" role="alert">${escapeHtml(activityError)}</span>` : '<small>Até 5 arquivos, 10 MB cada. Serão analisados ao salvar; o resumo entrará na descrição.</small>'}</div><div class="activity-form-actions"><button class="button subtle" type="button" data-action="cancel-activity">Cancelar</button><button class="button primary" type="submit">Adicionar ao fluxo</button></div></form>` : ''}<div class="kanban-board">${taskCards}</div><div class="flow-count">${state.taskCounts.total} atividades registradas · a coluna acompanha os eventos de execução dos Agents/Skills. A fila executa uma atividade por vez.</div></section>`
    return `<section class="office-layout" aria-label="Escritório virtual isométrico">
      <form class="prompt-composer" data-prompt-form><label for="project-prompt"><span class="eyebrow">NOVA SOLICITAÇÃO</span><strong>O que o Kea Team deve executar neste projeto?</strong></label><textarea id="project-prompt" name="prompt" maxlength="20000" rows="5" placeholder="Descreva a tarefa para o projeto aberto no VS Code…" required></textarea><div class="attachment-controls"><input id="prompt-attachments" type="file" multiple accept=".pdf,.doc,.docx,.txt,.md,.png,.jpg,.jpeg,.webp,image/*"><label class="button subtle" for="prompt-attachments">＋ Anexar arquivos ou imagens</label>${renderAttachmentList(promptFiles, 'prompt')}${promptError ? `<span class="attachment-error" role="alert">${escapeHtml(promptError)}</span>` : '<small>Até 5 arquivos, 10 MB cada. Serão enviados ao CLI selecionado para análise.</small>'}</div><div class="prompt-submit-row"><span class="prompt-hint">Executa com ${escapeHtml(cliLabel())} no workspace atual.</span><div class="cli-controls"><label for="cli-selector">Fabricante / CLI</label><select id="cli-selector" aria-label="Selecionar fabricante ou CLI" ${executionBusy ? 'disabled' : ''}>${cliOptions.map((cli) => `<option value="${cli.id}" ${selectedCli === cli.id ? 'selected' : ''}>${escapeHtml(cli.label)}</option>`).join('')}</select><label for="model-selector">Modelo</label><select id="model-selector" aria-label="Selecionar modelo" ${executionBusy ? 'disabled' : ''}>${cliModels(selectedCli).map((model) => `<option value="${escapeHtml(model.id)}" ${selectedModel === model.id ? 'selected' : ''}>${escapeHtml(model.label)}</option>`).join('')}</select><button class="button primary" type="submit" ${executionBusy ? 'disabled' : ''}>Enviar para execução</button></div></div></form>
      ${renderCodexResponse()}${flowPanel}<div class="scene-header"><div><span class="eyebrow">PLANTA DE OPERAÇÃO</span><h2>Um time. Seis especialidades.</h2></div><div class="scene-legend"><span><i class="legend-active"></i> Em atividade</span><span><i class="legend-waiting"></i> Aguardando</span></div></div>
      <div class="virtual-room"><div class="room-grid"></div><div class="room-beam beam-left"></div><div class="room-beam beam-right"></div><div class="meeting-room"><span class="meeting-light"></span><span>SALA DE REUNIÃO</span><div class="meeting-table"></div><div class="meeting-seat"></div></div>${people}<div class="room-sign">KEA TEAM · LAB CANASTRA</div><div class="room-plants plant-a">✦</div><div class="room-plants plant-b">✦</div></div>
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

  function renderTokenUsage() {
    const totals = tokenUsage.reduce((sum, item) => ({
      input: sum.input + item.inputTokens,
      cached: sum.cached + item.cachedInputTokens,
      output: sum.output + item.outputTokens,
    }), { input: 0, cached: 0, output: 0 })
    const number = (value) => Math.max(0, Number(value) || 0).toLocaleString('pt-BR')
    const rows = tokenUsage.slice().reverse().map((item) => `<tr><td>${escapeHtml(item.at ? prettyTime(item.at) : '—')}</td><td>${escapeHtml(item.model || 'Padrão do Codex')}</td><td>${number(item.inputTokens)}</td><td>${number(item.cachedInputTokens)}</td><td>${number(item.outputTokens)}</td><td><strong>${number(item.inputTokens + item.outputTokens)}</strong></td></tr>`).join('')
    return `<section class="data-panel token-panel"><div class="panel-title"><div><span class="eyebrow">USO OBSERVADO LOCALMENTE</span><h2>Consumo de tokens</h2></div><button class="button subtle" data-action="clear-token-usage" ${tokenUsage.length ? '' : 'disabled'}>Limpar registros</button></div><div class="token-metrics"><article><span>Entrada</span><strong>${number(totals.input)}</strong><small>inclui tokens do cache</small></article><article><span>Cache de entrada</span><strong>${number(totals.cached)}</strong><small>parte da entrada, não somar de novo</small></article><article><span>Saída</span><strong>${number(totals.output)}</strong><small>tokens gerados</small></article><article><span>Total</span><strong>${number(totals.input + totals.output)}</strong><small>entrada + saída</small></article></div>${rows ? `<div class="token-table-wrap"><table class="token-table"><thead><tr><th>Hora</th><th>Modelo</th><th>Entrada</th><th>Cache</th><th>Saída</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty-state"><div class="empty-orbit">#</div><strong>Nenhum consumo registrado</strong><p>Os totais aparecem após uma execução Codex iniciada pelo Virtual Office.</p></div>'}<p class="token-note">A extensão lê os totais JSON do Codex e guarda somente contagens resumidas no armazenamento local privado. O cache é um subconjunto da entrada. O consumo de outras CLIs não é informado nesta aba.</p></section>`
  }

  function renderHistory() {
    const matching = history.filter((item) => (!historyAgent || item.agents?.includes(historyAgent)) && (!historyStatus || item.status === historyStatus))
    const rows = matching.slice().reverse().map((item) => `<article class="event-row"><span class="event-time">${prettyTime(item.startedAt)}</span><span class="test-status ${escapeHtml((item.status || 'RUNNING').toLowerCase())}">${escapeHtml(item.status || 'RUNNING')}</span><div><strong>${escapeHtml(item.phase)} · ${escapeHtml(item.activity)}</strong><p>${escapeHtml(item.id)} · ${item.eventCount} eventos · ${escapeHtml(item.agents?.join(', ') || 'sem agente identificado')}${item.finishedAt ? ` · finalizado ${prettyTime(item.finishedAt)}` : ''}</p></div></article>`).join('')
    const agents = [...new Set(history.flatMap((item) => item.agents || []))]
    return `<section class="data-panel"><div class="panel-title"><div><span class="eyebrow">ARMAZENAMENTO LOCAL</span><h2>Histórico de execuções</h2></div><span class="quiet-count">${matching.length} execuções · prompts não armazenados</span></div><div class="history-tools"><select data-history-agent aria-label="Filtrar por agente"><option value="">Todos os agentes</option>${agents.map((agent) => `<option value="${escapeHtml(agent)}" ${historyAgent === agent ? 'selected' : ''}>${escapeHtml(agent)}</option>`).join('')}</select><select data-history-status aria-label="Filtrar por status"><option value="">Todos os estados</option>${['RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED'].map((status) => `<option value="${status}" ${historyStatus === status ? 'selected' : ''}>${status}</option>`).join('')}</select><button class="button subtle" data-action="export-history">Exportar</button><button class="button subtle" data-action="clear-history" ${history.length ? '' : 'disabled'}>Limpar histórico</button></div><div class="event-list">${rows || '<div class="empty-state"><div class="empty-orbit">⌂</div><strong>Seu histórico está vazio</strong><p>Eventos reais são resumidos localmente. Eventos simulados ficam de fora.</p></div>'}</div></section>`
  }

  function bind() {
    root.querySelector('[data-action="clear-token-usage"]')?.addEventListener('click', () => vscode.postMessage({ type: 'clear-token-usage' }))
    root.querySelectorAll('[data-remove-attachment]').forEach((button) => button.addEventListener('click', () => {
      const files = button.dataset.removeAttachment === 'activity' ? activityFiles : promptFiles
      files.splice(Number(button.dataset.index), 1)
      if (button.dataset.removeAttachment === 'activity') activityError = ''
      else promptError = ''
      render()
    }))
    root.querySelector('#activity-attachments')?.addEventListener('change', (event) => {
      const files = Array.from(event.target.files || [])
      activityError = validateAttachments(files, activityFiles)
      if (!activityError) activityFiles.push(...files)
      event.target.value = ''
      render()
    })
    root.querySelector('#prompt-attachments')?.addEventListener('change', (event) => {
      const files = Array.from(event.target.files || [])
      promptError = validateAttachments(files, promptFiles)
      if (!promptError) promptFiles.push(...files)
      event.target.value = ''
      render()
    })
    root.querySelector('#project-prompt')?.addEventListener('input', (event) => { promptDraft = event.target.value })
    root.querySelector('#activity-title')?.addEventListener('input', (event) => { activityDraft.title = event.target.value })
    root.querySelector('#activity-description')?.addEventListener('input', (event) => { activityDraft.description = event.target.value })
    root.querySelector('#activity-agent')?.addEventListener('change', (event) => { activityDraft.agentId = event.target.value })
    root.querySelectorAll('[data-remove-event]').forEach((button) => button.addEventListener('click', () => {
      vscode.postMessage({ type: 'remove-event', eventId: button.dataset.removeEvent })
    }))
    root.querySelectorAll('[data-run-activity]').forEach((button) => button.addEventListener('click', () => {
      vscode.postMessage({ type: 'run-activity', taskId: button.dataset.runActivity })
    }))
    root.querySelectorAll('[data-backlog-card]').forEach((card) => {
      card.addEventListener('dragstart', (event) => {
        const task = state.tasks.find((item) => item.id === card.dataset.backlogCard)
        if (!task || taskColumn(task) !== 'BACKLOG' || task.status !== 'QUEUED' || task.agentId || task.priority) {
          event.preventDefault()
          return
        }
        draggingTaskId = task.id
        event.dataTransfer?.setData('text/plain', task.id)
        if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
        requestAnimationFrame(() => card.classList.add('dragging'))
      })
      card.addEventListener('dragend', () => {
        card.classList.remove('dragging')
        draggingTaskId = null
        root.querySelectorAll('.drag-over').forEach((column) => column.classList.remove('drag-over'))
      })
    })
    root.querySelectorAll('[data-drop-column="TODO"]').forEach((column) => {
      column.addEventListener('dragover', (event) => {
        const task = state.tasks.find((item) => item.id === draggingTaskId)
        if (!task || taskColumn(task) !== 'BACKLOG' || task.status !== 'QUEUED' || task.agentId || task.priority) return
        event.preventDefault()
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
        column.classList.add('drag-over')
      })
      column.addEventListener('dragleave', (event) => {
        if (!column.contains(event.relatedTarget)) column.classList.remove('drag-over')
      })
      column.addEventListener('drop', (event) => {
        event.preventDefault()
        column.classList.remove('drag-over')
        const taskId = event.dataTransfer?.getData('text/plain') || draggingTaskId
        const task = state.tasks.find((item) => item.id === taskId)
        if (task && taskColumn(task) === 'BACKLOG' && task.status === 'QUEUED' && !task.agentId && !task.priority) {
          vscode.postMessage({ type: 'prioritize-backlog-activity', taskId: task.id })
        }
        draggingTaskId = null
      })
    })
    root.querySelectorAll('[data-edit-backlog]').forEach((button) => button.addEventListener('click', () => {
      const task = state.tasks.find((item) => item.id === button.dataset.editBacklog)
      if (!task || taskColumn(task) !== 'BACKLOG') return
      editingTaskId = task.id
      editingTaskDraft = { title: task.title || '', description: task.description || '' }
      render()
      root.querySelector(`#edit-title-${CSS.escape(task.id)}`)?.focus()
    }))
    root.querySelectorAll('[data-prioritize-backlog]').forEach((button) => button.addEventListener('click', () => {
      vscode.postMessage({ type: 'prioritize-backlog-activity', taskId: button.dataset.prioritizeBacklog })
    }))
    root.querySelectorAll('[data-remove-activity]').forEach((button) => button.addEventListener('click', () => {
      vscode.postMessage({ type: 'remove-board-activity', taskId: button.dataset.removeActivity })
    }))
    root.querySelectorAll('[data-cancel-task-edit]').forEach((button) => button.addEventListener('click', () => {
      editingTaskId = null
      editingTaskDraft = { title: '', description: '' }
      render()
    }))
    const editTaskForm = root.querySelector('[data-edit-task-form]')
    editTaskForm?.querySelector('[name="title"]')?.addEventListener('input', (event) => { editingTaskDraft.title = event.target.value })
    editTaskForm?.querySelector('[name="description"]')?.addEventListener('input', (event) => { editingTaskDraft.description = event.target.value })
    editTaskForm?.addEventListener('submit', (event) => {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      const title = String(data.get('title') || '').trim()
      if (!title) { event.currentTarget.querySelector('[name="title"]')?.focus(); return }
      vscode.postMessage({ type: 'edit-backlog-activity', taskId: editingTaskId, title, description: String(data.get('description') || '').trim() })
      editingTaskId = null
      editingTaskDraft = { title: '', description: '' }
      render()
    })
    root.querySelector('[data-activity-form]')?.addEventListener('submit', async (event) => {
      event.preventDefault()
      const form = event.currentTarget
      const data = new FormData(form)
      const title = String(data.get('title') || '').trim()
      if (!title || activityError) return
      const submit = form.querySelector('[type="submit"]')
      if (submit) { submit.disabled = true; submit.textContent = 'Salvando atividade…' }
      try {
        const attachments = await serializeAttachments(activityFiles)
        vscode.postMessage({ type: 'create-activity', title, description: String(data.get('description') || '').trim(), agentId: String(data.get('agentId') || ''), creatorCli: String(data.get('creatorCli') || selectedCli), model: String(data.get('model') || ''), attachments })
        activityFiles = []
        activityDraft = { title: '', description: '', agentId: '' }
        activityError = ''
        activityFormOpen = false
        render()
      } catch (error) {
        activityError = error.message || 'Não foi possível ler os anexos.'
        render()
      }
    })
    root.querySelector('[data-prompt-form]')?.addEventListener('submit', async (event) => {
      event.preventDefault()
      const input = root.querySelector('#project-prompt')
      const prompt = input?.value.trim()
      if (!prompt || promptError) { input?.focus(); return }
      const form = event.currentTarget
      const submit = form.querySelector('[type="submit"]')
      if (submit) { submit.disabled = true; submit.textContent = 'Enviando…' }
      try {
        const attachments = await serializeAttachments(promptFiles)
        vscode.postMessage({ type: 'execute-prompt', prompt, attachments })
        promptFiles = []
        promptError = ''
        promptDraft = ''
        input.value = ''
        render()
      } catch (error) {
        promptError = error.message || 'Não foi possível ler os anexos.'
        render()
      }
    })
    root.querySelector('#cli-selector')?.addEventListener('change', (event) => {
      selectedCli = event.target.value
      selectedModel = ''
      vscode.postMessage({ type: 'select-cli', cliId: selectedCli })
      render()
    })
    root.querySelector('#model-selector')?.addEventListener('change', (event) => {
      selectedModel = event.target.value
      vscode.postMessage({ type: 'select-model', model: selectedModel })
    })
    root.querySelector('#activity-creator')?.addEventListener('change', (event) => {
      const modelSelect = root.querySelector('#activity-model')
      const availableModels = cliModels(event.target.value)
      modelSelect.innerHTML = availableModels.map((model) => `<option value="${escapeHtml(model.id)}">${escapeHtml(model.label)}</option>`).join('')
      modelSelect.value = availableModels[0]?.id || ''
    })
    root.querySelectorAll('[data-tab]').forEach((button) => button.addEventListener('click', () => { activeTab = button.dataset.tab; render() }))
    root.querySelectorAll('[data-agent]').forEach((button) => button.addEventListener('click', () => { selectedAgent = button.dataset.agent; render() }))
    root.querySelector('[data-history-agent]')?.addEventListener('change', (event) => { historyAgent = event.target.value; render() })
    root.querySelector('[data-history-status]')?.addEventListener('change', (event) => { historyStatus = event.target.value; render() })
    root.querySelectorAll('[data-action]').forEach((button) => button.addEventListener('click', () => {
      const actions = { compact: () => { compact = !compact; render() }, execute: () => { activeTab = 'office'; render(); root.querySelector('#project-prompt')?.focus() }, maximize: () => vscode.postMessage({ type: 'maximize' }), 'run-all': () => vscode.postMessage({ type: 'run-all-activities' }), stop: () => vscode.postMessage({ type: 'stop' }), 'export-history': () => vscode.postMessage({ type: 'export-history' }), 'clear-history': () => vscode.postMessage({ type: 'clear-history' }), 'clear-activity-events': () => vscode.postMessage({ type: 'clear-activity-events' }), 'toggle-activity': () => { activityFormOpen = !activityFormOpen; activityError = ''; if (activityFormOpen) activityDraft = { title: '', description: '', agentId: '' }; else { activityFiles = []; activityDraft = { title: '', description: '', agentId: '' } } render() }, 'cancel-activity': () => { activityFormOpen = false; activityFiles = []; activityDraft = { title: '', description: '', agentId: '' }; activityError = ''; render() } }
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
      tokenUsage = Array.isArray(event.data.tokenUsage) ? event.data.tokenUsage : []
      if (Array.isArray(event.data.cliOptions) && event.data.cliOptions.length) cliOptions = event.data.cliOptions
      selectedCli = cliOptions.some((cli) => cli.id === event.data.selectedCli) ? event.data.selectedCli : 'codex'
      selectedModel = cliModels(selectedCli).some((model) => model.id === event.data.selectedModel) ? event.data.selectedModel : ''
      fullscreen = event.data.fullscreen === true
      executionBusy = event.data.executionBusy === true
      queueCount = Number(event.data.queueCount) || 0
      render()
    }
  })
  vscode.postMessage({ type: 'ready' })
})()
