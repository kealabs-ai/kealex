import { useMemo, useState } from 'react'
import axios from 'axios'
import { Activity, Check, CheckCircle2, CircleAlert, Clock3, Copy, Play, Search, ShieldAlert } from 'lucide-react'
import { api } from '../api/client'
import { useAuth } from '../context/useAuth'

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
type Endpoint = { service: string; method: Method; path: string }
type Result = { ok: boolean; status?: number; duration: number; data?: unknown; error?: string; suggestion?: string }

const sources = import.meta.glob('../api/*.ts', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>

function discoverEndpoints(): Endpoint[] {
  const found = new Map<string, Endpoint>()
  for (const [file, source] of Object.entries(sources)) {
    const service = file.split('/').pop()?.replace('.ts', '') ?? 'api'
    const prefixes = Object.fromEntries([...source.matchAll(/const\s+(\w+)\s*=\s*(['"])(\/[^'"]+)\2/g)].map((match) => [match[1], match[3]]))
    const pattern = /api\.(get|post|put|patch|delete)(?:<[^>]*>)?\s*\(\s*(['"`])([^'"`]+)\2/g
    for (const match of source.matchAll(pattern)) {
      let path = match[3].replace(/\$\{([^}]+)\}/g, (_expression, name: string) => prefixes[name] ?? ':id').replace(/\s+/g, '')
      if (!path.startsWith('/')) continue
      // Não expor testes de autenticação que encerrariam ou alterariam a sessão atual.
      if (/\/auth\/(login|register|refresh|logout)/.test(path)) continue
      const method = match[1].toUpperCase() as Method
      const key = `${service}:${method}:${path}`
      found.set(key, { service, method, path })
    }
  }
  return [...found.values()].sort((a, b) => a.service.localeCompare(b.service) || a.path.localeCompare(b.path) || a.method.localeCompare(b.method))
}

// Alguns módulos chamam a API por wrappers próprios, que não são encontrados
// pelo scanner de chamadas diretas api.get/post. Mantemos essas rotas explícitas
// para que continuem disponíveis no cockpit de debug.
const wrappedEndpoints: Endpoint[] = [
  { service: 'activities', method: 'GET', path: '/k1/lex/activities/columns' },
  { service: 'activities', method: 'POST', path: '/k1/lex/activities/columns' },
  { service: 'activities', method: 'POST', path: '/k1/lex/activities/columns/update' },
  { service: 'activities', method: 'POST', path: '/k1/lex/activities/columns/delete' },
  { service: 'activities', method: 'GET', path: '/k1/lex/activities' },
  { service: 'activities', method: 'POST', path: '/k1/lex/activities' },
  { service: 'activities', method: 'POST', path: '/k1/lex/activities/update' },
  { service: 'activities', method: 'POST', path: '/k1/lex/activities/delete' },
  { service: 'escritorios', method: 'POST', path: '/v1/lex/escritorios/get' },
  { service: 'escritorios', method: 'POST', path: '/v1/lex/escritorios' },
  { service: 'escritorios', method: 'POST', path: '/v1/lex/escritorios/criar-acesso' },
  { service: 'escritorios', method: 'POST', path: '/v1/lex/escritorios/update' },
  { service: 'escritorios', method: 'POST', path: '/v1/lex/escritorios/delete' },
  { service: 'escritorios', method: 'POST', path: '/v1/lex/escritorios/associar-membro' },
  { service: 'intimacoes', method: 'GET', path: '/v1/lex/intimacoes' },
  { service: 'intimacoes', method: 'POST', path: '/v1/lex/intimacoes' },
  { service: 'intimacoes', method: 'PATCH', path: '/v1/lex/intimacoes/:id' },
  { service: 'intimacoes', method: 'DELETE', path: '/v1/lex/intimacoes/:id' },
  { service: 'audiencias', method: 'GET', path: '/v1/lex/audiencias' },
  { service: 'audiencias', method: 'POST', path: '/v1/lex/audiencias' },
  { service: 'audiencias', method: 'POST', path: '/v1/lex/audiencias/update' },
  { service: 'audiencias', method: 'POST', path: '/v1/lex/audiencias/delete' },
]

const endpoints = [...new Map(
  [...discoverEndpoints(), ...wrappedEndpoints].map((endpoint) => [
    `${endpoint.service}:${endpoint.method}:${endpoint.path}`,
    endpoint,
  ]),
).values()].sort((a, b) => a.service.localeCompare(b.service) || a.path.localeCompare(b.path) || a.method.localeCompare(b.method))

function suggestionFor(status?: number, message?: string): string {
  if (status === 401) return 'A sessão pode ter expirado. Atualize a página e entre novamente.'
  if (status === 403) return 'Confirme a role do usuário, as permissões do tenant e a autorização deste endpoint.'
  if (status === 404) return 'Confira o caminho, os IDs informados e se o serviço publicou esta rota.'
  if (status === 422 || status === 400) return 'Revise os parâmetros e o JSON enviado; confira os campos obrigatórios esperados pelo serviço.'
  if (status === 429) return 'O serviço limitou as chamadas. Aguarde e verifique a política de rate limit.'
  if (status && status >= 500) return 'Falha no microserviço ou em uma dependência. Verifique logs, saúde do serviço e conectividade.'
  if (/timeout|timed out/i.test(message ?? '')) return 'A chamada excedeu o tempo limite. Verifique a disponibilidade do serviço e o tempo de processamento.'
  return 'Verifique a URL base, a rede e os logs do microserviço para encontrar a causa.'
}

function formatData(value: unknown): string {
  if (typeof value === 'string') return value
  try { return JSON.stringify(value, null, 2) } catch { return String(value) }
}

export function DebugTab() {
  const { user } = useAuth()
  const [query, setQuery] = useState('')
  const [serviceFilter, setServiceFilter] = useState('')
  const [selected, setSelected] = useState<Endpoint | null>(null)
  const [path, setPath] = useState('')
  const [body, setBody] = useState('{}')
  const [queryParams, setQueryParams] = useState('{}')
  const [allowWrite, setAllowWrite] = useState(false)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [copiedPrompt, setCopiedPrompt] = useState(false)

  const services = useMemo(() => [...new Set(endpoints.map((endpoint) => endpoint.service))].sort(), [])
  const filtered = useMemo(() => endpoints.filter((endpoint) =>
    (!serviceFilter || endpoint.service === serviceFilter) &&
    `${endpoint.service} ${endpoint.method} ${endpoint.path}`.toLowerCase().includes(query.toLowerCase()),
  ), [serviceFilter, query])

  function selectEndpoint(endpoint: Endpoint) {
    setSelected(endpoint)
    setPath(endpoint.path)
    setResult(null)
    setAllowWrite(false)
    setBody('{}')
    setQueryParams('{}')
  }

  async function execute() {
    if (!selected || loading) return
    const mutating = selected.method !== 'GET'
    if (mutating && !allowWrite) return
    let data: unknown
    let params: unknown
    try {
      data = body.trim() ? JSON.parse(body) : undefined
      params = queryParams.trim() ? JSON.parse(queryParams) : undefined
      if (!params || typeof params !== 'object' || Array.isArray(params)) throw new Error('Parâmetros de consulta precisam ser um objeto JSON.')
      if (data !== undefined && (data === null || typeof data !== 'object')) throw new Error('O corpo precisa ser um objeto ou array JSON.')
    } catch (error) {
      setResult({ ok: false, duration: 0, error: error instanceof Error ? error.message : 'JSON inválido', suggestion: 'Corrija o JSON antes de executar a requisição.' })
      return
    }
    if (!path.startsWith('/') || path.startsWith('//') || path.includes('://')) {
      setResult({ ok: false, duration: 0, error: 'Use um caminho relativo da API, iniciado por /.', suggestion: 'Selecione um endpoint do catálogo ou corrija o caminho.' })
      return
    }
    setLoading(true)
    const startedAt = performance.now()
    try {
      const response = await api.request({ method: selected.method, url: path, data, params, timeout: 60_000 })
      let responseData: unknown = response.data
      if (responseData instanceof Blob) responseData = `[Arquivo recebido: ${responseData.type || 'tipo desconhecido'}, ${responseData.size} bytes]`
      setResult({ ok: true, status: response.status, duration: Math.round(performance.now() - startedAt), data: responseData })
    } catch (error) {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined
      const responseData = axios.isAxiosError(error) ? error.response?.data : undefined
      const message = typeof responseData === 'string' ? responseData : responseData ? formatData(responseData) : axios.isAxiosError(error) ? error.message : String(error)
      setResult({ ok: false, status, duration: Math.round(performance.now() - startedAt), error: message, suggestion: suggestionFor(status, message) })
    } finally {
      setLoading(false)
    }
  }

  const correctionPrompt = result && !result.ok && selected ? [
    'Analise e corrija a falha abaixo no projeto Kealex.',
    '',
    `Microserviço/módulo: ${selected.service}`,
    `Endpoint: ${selected.method} ${path}`,
    `Status HTTP: ${result.status ?? 'sem resposta HTTP'}`,
    `Erro retornado: ${result.error ?? 'erro não detalhado'}`,
    `Diagnóstico inicial: ${result.suggestion ?? 'investigar logs e dependências do serviço'}`,
    '',
    'O que fazer:',
    `1. Inspecione a implementação do endpoint no microserviço ${selected.service} e identifique a causa raiz da resposta acima.`,
    '2. Corrija o endpoint ou sua integração com o frontend, preservando autenticação, autorização e isolamento por usuário/tenant.',
    '3. Trate e retorne erros de forma clara, sem expor segredos ou dados pessoais desnecessários.',
    '4. Valide a correção com uma requisição equivalente e informe os arquivos alterados e o resultado.',
    '',
    'Não invente contratos: confirme o comportamento esperado no código e nos schemas existentes antes de alterar.',
  ].join('\n') : ''

  async function copyCorrectionPrompt() {
    if (!correctionPrompt) return
    try {
      await navigator.clipboard.writeText(correctionPrompt)
      setCopiedPrompt(true)
      window.setTimeout(() => setCopiedPrompt(false), 2000)
    } catch {
      setCopiedPrompt(false)
    }
  }

  return <div className="space-y-5 pb-8">
    <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2"><Activity size={18} className="text-teal-600"/><h2 className="font-semibold text-slate-900 dark:text-white">Cockpit de microserviços</h2></div>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Catálogo descoberto nas chamadas da pasta <code>src/api</code>. As requisições usam a sessão atual e os escopos de acesso de <strong>{user?.nome ?? user?.email ?? 'usuário conectado'}</strong> ({user?.role ?? 'sem role'}).</p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-700 dark:bg-slate-800 dark:text-slate-200">{endpoints.length} endpoints catalogados</span><span className="rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">Auth da sessão aplicada automaticamente</span></div>
      </div>
      <div className="flex max-w-sm items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100"><ShieldAlert size={18} className="mt-0.5 shrink-0"/><p>GET pode consultar dados reais da conta. POST, PUT, PATCH e DELETE ficam bloqueados até você habilitar a execução de alteração.</p></div>
    </div>

    <div className="grid gap-5 xl:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.4fr)]">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-3 border-b border-slate-200 p-4 dark:border-slate-800">
          <h3 className="font-semibold text-slate-900 dark:text-white">Endpoints ({filtered.length})</h3>
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 dark:border-slate-700"><Search size={16} className="text-slate-400"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filtrar endpoints" className="w-full bg-transparent py-2 text-sm outline-none"/></label>
          <select value={serviceFilter} onChange={(event) => setServiceFilter(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"><option value="">Todos os microserviços</option>{services.map((service) => <option key={service} value={service}>{service}</option>)}</select>
        </div>
        <div className="max-h-[560px] overflow-y-auto p-2">{filtered.map((endpoint) => <button key={`${endpoint.service}:${endpoint.method}:${endpoint.path}`} onClick={() => selectEndpoint(endpoint)} className={`mb-1 w-full rounded-xl px-3 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800 ${selected === endpoint ? 'bg-teal-50 ring-1 ring-teal-200 dark:bg-teal-950/30 dark:ring-teal-900' : ''}`}><span className="flex items-center gap-2"><span className={`min-w-14 rounded-md px-1.5 py-1 text-center text-[10px] font-bold ${endpoint.method === 'GET' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>{endpoint.method}</span><span className="text-xs font-medium text-slate-600 dark:text-slate-300">{endpoint.service}</span></span><code className="mt-1 block break-all text-xs text-slate-800 dark:text-slate-100">{endpoint.path}</code></button>)}</div>
      </section>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="font-semibold text-slate-900 dark:text-white">Requisição</h3>
        {!selected ? <p className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500 dark:bg-slate-800">Selecione um endpoint para configurar e executar o teste.</p> : <>
          <div className="grid gap-3 sm:grid-cols-[110px_1fr]"><div className="rounded-xl bg-slate-100 px-3 py-2.5 text-sm font-bold dark:bg-slate-800">{selected.method}</div><input value={path} onChange={(event) => setPath(event.target.value)} aria-label="Caminho" className="min-w-0 rounded-xl border border-slate-200 bg-transparent px-3 py-2.5 font-mono text-sm dark:border-slate-700"/></div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">Query params (JSON)<textarea value={queryParams} onChange={(event) => setQueryParams(event.target.value)} rows={2} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"/></label>
          {selected.method !== 'GET' && <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">Body (JSON)<textarea value={body} onChange={(event) => setBody(event.target.value)} rows={5} className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"/><span className="mt-1 block text-slate-500">Rotas com parâmetros obrigatórios precisam dos valores esperados pelo serviço.</span></label>}
          {selected.method !== 'GET' && <label className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100"><input type="checkbox" checked={allowWrite} onChange={(event) => setAllowWrite(event.target.checked)}/><span>Entendo que esta chamada pode criar, alterar ou excluir dados reais desta conta.</span></label>}
          <button type="button" disabled={loading || (selected.method !== 'GET' && !allowWrite)} onClick={() => void execute()} className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"><Play size={16}/>{loading ? 'Executando…' : 'Executar chamada'}</button>
        </>}

        {result && <div className={`overflow-hidden rounded-2xl border ${result.ok ? 'border-emerald-200 dark:border-emerald-900' : 'border-rose-200 dark:border-rose-900'}`}><div className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 ${result.ok ? 'bg-emerald-50 dark:bg-emerald-950/30' : 'bg-rose-50 dark:bg-rose-950/30'}`}><div className="flex items-center gap-2 font-semibold">{result.ok ? <CheckCircle2 size={17} className="text-emerald-600"/> : <CircleAlert size={17} className="text-rose-600"/>}<span>{result.ok ? 'Resposta recebida' : 'Falha na requisição'}</span>{result.status && <span className="rounded-md bg-white/70 px-2 py-0.5 text-xs">HTTP {result.status}</span>}</div><span className="flex items-center gap-1 text-xs text-slate-500"><Clock3 size={14}/>{result.duration} ms</span></div><div className="space-y-3 p-4">{result.error && <div role="alert"><p className="text-sm font-semibold text-rose-800 dark:text-rose-200">Erro apresentado pelo serviço</p><pre className="mt-1 max-h-52 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-rose-50 p-3 text-xs text-rose-900 dark:bg-slate-950 dark:text-rose-100">{result.error}</pre><p className="mt-2 text-sm text-slate-700 dark:text-slate-200"><strong>Sugestão:</strong> {result.suggestion}</p><div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 p-3 dark:border-indigo-900 dark:bg-indigo-950/30"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold text-indigo-950 dark:text-indigo-100">Prompt para solicitar a correção à IA de código</p><button type="button" onClick={() => void copyCorrectionPrompt()} className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-200"><>{copiedPrompt ? <Check size={14}/> : <Copy size={14}/>}</>{copiedPrompt ? 'Prompt copiado' : 'Copiar prompt'}</button></div><textarea readOnly value={correctionPrompt} rows={12} aria-label="Prompt para correção" className="mt-3 w-full rounded-lg border border-indigo-200 bg-white p-3 font-mono text-xs text-slate-800 dark:border-indigo-900 dark:bg-slate-950 dark:text-slate-200"/></div></div>}{result.ok && <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-950 p-4 text-xs text-emerald-100">{formatData(result.data)}</pre>}</div></div>}
      </section>
    </div>
  </div>
}
