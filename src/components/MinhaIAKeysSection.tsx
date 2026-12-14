import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle, RefreshCw } from 'lucide-react'
import { configuracoesApi, type IaProvider, type UserIaApiKey, type UserIaKeyKind } from '../api/configuracoes'
import { Input, Select } from './UI'
import { useToast } from './Toast'
import { safeApiErrorMessage } from '../utils/safeApiErrorMessage'

type ProviderModelsResponse = { data?: { id?: unknown }[] }

const PROVIDERS: { id: IaProvider; label: string; prefix: string; models: string[] }[] = [
  { id: 'openai', label: 'OpenAI', prefix: 'sk-', models: ['gpt-5.5', 'gpt-5.4', 'gpt-5.4-mini', 'gpt-5.4-nano'] },
  { id: 'claude', label: 'Anthropic', prefix: 'sk-ant-', models: ['claude-sonnet-5', 'claude-opus-5', 'claude-sonnet-4-6'] },
  { id: 'google', label: 'Google (Gemini)', prefix: 'AIza', models: ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.5-flash'] },
  { id: 'groq', label: 'Groq', prefix: 'gsk_', models: ['llama-3.3-70b-versatile', 'llama-3.1-70b-versatile', 'llama-3.1-8b-instant'] },
  { id: 'cerebras', label: 'Cerebras', prefix: 'csk-', models: ['llama-3.3-70b', 'llama-3.1-70b', 'llama-3.1-8b'] },
  { id: 'deepseek', label: 'DeepSeek', prefix: 'sk-', models: ['deepseek-chat', 'deepseek-reasoner'] },
]

const KIND_INFO: Record<UserIaKeyKind, { label: string; description: string; help: string }> = {
  provedor: {
    label: 'Chave de provedor',
    description: 'Chave da sua conta no provedor (ex.: Gemini, Groq). Não escolhe modelo: o chat usa o modelo padrão desse provedor.',
    help: 'Use quando quiser apenas autenticar sua conta no provedor.',
  },
  modelo: {
    label: 'Chave de modelo',
    description: 'Chave e modelo específico que o chat deve usar. A chave é validada e a lista de modelos vem do próprio provedor.',
    help: 'Use quando quiser controlar o modelo exato usado no chat.',
  },
}

const providerLabel = (id: IaProvider) => PROVIDERS.find((provider) => provider.id === id)?.label ?? id

const PRIMARY_BUTTON = 'inline-flex items-center gap-2 rounded-xl bg-[#102B46] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0b2034] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#087E96]/25 disabled:cursor-not-allowed disabled:opacity-50'
const SECONDARY_BUTTON = 'rounded-xl border border-[var(--kealex-border)] px-4 py-2.5 text-sm font-semibold text-[var(--kealex-text)] hover:bg-[var(--kealex-background)]'

const MISSING_KEY_MESSAGE = 'Informe a chave API para cadastrar esta credencial.'
const NO_MODELS_MESSAGE = 'A chave foi aceita, mas o provedor não retornou modelos compatíveis.'
const GOOGLE_NO_MODELS_MESSAGE = 'O Google não retornou modelos compatíveis com chat.'

const EMPTY_FORM = { kind: 'modelo' as UserIaKeyKind, provider: 'openai' as IaProvider, model: 'gpt-5.5', api_key: '', is_active: true }
type CredentialForm = typeof EMPTY_FORM
type Validation = { provider: IaProvider; key: string }

function formFromCredential(editing: UserIaApiKey | null): CredentialForm {
  if (!editing) return EMPTY_FORM
  return { kind: editing.tipo, provider: editing.provider, model: editing.tipo === 'modelo' ? editing.model : '', api_key: '', is_active: editing.is_active }
}

/**
 * Formulário de credencial de IA (chave de provedor ou chave de modelo).
 * Usado na seção de credenciais e no modal "Adicionar chave" do perfil.
 * Chave de modelo só é salva depois que a chave é validada e os modelos são carregados do provedor.
 */
export function IaCredentialForm({ editing, onDone }: { editing: UserIaApiKey | null; onDone: () => void }) {
  const queryClient = useQueryClient()
  const { success, error: toastError } = useToast()
  const { data: availableModels } = useQuery({ queryKey: ['configuracoes', 'ia', 'modelos'], queryFn: configuracoesApi.getModelosDisponiveis })
  const [form, setForm] = useState<CredentialForm>(() => formFromCredential(editing))
  const [modelsByProvider, setModelsByProvider] = useState<Partial<Record<IaProvider, string[]>>>({})
  const [loadingModels, setLoadingModels] = useState(false)
  const [validation, setValidation] = useState<Validation | null>(null)

  const isModelKind = form.kind === 'modelo'
  const apiKey = form.api_key.trim()
  const selectedProvider = PROVIDERS.find((item) => item.id === form.provider)!
  const keyValidated = Boolean(apiKey) && validation?.provider === form.provider && validation.key === apiKey

  const models = useMemo(() => {
    const configured = availableModels?.[form.provider]
    const fallback = selectedProvider.models
    const list = modelsByProvider[form.provider]?.length ? modelsByProvider[form.provider]! : configured?.length ? configured : fallback
    return form.model && !list.includes(form.model) ? [form.model, ...list] : list
  }, [availableModels, form.model, form.provider, modelsByProvider, selectedProvider])

  const saveMutation = useMutation({
    mutationFn: (model: string) => {
      if (editing) {
        return configuracoesApi.updateMyIaKey(editing.id, {
          provider: form.provider,
          ...(isModelKind ? { model } : {}),
          is_active: form.is_active,
          ...(apiKey ? { api_key: apiKey } : {}),
        })
      }
      return configuracoesApi.createMyIaKey({
        tipo: form.kind,
        provider: form.provider,
        ...(isModelKind ? { model } : {}),
        api_key: apiKey,
        is_active: form.is_active,
      })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['minhas-chaves-ia'] })
      success('Credencial de IA salva.')
      onDone()
    },
    onError: (error: unknown) => {
      // O backend explica o motivo (chave inválida, modelo, duplicidade, permissão); mostramos esse texto.
      const detail = (error as { response?: { data?: { detail?: unknown } } }).response?.data?.detail
      toastError(typeof detail === 'string' && detail ? detail : safeApiErrorMessage(error, 'Não foi possível salvar a credencial de IA.'))
    },
  })

  // Salvar valida a chave de modelo antes de gravar, em um único clique.
  const submit = async () => {
    if (!editing && !apiKey) { toastError(MISSING_KEY_MESSAGE); return }
    let model = form.model
    if (isModelKind && apiKey && !keyValidated) {
      const validatedModel = await validateKeyAndLoadModels()
      if (!validatedModel) return
      model = validatedModel
    }
    saveMutation.mutate(model)
  }

  const chooseProvider = (provider: IaProvider) => {
    const firstModel = availableModels?.[provider]?.[0] || PROVIDERS.find((item) => item.id === provider)?.models[0] || ''
    setForm((current) => ({ ...current, provider, model: firstModel }))
  }

  // Aplica a lista de modelos validada e devolve o modelo escolhido (ou null se nada foi carregado).
  const applyModels = (ids: string[]) => {
    const chosen = ids.includes(form.model) ? form.model : ids[0]
    setModelsByProvider((current) => ({ ...current, [form.provider]: ids }))
    setForm((current) => ({ ...current, model: chosen }))
    setValidation({ provider: form.provider, key: apiKey })
    success(`Chave validada: ${ids.length} modelos carregados de ${selectedProvider.label}.`)
    return chosen
  }

  const validateKeyAndLoadModels = async (): Promise<string | null> => {
    if (!apiKey) { toastError('Informe a chave API para validar e carregar os modelos.'); return null }
    setLoadingModels(true)
    try {
      if (form.provider === 'google') {
        // Mesmo caminho da tela de admin: o backend consulta o Gemini com a chave digitada.
        const { models: googleModels } = await configuracoesApi.testGoogleModelos(apiKey)
        if (!googleModels.length) throw new Error(GOOGLE_NO_MODELS_MESSAGE)
        return applyModels(googleModels)
      }
      let url: string
      let headers: Record<string, string>
      if (form.provider === 'claude') {
        url = 'https://api.anthropic.com/v1/models?limit=100'
        headers = { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }
      } else {
        const base = form.provider === 'groq' ? 'https://api.groq.com/openai/v1' : form.provider === 'cerebras' ? 'https://api.cerebras.ai/v1' : form.provider === 'deepseek' ? 'https://api.deepseek.com' : 'https://api.openai.com/v1'
        url = `${base}/models`
        headers = { Authorization: `Bearer ${apiKey}` }
      }

      const response = await fetch(url, { headers })
      const result = await response.json() as ProviderModelsResponse
      if (!response.ok) throw new Error('A consulta ao provedor falhou.')

      let ids = (result.data || []).map((item) => (typeof item.id === 'string' ? item.id : '')).filter(Boolean)
      if (form.provider === 'claude') ids = ids.filter((id) => /claude/i.test(id))
      if (form.provider === 'openai') ids = ids.filter((id) => /^(gpt-|o[134]-)/i.test(id))
      if (form.provider === 'groq') ids = ids.filter((id) => !/(whisper|guard|tts|vision)/i.test(id))
      if (form.provider === 'deepseek') ids = ids.filter((id) => /^deepseek-/i.test(id))
      ids = Array.from(new Set(ids)).sort()
      if (!ids.length) throw new Error(NO_MODELS_MESSAGE)
      return applyModels(ids)
    } catch (error) {
      setValidation(null)
      const backendDetail = (error as { response?: { data?: { detail?: unknown } } }).response?.data?.detail
      const knownMessage = error instanceof Error && (error.message === NO_MODELS_MESSAGE || error.message === GOOGLE_NO_MODELS_MESSAGE)
      if (form.provider === 'google' && typeof backendDetail === 'string' && backendDetail) toastError(backendDetail)
      else if (knownMessage) toastError((error as Error).message)
      else toastError(safeApiErrorMessage(error, `Não foi possível validar a chave de ${selectedProvider.label}. Confira a chave e tente novamente.`))
      return null
    } finally {
      setLoadingModels(false)
    }
  }

  return (
    <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); void submit() }}>
      <fieldset>
        <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--kealex-text-muted)]">Tipo de credencial</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(KIND_INFO) as UserIaKeyKind[]).map((kind) => {
            const selected = form.kind === kind
            return (
              <label key={kind} className={`flex cursor-pointer flex-col gap-1 rounded-xl border p-3 transition-colors ${selected ? 'border-[#087E96] bg-[#087E96]/5 ring-2 ring-[#087E96]/15' : 'border-[var(--kealex-border)] hover:border-[#087E96]/50'} ${editing ? 'cursor-not-allowed opacity-70' : ''}`}>
                <span className="flex items-center gap-2">
                  <input type="radio" name="tipo-credencial" value={kind} checked={selected} disabled={Boolean(editing)} onChange={() => setForm((current) => ({ ...current, kind }))} className="accent-[#087E96]" />
                  <span className="text-sm font-semibold text-[var(--kealex-text)]">{KIND_INFO[kind].label}</span>
                </span>
                <span className="text-xs text-[var(--kealex-text-muted)]">{KIND_INFO[kind].description}</span>
              </label>
            )
          })}
        </div>
        <p className="mt-2 text-xs text-[var(--kealex-text-muted)]">{KIND_INFO[form.kind].help}{editing ? ' O tipo não pode ser alterado depois de cadastrado.' : ''}</p>
      </fieldset>

      <Select label="Provedor" value={form.provider} onChange={(event) => chooseProvider(event.target.value as IaProvider)}>
        {PROVIDERS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
      </Select>

      <div>
        <Input label="Chave API" type="password" autoComplete="new-password" value={form.api_key} onChange={(event) => setForm((current) => ({ ...current, api_key: event.target.value }))} placeholder={editing ? 'Chave protegida; informe uma nova para substituir' : `${selectedProvider.prefix}...`} required={!editing} />
        <p className="mt-1 text-xs text-[var(--kealex-text-muted)]">A chave fica associada somente à sua conta e ao provedor selecionado.</p>
      </div>

      {isModelKind && (
        <div>
          <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
            <label className="block text-xs font-medium uppercase tracking-wide text-[var(--kealex-text-muted)]">Modelo</label>
            <button type="button" onClick={() => { void validateKeyAndLoadModels() }} disabled={!apiKey || loadingModels} className="inline-flex items-center gap-1 text-xs font-medium text-[#087E96] hover:underline disabled:cursor-not-allowed disabled:opacity-50 dark:text-[#4fc3d6]">
              <RefreshCw size={13} className={loadingModels ? 'animate-spin' : ''} />{loadingModels ? 'Validando chave…' : keyValidated ? 'Validar novamente e atualizar modelos' : 'Validar chave e atualizar modelos'}
            </button>
          </div>
          {keyValidated && <p className="mb-1 flex items-center gap-1 text-xs font-medium text-[#16835F] dark:text-[#5fd6aa]"><CheckCircle size={13} /> Chave válida para {selectedProvider.label}.</p>}
          <Select aria-label="Modelo" value={form.model} onChange={(event) => setForm((current) => ({ ...current, model: event.target.value }))}>
            {models.map((model) => <option key={model} value={model}>{model}</option>)}
          </Select>
          <p className="mt-1 text-xs text-[var(--kealex-text-muted)]">Este é o modelo exato que o chat vai usar com esta chave. A chave precisa ser validada antes de salvar.</p>
        </div>
      )}

      <label className="flex items-center justify-between gap-4 rounded-xl border border-[var(--kealex-border)] bg-[var(--kealex-background)] p-3 text-sm text-[var(--kealex-text)]">
        <span>
          <span className="block font-medium">Usar no chat</span>
          <span className="block text-xs text-[var(--kealex-text-muted)]">{isModelKind ? 'Esta chave e modelo passam a ser usados nas conversas.' : `O chat passa a usar ${providerLabel(form.provider)} com o modelo padrão do provedor.`}</span>
        </span>
        <input type="checkbox" checked={form.is_active} onChange={(event) => setForm((current) => ({ ...current, is_active: event.target.checked }))} className="h-4 w-4 accent-[#087E96]" />
      </label>

      <div className="flex justify-end gap-2 border-t border-[var(--kealex-border)] pt-4">
        <button type="button" onClick={onDone} className={SECONDARY_BUTTON}>Cancelar</button>
        <button type="submit" disabled={saveMutation.isPending} className={PRIMARY_BUTTON}>{saveMutation.isPending ? 'Salvando…' : 'Salvar credencial'}</button>
      </div>
    </form>
  )
}
