import { useMemo, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Save, CheckCircle, ExternalLink, Eye, EyeOff, RefreshCw, KeyRound, Cpu, ShieldCheck, Sparkles, Loader2 } from 'lucide-react'
import { Input, Textarea } from '../components/UI'
import { DataCard } from '../components/Cards'
import { configuracoesApi, type IaProvider } from '../api/configuracoes'
import { useToast } from '../components/Toast'
import { safeApiErrorMessage } from '../utils/safeApiErrorMessage'

// Tokens do design system Kealex (src/index.css): primária navy, secundária teal, verde de destaque e estados.
// Superfícies, textos e bordas usam variáveis CSS, que já têm versão escura.
const KEA = {
  navy: '#102B46',
  navyHover: '#0B2036',
  teal: '#087E96',
  tealDark: '#06677C',
  green: '#20B987',
  silver: '#A7B3C5',
  success: '#16835F',
  warning: '#B85A08',
  danger: '#DC3545',
}

const PROVIDERS: { id: IaProvider; label: string; url: string; docs: string; keyPrefix: string; models: string[] }[] = [
  { id: 'cerebras', label: 'Cerebras', url: 'https://cloud.cerebras.ai', docs: 'https://inference-docs.cerebras.ai/quickstart', keyPrefix: 'csk-', models: ['llama-3.3-70b', 'llama-3.1-70b', 'llama-3.1-8b'] },
  { id: 'groq', label: 'Groq', url: 'https://console.groq.com', docs: 'https://console.groq.com/docs/quickstart', keyPrefix: 'gsk-', models: ['openai/gpt-oss-120b', 'llama-3.3-70b-versatile', 'llama-3.1-8b-instant'] },
  { id: 'openai', label: 'OpenAI (GPT)', url: 'https://platform.openai.com/api-keys', docs: 'https://platform.openai.com/docs/models', keyPrefix: 'sk-', models: ['gpt-5.5', 'gpt-5.4', 'gpt-5.4-mini', 'gpt-5.4-nano'] },
  { id: 'google', label: 'Google (Gemini)', url: 'https://aistudio.google.com/app/apikey', docs: 'https://ai.google.dev/gemini-api/docs/models', keyPrefix: 'AIza', models: ['gemini-3.8-flash', 'gemini-3.5-flash-lite'] },
  { id: 'claude', label: 'Claude', url: 'https://console.anthropic.com/settings/keys', docs: 'https://docs.anthropic.com/en/docs/about-claude/models', keyPrefix: 'sk-ant-', models: ['claude-opus-5', 'claude-sonnet-5', 'claude-opus-4-8', 'claude-opus-4-7', 'claude-sonnet-4-6', 'claude-haiku-4-5-20251001'] },
  { id: 'deepseek', label: 'DeepSeek', url: 'https://platform.deepseek.com/api_keys', docs: 'https://api-docs.deepseek.com/', keyPrefix: 'sk-', models: ['deepseek-chat', 'deepseek-reasoner'] },
]

type Fields = { api_key: string; endpoint_url: string; modelo: string; max_tokens: string; system_prompt: string; ativo: boolean }
type ProviderModel = { id?: unknown; name?: unknown; baseModelId?: unknown; supportedGenerationMethods?: unknown }
type ProviderModelsResponse = { models?: ProviderModel[]; data?: ProviderModel[] }
const defaults: Record<IaProvider, Fields> = {
  cerebras: { api_key: '', endpoint_url: '', modelo: 'llama-3.3-70b', max_tokens: '8192', system_prompt: '', ativo: true },
  groq: { api_key: '', endpoint_url: '', modelo: 'openai/gpt-oss-120b', max_tokens: '8192', system_prompt: '', ativo: true },
  openai: { api_key: '', endpoint_url: 'https://api.openai.com/v1', modelo: 'gpt-5.5', max_tokens: '8192', system_prompt: '', ativo: true },
  google: { api_key: '', endpoint_url: '', modelo: 'gemini-3.8-flash', max_tokens: '8192', system_prompt: '', ativo: true },
  claude: { api_key: '', endpoint_url: '', modelo: 'claude-sonnet-5', max_tokens: '8192', system_prompt: '', ativo: true },
  deepseek: { api_key: '', endpoint_url: '', modelo: 'deepseek-chat', max_tokens: '8192', system_prompt: '', ativo: true },
}

