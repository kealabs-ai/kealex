import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { Send, Sparkles, RotateCcw, Copy, Check, Bot, Lightbulb, ChevronRight, AlertCircle, Download, Edit3, Paperclip, X } from 'lucide-react'
import { sendMessage, CHAT_MESSAGE_MAX_CHARS, type ChatMessage } from '../api/ai'
import { AiWaitingIndicator } from '../components/AiWaitingIndicator'
import { MarkdownRenderer } from '../components/MarkdownRenderer'
import { aiChatErrorMessage } from '../utils/aiChatErrorMessage'
import { useAuth } from '../context/useAuth'
import { useAgentesPublicos, useMeusAgentes } from '../hooks/useAgentes'
import { useAIPolicy } from '../hooks/useAIPolicy'
import { useConfigIaAtiva } from '../hooks/useConfiguracoes'
import { configuracoesApi } from '../api/configuracoes'
import { gerarDocumentoWordDoChat } from '../utils/documentGenerator'
import { analyzeAttachments } from '../utils/aiAttachments'
import { TopBar } from '../components/TopBar'
import type { AgenteIA } from '../types'

const SUGGESTED_PROMPTS = [
  { icon: '⚖️', label: 'Prazos processuais', prompt: 'Quais são os principais prazos processuais no CPC para contestação, recurso de apelação e embargos de declaração?' },
  { icon: '📋', label: 'Petição inicial', prompt: 'Quais são os requisitos obrigatórios de uma petição inicial conforme o art. 319 do CPC?' },
  { icon: '💼', label: 'Contrato de honorários', prompt: 'Como deve ser estruturado um contrato de honorários advocatícios? Quais cláusulas são essenciais?' },
  { icon: '🏛️', label: 'Recurso de apelação', prompt: 'Explique o procedimento e os requisitos para interpor recurso de apelação no processo civil brasileiro.' },
  { icon: '👷', label: 'Rescisão trabalhista', prompt: 'Quais são os direitos do trabalhador em caso de rescisão sem justa causa? Calcule as verbas rescisórias.' },
  { icon: '🏠', label: 'Usucapião', prompt: 'Explique os tipos de usucapião no direito brasileiro, seus requisitos e prazos para cada modalidade.' },
  { icon: '📜', label: 'Habeas corpus', prompt: 'Quando cabe habeas corpus? Explique o procedimento e os casos de cabimento conforme a jurisprudência atual.' },
  { icon: '💰', label: 'Execução fiscal', prompt: 'Como funciona o processo de execução fiscal? Quais são os meios de defesa do executado?' },
]

const QUICK_ACTIONS = [
  'Analise este contrato:',
  'Redija uma petição para:',
  'Qual o prazo para:',
  'Cite jurisprudência sobre:',
  'Explique o art.',
]

function genId() { return Math.random().toString(36).slice(2) }
function providerLabel(provider?: string) {
  return ({ cerebras: 'Cerebras', groq: 'Groq', openai: 'OpenAI (GPT)', google: 'Google (Gemini)', claude: 'Claude', deepseek: 'DeepSeek' } as Record<string, string>)[provider || ''] || 'provedor de IA'
}

