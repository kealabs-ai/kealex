import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Activity, BadgeDollarSign, Calculator, Check, Copy, Download, History, Info, Scale, Send, ShieldCheck } from 'lucide-react'
import { calculadorasApi, type CalculationMemory, type CalculationRequest, type CalculationResult, type CalculatorType } from '../api/calculadoras'
import { financeiroApi } from '../api/financeiro'
import { prazosApi } from '../api/prazos'
import { useProcessos } from '../hooks/useProcessos'
import { TopBar } from '../components/TopBar'
import { PageBanner } from '../components/PageBanner'
import { Button } from '../components/UI'
import { useToast } from '../components/Toast'
import type { Processo } from '../types'
import { VARIAVEIS_TRABALHISTAS_PADRAO, montarRubricasTrabalhistas, resumoVariaveisTrabalhistas, validarVariaveisTrabalhistas, type VariaveisTrabalhistas } from '../utils/calculoTrabalhista'

const typeOptions: Array<{ value: CalculatorType; label: string }> = [
  { value: 'PRAZOS_PROCESSUAIS', label: 'Prazos processuais' },
  { value: 'ATUALIZACAO_JUROS', label: 'Atualização monetária e juros' },
  { value: 'HONORARIOS', label: 'Honorários' },
  { value: 'LIQUIDACAO_CIVEL', label: 'Liquidação cível' },
  { value: 'VERBAS_TRABALHISTAS', label: 'Cálculo trabalhista (verbas e rescisão)' },
  { value: 'CALCULO_CONSOLIDADO', label: 'Liquidação consolidada' },
]

function todayLocal() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}
function moneyInputToCents(value: string) {
  const amount = Number(value.replace(',', '.'))
  return Number.isFinite(amount) ? Math.round(amount * 100) : 0
}
function money(cents?: number | null) {
  return typeof cents === 'number' ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100) : '—'
}
function parseJsonList(value: string, field: string) {
  try {
    const parsed: unknown = JSON.parse(value)
    if (!Array.isArray(parsed)) throw new Error()
    return parsed
  } catch {
    throw new Error(`${field} deve ser um JSON válido em formato de lista.`)
  }
}
function downloadSnapshot(value: unknown, name: string) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  URL.revokeObjectURL(url)
}