const surfaceCard = 'rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5'
const sectionTitle = 'text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]'
const helperText = 'mt-1.5 text-xs text-[var(--text-secondary)]'
const selectClass = 'w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none transition-all focus:border-[#087E96] focus:ring-2 focus:ring-[#087E96]/15'

function ActionButton({ variant, onClick, disabled, loading, icon, children }: { variant: 'primary' | 'secondary'; onClick: () => void; disabled?: boolean; loading?: boolean; icon?: ReactNode; children: ReactNode }) {
  const base = 'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50'
  const styles = variant === 'primary'
    ? 'text-white shadow-sm hover:brightness-110'
    : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[#087E96] hover:text-[#087E96]'
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className={`${base} ${styles}`}
      style={variant === 'primary' ? { backgroundColor: KEA.navy } : undefined}
    >
      {loading ? <Loader2 size={15} className="animate-spin" /> : icon}
      {children}
    </motion.button>
  )
}

export function IATab() {
  const queryClient = useQueryClient()
  const { success, error: toastError, warning } = useToast()
  const { data, isLoading, isError } = useQuery({ queryKey: ['configuracoes', 'ia', 'provedores'], queryFn: configuracoesApi.getIaProviders })
  const { data: availableModels } = useQuery({ queryKey: ['configuracoes', 'ia', 'modelos'], queryFn: configuracoesApi.getModelosDisponiveis })
  const [selectedProvider, setSelectedProvider] = useState<IaProvider | null>(null)
  const provider = selectedProvider ?? data?.active_provider ?? 'cerebras'
  const [fieldsByProvider, setFieldsByProvider] = useState<Partial<Record<IaProvider, Partial<Fields>>>>({})
  const [showKey, setShowKey] = useState(false)
  const [dynamicModels, setDynamicModels] = useState<Partial<Record<IaProvider, string[]>>>({})
  const [loadingModels, setLoadingModels] = useState(false)
  const [saved, setSaved] = useState(false)
  const current = PROVIDERS.find((item) => item.id === provider)!
  const savedConfig = data?.providers[provider]
  const fields: Fields = {
    api_key: savedConfig?.api_key || '',
    endpoint_url: savedConfig?.endpoint_url || defaults[provider].endpoint_url,
    modelo: savedConfig?.modelo || defaults[provider].modelo,
    max_tokens: String(savedConfig?.max_tokens || 8192),
    system_prompt: savedConfig?.system_prompt || '',
    ativo: savedConfig?.ativo ?? true,
    ...fieldsByProvider[provider],
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const values = fields
      const key = values.api_key.trim()
      // Google: sem checagem de prefixo local; o servidor valida a chave com o Gemini antes de gravar.
      const validKey = !key || provider === 'google' || (provider === 'cerebras' ? key.startsWith('csk-') : provider === 'groq' ? key.startsWith('gsk-') || key.startsWith('gsk_') : provider === 'openai' || provider === 'deepseek' ? key.startsWith('sk-') : key.startsWith('sk-ant-'))
      if (!validKey) throw new Error(`A chave informada não corresponde ao formato esperado para ${current.label}.`)
      return configuracoesApi.saveIaProvider(provider, { ...values, api_key: key, max_tokens: Number.parseInt(values.max_tokens, 10) || 8192 })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['configuracoes', 'ia'] })
      setSaved(true)
      // Salvar grava a configuracao do provedor no banco; o chat so usa o provedor ativo.
      success(isActive ? `${current.label}: configuração salva e aplicada ao chat.` : `${current.label}: configuração salva no banco. Ative o provedor para usá-la no chat.`)
      setTimeout(() => setSaved(false), 3000)
    },
    onError: (error: unknown) => {
      const localValidation = error instanceof Error && error.message.startsWith('A chave informada não corresponde')
      // Mostra o motivo que o servidor devolveu (texto proprio do servico, sem corpo do provedor).
      const backendDetail = (error as { response?: { data?: { detail?: unknown } } }).response?.data?.detail
      if (localValidation) toastError((error as Error).message)
      else if (typeof backendDetail === 'string' && backendDetail) toastError(backendDetail)
      else toastError(safeApiErrorMessage(error, 'Não foi possível salvar a configuração de IA.'))
    },
  })
  const activateMutation = useMutation({
    mutationFn: () => configuracoesApi.activateIaProvider(provider),
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['configuracoes', 'ia'] }); success(`${current.label} ativado como provedor de IA.`) },
    onError: (error: unknown) => toastError(safeApiErrorMessage(error, 'Não foi possível ativar este provedor. Confira a chave e tente novamente.')),
  })

  const models = useMemo(() => dynamicModels[provider]?.length ? dynamicModels[provider]! : availableModels?.[provider]?.length ? availableModels[provider] : current.models, [availableModels, dynamicModels, provider, current])
  // O modelo atual (salvo ou escolhido) sempre aparece no select, mesmo fora da lista de referencia carregada.
  const modelOptions = useMemo(() => (fields.modelo && !models.includes(fields.modelo) ? [fields.modelo, ...models] : models), [fields.modelo, models])
  const setField = (key: keyof Fields, value: string | boolean) => setFieldsByProvider((prev) => ({ ...prev, [provider]: { ...prev[provider], [key]: value } }))

  const refreshModels = async () => {
    if (provider === 'deepseek') {
      setDynamicModels((prev) => ({ ...prev, deepseek: availableModels?.deepseek?.length ? availableModels.deepseek : current.models }))
      success('Lista de modelos DeepSeek atualizada usando os modelos de referência.')
      return
    }
    if (provider !== 'google' && !fields.api_key.trim()) { warning('Informe a chave API para consultar os modelos disponíveis.'); return }
    setLoadingModels(true)
    try {
      let response: Response
      let result: ProviderModelsResponse
      if (provider === 'google') {
        // Usa a chave digitada para teste (sem salvar) ou, se vazia, a chave salva no banco.
        const { models } = await configuracoesApi.testGoogleModelos(fields.api_key)
        if (!models.length) throw new Error('google-sem-modelos')
        setDynamicModels((prev) => ({ ...prev, google: models }))
        if (models.length && !models.includes(fields.modelo)) setField('modelo', models[0])
      } else if (provider === 'claude') {
        response = await fetch('https://api.anthropic.com/v1/models?limit=100', { headers: { 'x-api-key': fields.api_key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } })
        result = await response.json() as ProviderModelsResponse
        if (!response.ok) throw new Error('A consulta ao provedor falhou.')
        const models = (result.data || []).map((m) => m.id as string).filter((id) => /claude/i.test(id)).sort()
        setDynamicModels((prev) => ({ ...prev, claude: models }))
        if (models.length && !models.includes(fields.modelo)) setField('modelo', models[0])
      } else {
        const base = provider === 'groq' ? 'https://api.groq.com/openai/v1' : provider === 'cerebras' ? 'https://api.cerebras.ai/v1' : 'https://api.openai.com/v1'
        response = await fetch(`${base}/models`, { headers: { Authorization: `Bearer ${fields.api_key}` } })
        result = await response.json() as ProviderModelsResponse
        if (!response.ok) throw new Error('A consulta ao provedor falhou.')
        let ids = (result.data || []).map((m) => m.id as string).filter(Boolean)
        if (provider === 'openai') ids = ids.filter((id) => /^(gpt-|o[134]-)/i.test(id))
        if (provider === 'groq') ids = ids.filter((id) => !/(whisper|guard|tts|vision)/i.test(id))
        ids.sort()
        setDynamicModels((prev) => ({ ...prev, [provider]: ids }))
        if (ids.length && !ids.includes(fields.modelo)) setField('modelo', ids[0])
      }
      success('Lista de modelos atualizada.')
    } catch (error) {
      // Mensagens do backend para o Gemini sao textos do proprio servico (ex.: chave nao salva), sem corpo do provedor.
      const backendDetail = (error as { response?: { data?: { detail?: unknown } } }).response?.data?.detail
      if (provider === 'google' && typeof backendDetail === 'string' && backendDetail) toastError(backendDetail)
      else if (provider === 'google' && error instanceof Error && error.message === 'google-sem-modelos') toastError('O Google não retornou modelos compatíveis com chat.')
      else toastError(safeApiErrorMessage(error, `Não foi possível carregar os modelos de ${current.label}. Confira a chave e tente novamente.`))
    } finally { setLoadingModels(false) }
  }

  const handleSave = () => {
    if (!fields.api_key.trim() && !data?.providers[provider]?.configured) { warning('Informe a chave API antes de salvar.'); return }
    if (!modelOptions.includes(fields.modelo)) { warning('Selecione um modelo disponível para este provedor.'); return }
    saveMutation.mutate()
  }

  if (isLoading) return <DataCard className="p-6"><div className="flex justify-center py-12 text-sm text-[var(--text-secondary)]">Carregando configurações de IA...</div></DataCard>

  const isActive = data?.active_provider === provider
  const isConfigured = Boolean(data?.providers[provider]?.configured)
  const activeLabel = PROVIDERS.find((item) => item.id === data?.active_provider)?.label

  return (
    <DataCard className="p-0">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 border-b border-[var(--border)] p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm" style={{ backgroundColor: KEA.navy }}><Sparkles size={18} /></div>
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Provedores de IA</h2>
            <p className="mt-0.5 text-sm text-[var(--text-secondary)]">Configure as credenciais de cada provedor e escolha o que a plataforma usa.</p>
          </div>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium" style={{ borderColor: `${KEA.green}55`, backgroundColor: `${KEA.green}1A`, color: KEA.success }}>
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: KEA.green }} />
          {activeLabel ? `Ativo: ${activeLabel}` : 'Nenhum provedor ativo'}
        </span>
      </div>

      <div className="space-y-6 p-6">
        {isError && <div className="rounded-xl border p-3 text-sm" style={{ borderColor: `${KEA.warning}40`, backgroundColor: `${KEA.warning}12`, color: KEA.warning }}>Não foi possível carregar as configurações salvas. Atualize a página e tente novamente.</div>}

        {/* Seletor de provedor */}
        <div>
          <p className={`${sectionTitle} mb-3`}>Provedor</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {PROVIDERS.map((item) => {
              const selected = provider === item.id
              const active = data?.active_provider === item.id
              const configured = Boolean(data?.providers[item.id]?.configured)
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => { setSelectedProvider(item.id); setShowKey(false); setSaved(false) }}
                  className={`rounded-xl border p-4 text-left transition-all duration-150 ${selected ? 'border-[#087E96] bg-[#087E96]/5 ring-2 ring-[#087E96]/15' : 'border-[var(--border)] bg-[var(--surface)] hover:border-[#087E96]/50 hover:shadow-sm'}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">{item.label}</span>
                    {active && <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white" style={{ backgroundColor: KEA.green }}>Ativo</span>}
                  </span>
                  <span className="mt-2 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                    {configured ? <CheckCircle size={13} style={{ color: KEA.success }} /> : <KeyRound size={13} />}
                    {configured ? 'Chave salva' : 'Sem chave configurada'}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Detalhes do provedor selecionado */}
        <div className="space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">{current.label}</h3>
              <p className="text-xs text-[var(--text-secondary)]">{isActive ? 'Este é o provedor usado pela plataforma.' : isConfigured ? 'Configurado, mas não é o provedor ativo.' : 'Adicione uma chave para usar este provedor.'}</p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <a href={current.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-[#087E96] hover:underline">Obter chave API <ExternalLink size={12} /></a>
              <a href={current.docs} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:underline">Documentação <ExternalLink size={12} /></a>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Credenciais */}
            <section className={surfaceCard}>
              <div className="mb-4 flex items-center gap-2"><KeyRound size={15} className="text-[var(--text-secondary)]" /><h4 className={sectionTitle}>Credenciais</h4></div>
              <div className="space-y-4">
                <div className="relative">
                  <Input
                    label="API Key"
                    type={showKey ? 'text' : 'password'}
                    autoComplete="off"
                    placeholder={isConfigured ? 'Chave salva; deixe em branco para manter ou informe uma nova' : `${current.keyPrefix}...`}
                    value={fields.api_key}
                    onChange={(e) => setField('api_key', e.target.value)}
                  />
                  <button type="button" onClick={() => setShowKey(!showKey)} className="absolute right-3 top-[30px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]" title={showKey ? 'Ocultar chave' : 'Mostrar chave'} aria-label={showKey ? 'Ocultar chave' : 'Mostrar chave'}>
                    {showKey ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                  <p className={helperText}>{provider === 'google' ? 'A chave é gravada no servidor. Para consultar modelos, salve a chave primeiro.' : 'A chave é gravada no servidor e nunca é exibida novamente.'}</p>
                </div>

                {provider === 'openai' && (
                  <div>
                    <Input label="Endpoint da API OpenAI" type="url" value={fields.endpoint_url} onChange={(e) => setField('endpoint_url', e.target.value)} placeholder="https://api.openai.com/v1" />
                    <p className={helperText}>Endpoint oficial usado pelo chat: https://api.openai.com/v1/responses.</p>
                  </div>
                )}

                <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">Configuração habilitada</p>
                    <p className="text-xs text-[var(--text-secondary)]">Permite usar este provedor após ativá-lo.</p>
                  </div>
                  <button type="button" role="switch" aria-checked={fields.ativo} onClick={() => setField('ativo', !fields.ativo)} className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors" style={{ backgroundColor: fields.ativo ? KEA.green : KEA.silver }}>
                    <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${fields.ativo ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                </div>
              </div>
            </section>

            {/* Modelo */}
            <section className={surfaceCard}>
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2"><Cpu size={15} className="text-[var(--text-secondary)]" /><h4 className={sectionTitle}>Modelo</h4></div>
                <button type="button" onClick={refreshModels} disabled={loadingModels} className="inline-flex items-center gap-1.5 rounded-lg border border-[#087E96]/30 bg-[#087E96]/5 px-2.5 py-1 text-xs font-medium text-[#087E96] transition-colors hover:bg-[#087E96]/10 disabled:cursor-not-allowed disabled:opacity-50">
                  <RefreshCw size={12} className={loadingModels ? 'animate-spin' : ''} />
                  {loadingModels ? 'Consultando...' : 'Atualizar modelos'}
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label htmlFor="ia-modelo" className="mb-1 block text-xs font-medium uppercase tracking-wide text-[var(--text-secondary)]">Modelo em uso</label>
                  <select id="ia-modelo" value={fields.modelo} onChange={(e) => setField('modelo', e.target.value)} className={selectClass}>
                    {modelOptions.map((model) => <option key={model} value={model}>{model}</option>)}
                  </select>
                  <p className={helperText}>{modelOptions.length} modelo(s) disponível(is). Lista compatível com a API do provedor.</p>
                </div>
                <Input label="Max Tokens" type="number" min={1} value={fields.max_tokens} onChange={(e) => setField('max_tokens', e.target.value)} />
              </div>
            </section>
          </div>

          {/* Prompt */}
          <section className={surfaceCard}>
            <div className="mb-4 flex items-center gap-2"><ShieldCheck size={15} className="text-[var(--text-secondary)]" /><h4 className={sectionTitle}>Instruções do sistema</h4></div>
            <Textarea label="System Prompt (personalizado)" rows={5} value={fields.system_prompt} onChange={(e) => setField('system_prompt', e.target.value)} placeholder="Deixe vazio para usar o prompt padrão otimizado para direito brasileiro..." />
            <p className={helperText}>O prompt padrão já é otimizado para atuação jurídica.</p>
          </section>
        </div>
      </div>

      {/* Barra de ações */}
      <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--surface)]/95 px-6 py-4 backdrop-blur">
        <span className="text-xs text-[var(--text-secondary)]">{isActive ? `${current.label} é o provedor ativo.` : `${current.label} ${isConfigured ? 'está configurado, mas não está ativo.' : 'ainda não está configurado.'}`}</span>
        <div className="flex items-center gap-2">
          {saved && <motion.span initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-1 text-sm font-medium" style={{ color: KEA.success }}><CheckCircle size={14} /> Salvo</motion.span>}
          {!isActive && <ActionButton variant="secondary" onClick={() => activateMutation.mutate()} loading={activateMutation.isPending}>Ativar provedor</ActionButton>}
          <ActionButton variant="primary" icon={<Save size={15} />} onClick={handleSave} loading={saveMutation.isPending}>Salvar configuração</ActionButton>
        </div>
      </div>
    </DataCard>
  )
}