export function IAPage() {
  const { user } = useAuth()
  const { data: configPadrao, isLoading: configLoading, error: configError } = useConfigIaAtiva()
  const { data: agentesPublicos = [], isLoading: agentesLoading } = useAgentesPublicos()
  const { data: meusAgentes = [] } = useMeusAgentes()
  const { data: aiPolicy } = useAIPolicy()
  const agentesDisponiveis = useMemo(() => [...agentesPublicos, ...meusAgentes].filter((agent) => {
    const allowed = aiPolicy?.allowed_models ?? []
    return agent.ativo && (!allowed.length || allowed.includes(agent.modelo) || allowed.includes(`${agent.provider}:${agent.modelo}`))
  }), [agentesPublicos, meusAgentes, aiPolicy?.allowed_models])
  const { data: minhasChaves = [], isLoading: minhasChavesLoading } = useQuery({ queryKey: ['minhas-chaves-ia'], queryFn: configuracoesApi.getMyIaKeys })

  const [agenteAtivo, setAgenteAtivo] = useState<AgenteIA | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<boolean>(false)

  const chavePessoalAtiva = minhasChaves.find((item) => item.is_active)
  const config = agenteAtivo || (chavePessoalAtiva ? { provider: chavePessoalAtiva.provider, modelo: chavePessoalAtiva.model, max_tokens: 8192, ativo: true, configured: true, api_key: undefined } : configPadrao)
  const apiKey = config?.api_key
  const hasConfig = !!(agenteAtivo
    ? agenteAtivo.ativo && Boolean((agenteAtivo as AgenteIA & { configured?: boolean }).configured || apiKey)
    : chavePessoalAtiva || (config && ((('configured' in config) && config.configured) || apiKey) && config.ativo))

  // Rola somente o contêiner das mensagens. scrollIntoView rolava também os ancestrais com overflow hidden e cortava o topo da tela.
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: streaming ? 'auto' : 'smooth' })
  }, [messages, streaming])

  const autoResize = () => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 160) + 'px'
  }

  // Sugestoes e acoes rapidas preenchem a caixa de texto (sem enviar) para o usuario revisar.
  const selectPrompt = (text: string) => {
    setInput(text)
    requestAnimationFrame(() => {
      autoResize()
      const el = textareaRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(text.length, text.length)
    })
  }

  const handleSend = useCallback(async (text?: string) => {
    const requestFiles = selectedFiles
    const content = (text ?? input).trim() || (requestFiles.length ? 'Analise os arquivos anexados e apresente os principais pontos, fatos e pendências de revisão.' : '')
    if (!content || streaming || !hasConfig) return

    // Texto longo: recusa antes de enviar e mantem o rascunho para o usuario editar ou anexar o documento.
    if (!requestFiles.length && content.length > CHAT_MESSAGE_MAX_CHARS) {
      setError(`O texto tem ${content.length.toLocaleString('pt-BR')} caracteres; o limite do chat é ${CHAT_MESSAGE_MAX_CHARS.toLocaleString('pt-BR')}. Anexe o documento ou divida o texto em partes.`)
      return
    }

    setError(null)
    setInput('')
    if (textareaRef.current) textareaRef.current.style.height = 'auto'

    const visibleContent = requestFiles.length ? `${content}\n\nArquivos: ${requestFiles.map((file) => file.name).join(', ')}` : content
    const userMsg: ChatMessage = { id: genId(), role: 'user', content: visibleContent, timestamp: new Date() }
    const assistantId = genId()
    const assistantMsg: ChatMessage = { id: assistantId, role: 'assistant', content: '', timestamp: new Date() }

    setMessages((prev) => [...prev, userMsg, assistantMsg])
    setStreaming(true)
    abortRef.current = false

    try {
      if (requestFiles.length) {
        const answer = await analyzeAttachments(requestFiles, content, agenteAtivo?.id)
        if (!abortRef.current) setMessages((prev) => prev.map((message) => message.id === assistantId ? { ...message, content: answer } : message))
      } else {
        await sendMessage([...messages, userMsg], (chunk) => {
          if (abortRef.current) return
          setMessages((prev) => prev.map((m) => m.id === assistantId ? { ...m, content: m.content + chunk } : m))
        }, agenteAtivo?.id)
      }
      setSelectedFiles([])
    } catch (err: unknown) {
      setError(aiChatErrorMessage(err, providerLabel(config?.provider)))
      setMessages((prev) => prev.filter((m) => m.id !== assistantId))
    } finally {
      setStreaming(false)
    }
  }, [input, messages, streaming, hasConfig, config, apiKey, agenteAtivo, chavePessoalAtiva, selectedFiles])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() }
  }

  const copyMessage = (id: string, content: string) => {
    navigator.clipboard.writeText(content)
    setCopied(id)
    setTimeout(() => setCopied(null), 2000)
  }

  const [generatingDocx, setGeneratingDocx] = useState(false)

  const handleGerarDocx = async () => {
    try {
      setGeneratingDocx(true)
      const titulo = `Documento_${new Date().toISOString().split('T')[0]}`
      await gerarDocumentoWordDoChat(titulo, messages, user?.nome)
    } catch {
      console.error('Erro ao gerar documento')
    } finally {
      setGeneratingDocx(false)
    }
  }

  const clearChat = () => { setMessages([]); setError(null); setSelectedFiles([]) }

  const initials = user?.nome?.split(' ').map((n) => n[0]).slice(0, 2).join('') ?? '?'

  return (
    <div className="kea-process-page kea-ai-page">
      <TopBar title="" hideModuleBar />
      <div className="kea-process-content">
        <header className="kea-ai-page-heading">
          <h1>Kealex AI Hub</h1>
          <div className="kea-ai-heading-actions">
              {messages.length > 0 && <button type="button" className="kea-ai-new-chat" onClick={clearChat}><RotateCcw size={14} /> Nova conversa</button>}
              {agentesDisponiveis.length > 0 && (
                <label className="kea-ai-agent-select">
                  <Bot size={15} />
                  <select value={agenteAtivo?.id ?? ''} onChange={(event) => setAgenteAtivo(agentesDisponiveis.find((agente) => agente.id === event.target.value) ?? null)} aria-label="Selecionar agente de IA">
                    <option value="">Agente padrão</option>
                    {agentesDisponiveis.map((agente) => <option key={agente.id} value={agente.id}>{agente.nome} · {agente.modelo}</option>)}
                  </select>
                </label>
              )}
              <span className="kea-ai-model-chip">{config?.modelo || 'Llama 3.3'}</span>
          </div>
        </header>

      {/* Split-screen workspace */}
      <div className="kea-ai-workspace flex-1 flex gap-0 overflow-hidden">
        {/* Left: Chat */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto px-4 py-6 space-y-6">
            {messages.length === 0 ? (
              <motion.div
                className="max-w-2xl mx-auto"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
              >
                {/* welcome */}
                <div className="text-center mb-8">
                  <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-[#102B46] to-[#087E96] flex items-center justify-center mx-auto mb-4 shadow-xl shadow-[#087E96]/25 dark:shadow-[#087E96]/20">
                    <Sparkles size={28} className="text-white" />
                  </div>
                  <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Olá, {user?.nome?.split(' ')[0]}!</h2>
                  <p className="text-slate-500 dark:text-slate-400 text-sm max-w-md mx-auto">
                    Sou o <strong className="text-[#087E96] dark:text-[#4fc3d6]">Kealex AI</strong>, seu assistente jurídico inteligente. Posso ajudar com análise de casos, prazos, legislação e muito mais.
                  </p>
                </div>

                {!hasConfig && !configLoading && !agentesLoading && !minhasChavesLoading && (
                  <motion.div
                    className="flex items-start gap-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/20 rounded-2xl p-4 mb-6"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                  >
                    <AlertCircle size={18} className="text-amber-600 dark:text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Configure um Agente de IA</p>
                      <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                        {configError
                          ? 'Nenhuma configuração de IA ativa encontrada. Entre em contato com o administrador.'
                          : 'Aguarde a configuração do agente pelo administrador.'}
                      </p>
                    </div>
                  </motion.div>
                )}

                {hasConfig && (
                  <motion.div
                    className="flex items-start gap-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/20 rounded-2xl p-4 mb-6"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                  >
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse mt-1.5" />
                    <div>
                      <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                        {agenteAtivo ? `Usando: ${agenteAtivo.nome}` : `Conectado ao ${providerLabel(config?.provider)}`}
                      </p>
                      <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-0.5">
                        Modelo: {config?.modelo} • Max Tokens: {config?.max_tokens}
                      </p>
                    </div>
                  </motion.div>
                )}

                {/* quick actions */}
                <div className="mb-6">
                  <div className="flex items-center gap-2 mb-3">
                    <Lightbulb size={14} className="text-[#087E96]" />
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Ações rápidas</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_ACTIONS.map((a) => (
                      <button
                        key={a}
                        onClick={() => selectPrompt(a + ' ')}
                        className="flex items-center gap-1 px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-600 dark:text-slate-400 hover:border-[#087E96]/50 dark:hover:border-[#087E96]/50 hover:text-[#087E96] dark:hover:text-[#4fc3d6] hover:bg-[#087E96]/5 dark:hover:bg-[#087E96]/10 transition-all"
                      >
                        {a} <ChevronRight size={11} />
                      </button>
                    ))}
                  </div>
                </div>

                {/* suggested prompts */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Sparkles size={14} className="text-[#087E96]" />
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Sugestões</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {SUGGESTED_PROMPTS.map((s) => (
                      <motion.button
                        key={s.label}
                        whileHover={{ scale: 1.01 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => selectPrompt(s.prompt)}
                        disabled={!hasConfig}
                        className={`flex items-start gap-3 p-3.5 border rounded-2xl text-left transition-all group ${
                          hasConfig
                            ? 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-[#087E96]/50 dark:hover:border-[#087E96]/50 hover:shadow-sm hover:shadow-[#087E96]/10 dark:hover:shadow-[#087E96]/10'
                            : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 opacity-50 cursor-not-allowed'
                        }`}
                      >
                        <span className="text-xl shrink-0">{s.icon}</span>
                        <div>
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 group-hover:text-[#087E96] dark:group-hover:text-[#4fc3d6]">{s.label}</p>
                          <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 line-clamp-2">{s.prompt}</p>
                        </div>
                      </motion.button>
                    ))}
                  </div>
                </div>
              </motion.div>
            ) : (
              <div className="max-w-3xl mx-auto space-y-6">
                <AnimatePresence initial={false}>
                  {messages.map((msg) => (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                      className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
                    >
                      {/* avatar */}
                      {msg.role === 'assistant' ? (
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#102B46] to-[#087E96] flex items-center justify-center shrink-0 shadow-md shadow-[#087E96]/20 mt-1">
                          <Bot size={15} className="text-white" />
                        </div>
                      ) : (
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-slate-700 to-slate-900 dark:from-slate-600 dark:to-slate-800 flex items-center justify-center shrink-0 text-xs font-bold text-white mt-1">
                          {initials}
                        </div>
                      )}

                      {/* bubble */}
                      <div className={`group relative max-w-[80%] ${msg.role === 'user' ? 'items-end' : 'items-start'} flex flex-col gap-1`}>
                        <div className={`rounded-2xl px-4 py-3 ${
                          msg.role === 'user'
                            ? 'chat-bubble-user rounded-tr-sm'
                            : 'chat-bubble-assistant rounded-tl-sm'
                        }`}>
                          {msg.role === 'user' ? (
                            <p className="text-sm leading-relaxed">{msg.content}</p>
                          ) : msg.content === '' ? (
                            <AiWaitingIndicator />
                          ) : (
                            <MarkdownRenderer content={msg.content} />
                          )}
                        </div>

                        {/* actions */}
                        <div className={`flex items-center gap-2 px-1 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                          <span className="text-[10px] text-slate-400">
                            {msg.timestamp.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          {msg.role === 'assistant' && msg.content && (
                            <button
                              onClick={() => copyMessage(msg.id, msg.content)}
                              className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-all"
                            >
                              {copied === msg.id ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                            </button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}

            {/* error */}
            {error && (
              <motion.div
                className="max-w-3xl mx-auto"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className="flex items-start gap-3 bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-500/20 rounded-2xl p-4">
                  <AlertCircle size={16} className="text-red-500 shrink-0 mt-0.5" />
                  <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
                </div>
              </motion.div>
            )}

          </div>

          {/* input area */}
          <div className="chat-input-bar shrink-0 border-t p-4 backdrop-blur">
            <div className="max-w-3xl mx-auto">
              <input ref={fileInputRef} type="file" className="hidden" multiple accept=".pdf,.doc,.docx,.txt,.md,.jpg,.jpeg,.png,image/jpeg,image/png" onChange={(event) => { if (event.target.files) setSelectedFiles((current) => [...current, ...Array.from(event.target.files ?? [])]); event.target.value = '' }} />
              {selectedFiles.length > 0 && <div className="mb-2 flex flex-wrap gap-2" aria-label="Arquivos selecionados para análise">{selectedFiles.map((file, index) => <span key={`${file.name}-${file.size}-${index}`} className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"><Paperclip size={13} className="shrink-0 text-[#087E96]"/><span className="max-w-48 truncate">{file.name}</span><button type="button" onClick={() => setSelectedFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="rounded p-0.5 text-slate-400 hover:text-red-600" aria-label={`Remover ${file.name}`}><X size={13}/></button></span>)}</div>}
              <div className="chat-input-box relative flex items-end gap-3 rounded-2xl px-4 py-3 transition-all">
                <button type="button" onClick={() => fileInputRef.current?.click()} disabled={streaming || !hasConfig} className="shrink-0 rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-[#087E96] disabled:opacity-50 dark:hover:bg-slate-800" aria-label="Anexar arquivos ou imagens"><Paperclip size={17}/></button>
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => { setInput(e.target.value); autoResize() }}
                  onKeyDown={handleKeyDown}
                  placeholder="Faça uma pergunta jurídica... (Enter para enviar, Shift+Enter para nova linha)"
                  rows={1}
                  className="flex-1 bg-transparent text-sm text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 resize-none outline-none leading-relaxed"
                  style={{ maxHeight: 160 }}
                />
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={() => handleSend()}
                  disabled={(!input.trim() && selectedFiles.length === 0) || streaming || !hasConfig}
                  className="chat-send-btn shrink-0 w-9 h-9 flex items-center justify-center text-white rounded-xl disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
                >
                  {streaming ? (
                    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                    </svg>
                  ) : (
                    <Send size={15} />
                  )}
                </motion.button>
              </div>
              {input.length >= 24000 && (
                <p className={`mt-1 text-right text-[11px] ${input.length > CHAT_MESSAGE_MAX_CHARS ? 'text-red-600 dark:text-red-400' : 'text-slate-400 dark:text-slate-500'}`}>
                  {input.length.toLocaleString('pt-BR')} / {CHAT_MESSAGE_MAX_CHARS.toLocaleString('pt-BR')} caracteres
                </p>
              )}
              <p className="text-center text-[10px] text-slate-400 dark:text-slate-500 mt-2">
                Kealex AI pode cometer erros. Consulte sempre um advogado para casos específicos.
              </p>
            </div>
          </div>
        </div>

        {/* Right: Document Editor */}
        <div className="chat-doc-panel hidden lg:flex lg:w-[500px] flex-col border-l">
          {/* justify-center com conteúdo maior que a área empurra o topo para fora da rolagem; só centraliza no estado vazio */}
          <div className={`flex-1 min-h-0 overflow-y-auto p-6 flex flex-col items-center ${messages.length === 0 ? 'justify-center' : 'justify-start'}`}>
            {messages.length === 0 ? (
              <div className="text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#087E96]/10 flex items-center justify-center mx-auto mb-3">
                  <Edit3 size={20} className="text-slate-400" />
                </div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Editor de Documentos</p>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Inicie uma conversa para gerar conteúdo</p>
              </div>
            ) : (
              <div className="w-full max-w-sm">
                <div className="chat-doc-card rounded-2xl p-8 min-h-[600px] border">
                  <div className="prose prose-sm dark:prose-invert max-w-none">
                    {messages
                      .filter((m) => m.role === 'assistant')
                      .map((m) => (
                        <div key={m.id} className="text-xs leading-relaxed whitespace-pre-wrap break-words font-sans">
                          {m.content.slice(0, 2000)}
                          {m.content.length > 2000 && '...'}
                        </div>
                      ))}
                  </div>
                </div>

                <div className="flex gap-2 mt-4">
                  <button className="chat-doc-btn-secondary flex-1 flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-xl transition-all">
                    <Copy size={12} /> Copiar
                  </button>
                  <button
                    onClick={handleGerarDocx}
                    disabled={generatingDocx || messages.filter((m) => m.role === 'assistant').length === 0}
                    className="chat-doc-btn-primary flex-1 flex items-center justify-center gap-2 px-3 py-2 text-white text-xs font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {generatingDocx ? (
                      <>
                        <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                        </svg>
                        Gerando...
                      </>
                    ) : (
                      <><Download size={12} /> .docx</>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
    </div>
  )
}