export function CalculadorasPage() {
  const queryClient = useQueryClient()
  const toast = useToast()
  const { data: processData } = useProcessos()
  const processes = Array.isArray(processData) ? processData : []
  const [tipo, setTipo] = useState<CalculatorType>('ATUALIZACAO_JUROS')
  const [titulo, setTitulo] = useState('Memória de atualização e juros')
  const [processId, setProcessId] = useState('')
  const [dataInicio, setDataInicio] = useState(todayLocal())
  const [dataReferencia, setDataReferencia] = useState(todayLocal())
  const [dataVencimento, setDataVencimento] = useState(todayLocal())
  const [dias, setDias] = useState('15')
  const [contagem, setContagem] = useState<'uteis' | 'corridos'>('uteis')
  const [incluirDataInicial, setIncluirDataInicial] = useState(false)
  const [feriadosJson, setFeriadosJson] = useState('[]')
  const [principal, setPrincipal] = useState('1000.00')
  const [jurosModo, setJurosModo] = useState<'simples' | 'compostos'>('simples')
  const [competenciasJson, setCompetenciasJson] = useState(() => {
    const month = todayLocal().slice(0, 7)
    return JSON.stringify([{ competencia: month, indice_percentual: '0', juros_percentual: '1' }], null, 2)
  })
  const [baseHonorarios, setBaseHonorarios] = useState('1000.00')
  const [tipoHonorario, setTipoHonorario] = useState<'contratual' | 'sucumbencial' | 'exito' | 'acordo'>('contratual')
  const [percentual, setPercentual] = useState('20')
  const [fixo, setFixo] = useState('0.00')
  const [deducoes, setDeducoes] = useState('0.00')
  const [rubricasJson, setRubricasJson] = useState('[\n  { "descricao": "Verba principal", "valor_centavos": 100000, "quantidade": "1", "multiplicador": "1", "ajustes": [] }\n]')
  const [trab, setTrab] = useState<VariaveisTrabalhistas>(VARIAVEIS_TRABALHISTAS_PADRAO)
  const [preview, setPreview] = useState<CalculationResult | null>(null)
  const [memory, setMemory] = useState<CalculationMemory | null>(null)
  const [selectedMemories, setSelectedMemories] = useState<string[]>([])
  const errosTrabalhistas = useMemo(() => validarVariaveisTrabalhistas(trab), [trab])

  useEffect(() => {
    setPreview(null)
    setMemory(null)
  }, [tipo, titulo, processId, dataInicio, dataReferencia, dataVencimento, dias, contagem, incluirDataInicial, feriadosJson, principal, jurosModo, competenciasJson, baseHonorarios, tipoHonorario, percentual, fixo, deducoes, rubricasJson, trab])

  const selectedProcess = processes.find((process) => process.id === processId)
  const historyQuery = useQuery({ queryKey: ['calculation-memories', processId], queryFn: () => calculadorasApi.list(processId || undefined) })
  const calculatePreview = useMutation({ mutationFn: calculadorasApi.preview, onSuccess: (result) => { setPreview(result); setMemory(null) }, onError: (error: unknown) => toast.error(errorMessage(error)) })
  const saveMemory = useMutation({ mutationFn: ({ body, key }: { body: CalculationRequest; key: string }) => calculadorasApi.save(body, key), onSuccess: (result) => { setMemory(result); setPreview({ versao_motor: result.versao_motor, tipo: result.tipo, parametros_snapshot: result.parametros, tabela_snapshot: result.tabela_parametros, resultado: result.resultado }); queryClient.invalidateQueries({ queryKey: ['calculation-memories'] }); toast.success('Memória de cálculo salva com snapshot e hash de integridade.') }, onError: (error: unknown) => toast.error(errorMessage(error)) })
  const sendDeadline = useMutation({ mutationFn: (data: { processoId: string; titulo: string; descricao: string; dataVencimento: string }) => prazosApi.create(data), onSuccess: () => toast.success('Prazo adicionado ao Calendário de Prazos.'), onError: () => toast.error('Não foi possível incluir o prazo no calendário.') })
  const addFeeToFinance = useMutation({ mutationFn: financeiroApi.create, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['financeiro'] }); toast.success('Honorário previsto registrado no Financeiro.') }, onError: () => toast.error('Não foi possível registrar o honorário no Financeiro.') })
  const consolidate = useMutation({ mutationFn: () => calculadorasApi.consolidate({ titulo: 'Liquidação consolidada', memorias_ids: selectedMemories, processo_id: processId || undefined, cliente_id: selectedProcess?.clienteId }, crypto.randomUUID()), onSuccess: (item) => { setMemory(item); setPreview({ versao_motor: item.versao_motor, tipo: item.tipo, parametros_snapshot: item.parametros, tabela_snapshot: item.tabela_parametros, resultado: item.resultado }); setSelectedMemories([]); queryClient.invalidateQueries({ queryKey: ['calculation-memories'] }); toast.success('Liquidação consolidada salva com a origem de cada memória.') }, onError: (error: unknown) => toast.error(errorMessage(error)) })

  const history = Array.isArray(historyQuery.data) ? historyQuery.data : []
  const result = preview?.resultado
  const requestBody = (): CalculationRequest => {
    if (!titulo.trim()) throw new Error('Informe um título para a memória.')
    if (tipo === 'PRAZOS_PROCESSUAIS') {
      return { tipo, titulo, processo_id: processId || undefined, cliente_id: selectedProcess?.clienteId, parametros: { data_inicio: dataInicio, dias: Number(dias), contagem, incluir_data_inicial: incluirDataInicial, feriados: parseJsonList(feriadosJson, 'Feriados') } }
    }
    if (tipo === 'ATUALIZACAO_JUROS') {
      return { tipo, titulo, processo_id: processId || undefined, cliente_id: selectedProcess?.clienteId, parametros: { principal_centavos: moneyInputToCents(principal), data_inicio: dataInicio, data_referencia: dataReferencia, juros_modo: jurosModo, competencias: parseJsonList(competenciasJson, 'Competências') } }
    }
    if (tipo === 'HONORARIOS') {
      return { tipo, titulo, processo_id: processId || undefined, cliente_id: selectedProcess?.clienteId, parametros: { tipo_honorario: tipoHonorario, base_centavos: moneyInputToCents(baseHonorarios), percentual, valor_fixo_centavos: moneyInputToCents(fixo), deducoes_centavos: moneyInputToCents(deducoes) } }
    }
    if (tipo === 'VERBAS_TRABALHISTAS') {
      return { tipo, titulo, processo_id: processId || undefined, cliente_id: selectedProcess?.clienteId, parametros: { rubricas: parseJsonList(rubricasJson, 'Rubricas'), variaveis: { ...trab } } }
    }
    return { tipo, titulo, processo_id: processId || undefined, cliente_id: selectedProcess?.clienteId, parametros: { rubricas: parseJsonList(rubricasJson, 'Rubricas') } }
  }
  const generateTrabalhistaRubricas = () => {
    const rubricas = montarRubricasTrabalhistas(trab)
    if (rubricas.length === 0) { toast.error('Informe ao menos uma variável com valor para gerar as rubricas.'); return }
    setRubricasJson(JSON.stringify(rubricas, null, 2))
    toast.success('Rubricas geradas a partir das variáveis. Confira antes de calcular.')
  }
  const calculate = () => {
    try { calculatePreview.mutate(requestBody()) } catch (error) { toast.error(error instanceof Error ? error.message : 'Confira os parâmetros informados.') }
  }
  const save = () => {
    try { saveMemory.mutate({ body: requestBody(), key: crypto.randomUUID() }) } catch (error) { toast.error(error instanceof Error ? error.message : 'Confira os parâmetros informados.') }
  }
  const processLabel = (process: Processo) => `${process.numero || 'Processo sem número'} · ${process.titulo || process.clienteNome || 'Sem título'}`
  const outputRows = useMemo(() => result?.linhas ?? [], [result])

  return <div className="kea-process-page kea-calculators-page">
    <TopBar title="Calculadoras jurídicas" hideModuleBar />
    <div className="kea-process-content space-y-5">
      <PageBanner section="Jurídico" title="Calculadoras jurídicas" description="Monte memórias reproduzíveis de prazos, atualização, honorários e liquidação, vinculadas ao processo." />
      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard icon={<Calculator size={18} />} label="Roteiros" value="5 tipos" tone="blue" />
        <SummaryCard icon={<ShieldCheck size={18} />} label="Reprodutibilidade" value="Versão + hash" tone="green" />
        <SummaryCard icon={<Activity size={18} />} label="Precisão" value="Decimal / centavos" tone="navy" />
      </div>

      <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(390px,.9fr)]">
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="border-b border-slate-100 p-5 dark:border-slate-800"><h2 className="font-bold text-slate-800 dark:text-white">Parâmetros do cálculo</h2><p className="mt-1 text-sm text-slate-500">Informe os dados e confira as premissas antes de salvar.</p></div>
          <div className="space-y-4 p-5">
            <div className="grid gap-4 sm:grid-cols-2"><Field label="Roteiro"><select value={tipo} onChange={(event) => { setTipo(event.target.value as CalculatorType); setPreview(null); setMemory(null) }} className={inputClass}>{typeOptions.filter((option) => option.value !== 'CALCULO_CONSOLIDADO').map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></Field><Field label="Vincular processo (opcional)"><select value={processId} onChange={(event) => setProcessId(event.target.value)} className={inputClass}><option value="">Sem vínculo com processo</option>{processes.map((process) => <option key={process.id} value={process.id}>{processLabel(process)}</option>)}</select></Field></div>
            <Field label="Título da memória"><input value={titulo} onChange={(event) => setTitulo(event.target.value)} maxLength={180} className={inputClass} /></Field>

            {tipo === 'PRAZOS_PROCESSUAIS' && <div className="space-y-4 rounded-xl border border-slate-100 p-4 dark:border-slate-800"><div className="grid gap-4 sm:grid-cols-2"><Field label="Data inicial"><input type="date" value={dataInicio} onChange={(event) => setDataInicio(event.target.value)} className={inputClass} /></Field><Field label="Quantidade de dias"><input type="number" min="1" max="3650" value={dias} onChange={(event) => setDias(event.target.value)} className={inputClass} /></Field></div><div className="grid gap-4 sm:grid-cols-2"><Field label="Contagem"><select value={contagem} onChange={(event) => setContagem(event.target.value as typeof contagem)} className={inputClass}><option value="uteis">Dias úteis</option><option value="corridos">Dias corridos</option></select></Field><label className="flex items-center gap-2 self-end pb-3 text-sm text-slate-600 dark:text-slate-300"><input type="checkbox" checked={incluirDataInicial} onChange={(event) => setIncluirDataInicial(event.target.checked)} />Incluir a data inicial na contagem</label></div><Field label="Feriados e suspensões (JSON)"><textarea rows={4} value={feriadosJson} onChange={(event) => setFeriadosJson(event.target.value)} className={inputClass} /><span className="text-xs font-normal text-slate-500">Exemplo: [{`{"data":"2026-12-25","nome":"Feriado"}`}]. Informe o calendário aplicável; nenhum feriado é presumido.</span></Field></div>}

            {tipo === 'ATUALIZACAO_JUROS' && <div className="space-y-4 rounded-xl border border-slate-100 p-4 dark:border-slate-800"><div className="grid gap-4 sm:grid-cols-2"><Field label="Principal (R$)"><input type="number" min="0.01" step="0.01" value={principal} onChange={(event) => setPrincipal(event.target.value)} className={inputClass} /></Field><Field label="Regime de juros"><select value={jurosModo} onChange={(event) => setJurosModo(event.target.value as typeof jurosModo)} className={inputClass}><option value="simples">Simples</option><option value="compostos">Compostos</option></select></Field><Field label="Data inicial"><input type="date" value={dataInicio} onChange={(event) => setDataInicio(event.target.value)} className={inputClass} /></Field><Field label="Data de referência"><input type="date" value={dataReferencia} onChange={(event) => setDataReferencia(event.target.value)} className={inputClass} /></Field></div><Field label="Taxas por competência (JSON)"><textarea rows={7} value={competenciasJson} onChange={(event) => setCompetenciasJson(event.target.value)} className={`${inputClass} font-mono text-xs`} /><span className="text-xs font-normal text-slate-500">Cada linha usa competência AAAA-MM e percentuais explícitos de índice e juros. Exemplo: {`[{"competencia":"2026-11","indice_percentual":"0.35","juros_percentual":"1"}]`}.</span></Field></div>}

            {tipo === 'HONORARIOS' && <div className="grid gap-4 rounded-xl border border-slate-100 p-4 sm:grid-cols-2 dark:border-slate-800"><Field label="Tipo de honorário"><select value={tipoHonorario} onChange={(event) => setTipoHonorario(event.target.value as typeof tipoHonorario)} className={inputClass}><option value="contratual">Contratual</option><option value="sucumbencial">Sucumbencial</option><option value="exito">Êxito</option><option value="acordo">Acordo</option></select></Field><Field label="Base de cálculo (R$)"><input type="number" min="0" step="0.01" value={baseHonorarios} onChange={(event) => setBaseHonorarios(event.target.value)} className={inputClass} /></Field><Field label="Percentual (%)"><input type="number" min="0" max="100" step="0.01" value={percentual} onChange={(event) => setPercentual(event.target.value)} className={inputClass} /></Field><Field label="Valor fixo (R$)"><input type="number" min="0" step="0.01" value={fixo} onChange={(event) => setFixo(event.target.value)} className={inputClass} /></Field><Field label="Deduções (R$)"><input type="number" min="0" step="0.01" value={deducoes} onChange={(event) => setDeducoes(event.target.value)} className={inputClass} /></Field><Field label="Vencimento previsto"><input type="date" value={dataVencimento} onChange={(event) => setDataVencimento(event.target.value)} className={inputClass} /></Field></div>}

            {tipo === 'VERBAS_TRABALHISTAS' && <TrabalhistaVariaveisForm value={trab} onChange={setTrab} erros={errosTrabalhistas} onGenerate={generateTrabalhistaRubricas} />}

            {(tipo === 'LIQUIDACAO_CIVEL' || tipo === 'VERBAS_TRABALHISTAS') && <Field label="Rubricas e competências (JSON)"><textarea rows={11} value={rubricasJson} onChange={(event) => setRubricasJson(event.target.value)} className={`${inputClass} font-mono text-xs`} /><span className="text-xs font-normal text-slate-500">Informe valor em centavos, quantidade, multiplicador e ajustes percentuais explícitos para cada rubrica.</span></Field>}

            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800"><Button onClick={calculate} disabled={calculatePreview.isPending} icon={<Calculator size={15} />}>{calculatePreview.isPending ? 'Calculando…' : 'Calcular prévia'}</Button>{preview && <Button onClick={save} disabled={saveMemory.isPending} icon={<Check size={15} />}>{saveMemory.isPending ? 'Salvando…' : memory ? 'Salvar nova versão' : 'Salvar memória'}</Button>}</div>
          </div>
        </div>

        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between border-b border-slate-100 p-5 dark:border-slate-800"><div><h2 className="font-bold text-slate-800 dark:text-white">Prévia e memória</h2><p className="mt-1 text-sm text-slate-500">Resultado determinístico pelo motor versão {preview?.versao_motor ?? '—'}</p></div><Scale size={20} className="text-blue-600" /></div>
            {!preview ? <div className="p-8 text-center text-sm text-slate-500"><div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-300"><Calculator size={20} /></div>Preencha os parâmetros e calcule a prévia.</div> : <div className="space-y-4 p-5">
              <div className="rounded-xl bg-blue-50 p-4 dark:bg-blue-950/30"><p className="text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300">{typeOptions.find((option) => option.value === preview.tipo)?.label}</p><p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{result?.data_fatal ?? money(result?.valor_centavos)}</p>{memory && <p className="mt-1 break-all font-mono text-[10px] text-slate-500">SHA-256 · {memory.snapshot_sha256}</p>}</div>
              {memory && <div className="kea-calculation-saved rounded-lg border p-3 text-xs">Memória salva · {memory.id} · motor {memory.versao_motor}</div>}
              {result?.premissas?.length ? <div className="kea-calculation-assumptions rounded-xl border p-3"><p className="mb-2 flex items-center gap-1.5 text-xs font-bold"><Info size={14} /> Premissas consideradas</p><ul className="list-disc space-y-1 pl-5 text-xs">{result.premissas.map((assumption, index) => <li key={index}>{assumption}</li>)}</ul></div> : null}
              {outputRows.length > 0 && <div className="max-h-80 overflow-auto rounded-xl border border-slate-200 dark:border-slate-700"><table className="w-full text-left text-xs"><thead className="sticky top-0 bg-slate-50 text-slate-500 dark:bg-slate-800"><tr><th className="px-3 py-2">Linha / competência</th><th className="px-3 py-2 text-right">Valor / composição</th></tr></thead><tbody className="divide-y divide-slate-100 dark:divide-slate-800">{outputRows.map((row, index) => <tr key={index}><td className="max-w-[220px] px-3 py-2 text-slate-700 dark:text-slate-200">{String(row.competencia ?? row.descricao ?? row.data ?? `Linha ${index + 1}`)}{row.motivo ? <span className="block text-[10px] text-slate-500">{String(row.motivo)}</span> : null}</td><td className="whitespace-nowrap px-3 py-2 text-right font-medium text-slate-700 dark:text-slate-200">{formatLineValue(row)}</td></tr>)}</tbody></table></div>}
              <div className="flex flex-wrap gap-2"><SmallAction icon={<Download size={14} />} onClick={() => downloadSnapshot(memory ?? preview, `memoria-calculo-${memory?.id ?? 'previa'}.json`)}>Exportar JSON</SmallAction><SmallAction icon={<Copy size={14} />} onClick={() => { const summary = `${titulo}\nResultado: ${result?.data_fatal ?? money(result?.valor_centavos)}\nPremissas: ${(result?.premissas ?? []).join('; ')}${tipo === 'VERBAS_TRABALHISTAS' ? `\nVariáveis:\n${resumoVariaveisTrabalhistas(trab).join('\n')}` : ''}`; navigator.clipboard.writeText(summary).then(() => toast.success('Resumo copiado para usar em peça ou relatório.')).catch(() => toast.error('Não foi possível copiar o resumo.')) }}>Copiar resumo</SmallAction>{tipo === 'PRAZOS_PROCESSUAIS' && result?.data_fatal && memory && processId && <SmallAction icon={<Send size={14} />} disabled={sendDeadline.isPending} onClick={() => sendDeadline.mutate({ processoId: processId, titulo: titulo.slice(0, 255), descricao: `Prazo calculado pelo motor ${memory.versao_motor}. Premissas: ${(result.premissas ?? []).join('; ')}. Memória: ${memory.id}`, dataVencimento: result.data_fatal! })}>Enviar ao calendário</SmallAction>}{tipo === 'HONORARIOS' && typeof result?.valor_centavos === 'number' && memory && selectedProcess && <SmallAction icon={<BadgeDollarSign size={14} />} disabled={addFeeToFinance.isPending} onClick={() => addFeeToFinance.mutate({ processoId: selectedProcess.id, clienteId: selectedProcess.clienteId, descricao: `Previsão: ${titulo} · memória ${memory.id}`, valorCentavos: result.valor_centavos!, dataVencimento })}>Registrar no Financeiro</SmallAction>}</div>
            </div>}
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900"><div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-4 dark:border-slate-800"><div className="flex items-center gap-2"><History size={16} className="text-slate-500" /><h2 className="text-sm font-bold text-slate-800 dark:text-white">Memórias recentes</h2></div>{selectedMemories.length >= 2 && <button type="button" disabled={consolidate.isPending} onClick={() => consolidate.mutate()} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{consolidate.isPending ? 'Consolidando…' : `Consolidar ${selectedMemories.length} memórias`}</button>}</div>{historyQuery.isLoading ? <p className="p-4 text-sm text-slate-500">Carregando memórias…</p> : history.length === 0 ? <p className="p-4 text-sm text-slate-500">Nenhuma memória salva para este filtro.</p> : <div className="max-h-56 divide-y divide-slate-100 overflow-auto dark:divide-slate-800">{history.slice(0, 8).map((item) => <div key={item.id} className="flex items-center gap-2 px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/50"><input type="checkbox" aria-label={`Selecionar ${item.titulo} para consolidação`} title={typeof item.valor_centavos === 'number' ? 'Selecionar para consolidar' : 'Memórias de prazo não têm valor monetário'} disabled={typeof item.valor_centavos !== 'number'} checked={selectedMemories.includes(item.id)} onChange={(event) => setSelectedMemories((current) => event.target.checked ? [...current, item.id] : current.filter((id) => id !== item.id))} /><button onClick={() => { setMemory(item); setPreview({ versao_motor: item.versao_motor, tipo: item.tipo, parametros_snapshot: item.parametros, tabela_snapshot: item.tabela_parametros, resultado: item.resultado }) }} className="flex min-w-0 flex-1 items-center justify-between gap-3 py-1 text-left"><span className="min-w-0"><strong className="block truncate text-xs text-slate-700 dark:text-slate-200">{item.titulo}</strong><span className="mt-1 block text-[10px] text-slate-500">{typeOptions.find((option) => option.value === item.tipo)?.label ?? 'Liquidação consolidada'} · {new Date(item.criado_em).toLocaleDateString('pt-BR')}</span></span><span className="whitespace-nowrap text-xs font-semibold text-slate-700 dark:text-slate-200">{item.resultado.data_fatal ?? money(item.valor_centavos)}</span></button></div>)}</div>}<p className="px-4 pb-3 text-[10px] text-slate-500">A consolidação soma memórias monetárias do mesmo processo; confirme se não há verbas duplicadas.</p></section>
          <p className="flex items-start gap-2 px-1 text-xs leading-5 text-slate-500"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-600" />As memórias guardam entradas, tabela/parâmetros, versão do motor e hash. Confira calendário, índices e critérios com o responsável técnico antes de usar o resultado.</p>
        </div>
      </section>
    </div>
  </div>
}

const inputClass = 'mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-blue-950'
function TrabalhistaVariaveisForm({ value, onChange, erros, onGenerate }: { value: VariaveisTrabalhistas; onChange: (next: VariaveisTrabalhistas) => void; erros: string[]; onGenerate: () => void }) {
  const set = (key: 'salario' | 'horasMes' | 'diasSaldo' | 'mesesDecimo' | 'mesesFerias' | 'mesesFgts' | 'diasAvisoPrevio' | 'horasExtras' | 'percentualHorasExtras' | 'horasNoturnas' | 'percentualNoturno' | 'percentualInsalubridade', raw: string) => {
    const number = Number(raw.replace(',', '.'))
    onChange({ ...value, [key]: Number.isFinite(number) ? number : 0 })
  }
  return <div className="space-y-4 rounded-xl border border-slate-100 p-4 dark:border-slate-800">
    <p className="text-xs leading-5 text-slate-500">Variáveis do contrato e da rescisão. Cada valor vira uma rubrica com fórmula explícita (salário × fração × adicional). Reflexos, médias, prescrição, INSS e IRRF não são calculados.</p>
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Salário-base (R$)"><input type="number" min="0" step="0.01" value={value.salario} onChange={(event) => set('salario', event.target.value)} className={inputClass} /></Field>
      <Field label="Horas mensais de referência"><input type="number" min="1" max="400" value={value.horasMes} onChange={(event) => set('horasMes', event.target.value)} className={inputClass} /></Field>
      <Field label="Saldo de salário (dias trabalhados no mês)"><input type="number" min="0" max="30" value={value.diasSaldo} onChange={(event) => set('diasSaldo', event.target.value)} className={inputClass} /></Field>
      <Field label="13º proporcional (meses/12)"><input type="number" min="0" max="12" value={value.mesesDecimo} onChange={(event) => set('mesesDecimo', event.target.value)} className={inputClass} /></Field>
      <Field label="Férias proporcionais (meses/12)"><input type="number" min="0" max="12" value={value.mesesFerias} onChange={(event) => set('mesesFerias', event.target.value)} className={inputClass} /></Field>
      <Field label="FGTS não depositado (meses)"><input type="number" min="0" max="600" value={value.mesesFgts} onChange={(event) => set('mesesFgts', event.target.value)} className={inputClass} /></Field>
      <Field label="Aviso prévio indenizado (dias)"><input type="number" min="0" max="90" value={value.diasAvisoPrevio} onChange={(event) => set('diasAvisoPrevio', event.target.value)} className={inputClass} /></Field>
      <Field label="Horas extras no período"><input type="number" min="0" step="0.5" value={value.horasExtras} onChange={(event) => set('horasExtras', event.target.value)} className={inputClass} /></Field>
      <Field label="Adicional de horas extras (%)"><input type="number" min="0" step="1" value={value.percentualHorasExtras} onChange={(event) => set('percentualHorasExtras', event.target.value)} className={inputClass} /></Field>
      <Field label="Horas noturnas no período"><input type="number" min="0" step="0.5" value={value.horasNoturnas} onChange={(event) => set('horasNoturnas', event.target.value)} className={inputClass} /></Field>
      <Field label="Adicional noturno (%)"><input type="number" min="0" step="1" value={value.percentualNoturno} onChange={(event) => set('percentualNoturno', event.target.value)} className={inputClass} /></Field>
      <Field label="Insalubridade (grau)"><select value={String(value.percentualInsalubridade)} onChange={(event) => set('percentualInsalubridade', event.target.value)} className={inputClass}><option value="0">Não se aplica</option><option value="10">10% (mínimo)</option><option value="20">20% (médio)</option><option value="40">40% (máximo)</option></select></Field>
    </div>
    <div className="flex flex-wrap gap-5 text-sm text-slate-600 dark:text-slate-300">
      <label className="flex items-center gap-2"><input type="checkbox" checked={value.multaFgts} onChange={(event) => onChange({ ...value, multaFgts: event.target.checked })} />Multa de 40% do FGTS</label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={value.percentualPericulosidade > 0} onChange={(event) => onChange({ ...value, percentualPericulosidade: event.target.checked ? 30 : 0 })} />Periculosidade (30%)</label>
    </div>
    {erros.length > 0 && <ul className="list-disc space-y-1 pl-5 text-xs text-red-600 dark:text-red-400">{erros.map((erro) => <li key={erro}>{erro}</li>)}</ul>}
    <div><Button onClick={onGenerate} disabled={erros.length > 0} icon={<Check size={15} />}>Gerar rubricas pelas variáveis</Button></div>
  </div>
}
function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">{label}{children}</label> }
function SummaryCard({ icon, label, value, tone }: { icon: ReactNode; label: string; value: string; tone: string }) { const styles: Record<string, string> = { blue: 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300', green: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300', navy: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' }; return <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900"><div className="flex items-center gap-3"><span className={`grid h-10 w-10 place-items-center rounded-xl ${styles[tone]}`}>{icon}</span><div><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-0.5 text-lg font-bold text-slate-800 dark:text-white">{value}</p></div></div></div> }
function SmallAction({ icon, children, onClick, disabled = false }: { icon: ReactNode; children: ReactNode; onClick: () => void; disabled?: boolean }) { return <button type="button" disabled={disabled} onClick={onClick} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">{icon}{children}</button> }
function errorMessage(error: unknown) { if (typeof error === 'object' && error !== null && 'response' in error) { const response = (error as { response?: { data?: { detail?: string } } }).response; return response?.data?.detail ?? 'Não foi possível calcular com os parâmetros informados.' } return error instanceof Error ? error.message : 'Não foi possível calcular com os parâmetros informados.' }
function formatLineValue(row: Record<string, unknown>) {
  if (typeof row.situacao === 'string') return row.situacao
  if (typeof row.total_competencia_centavos === 'number') return `${money(row.total_competencia_centavos)} · correção ${money(Number(row.correcao_centavos ?? 0))} · juros ${money(Number(row.juros_periodo_centavos ?? 0))}`
  if (typeof row.valor_final_centavos === 'number') return money(row.valor_final_centavos)
  if (typeof row.valor_centavos === 'number') return money(row.valor_centavos)
  return '—'
}
