import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, CalendarDays, CircleAlert, ExternalLink, Gavel, LoaderCircle, Search, ShieldCheck } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { TopBar } from '../components/TopBar'
import { PageBanner } from '../components/PageBanner'
import { useAuth } from '../context/useAuth'
import { usuariosApi } from '../api/usuarios'
import { safeApiErrorMessage } from '../utils/safeApiErrorMessage'
import { complementoTexto, datajudProcessos, formatDatajudDate, grauLabel, movementTime, nivelSigiloLabel, type DatajudMovement, type DatajudProcess, type DatajudResponse } from '../utils/datajud'

const tribunaisSuperiores = [
  { alias: 'stj', sigla: 'STJ', nome: 'Superior Tribunal de Justiça' },
  { alias: 'tst', sigla: 'TST', nome: 'Tribunal Superior do Trabalho' },
  { alias: 'tse', sigla: 'TSE', nome: 'Tribunal Superior Eleitoral' },
  { alias: 'stm', sigla: 'STM', nome: 'Superior Tribunal Militar' },
] as const

const tribunaisFederais = Array.from({ length: 6 }, (_, index) => {
  const regiao = index + 1
  return { alias: `trf${regiao}`, sigla: `TRF${regiao}`, nome: `Tribunal Regional Federal da ${regiao}ª Região` }
})

const tribunaisTrabalho = Array.from({ length: 24 }, (_, index) => {
  const regiao = index + 1
  return { alias: `trt${regiao}`, sigla: `TRT${regiao}`, nome: `Tribunal Regional do Trabalho da ${regiao}ª Região` }
})

const tribunaisEleitorais = [
  ['ac', 'Acre'], ['al', 'Alagoas'], ['am', 'Amazonas'], ['ap', 'Amapá'], ['ba', 'Bahia'],
  ['ce', 'Ceará'], ['dft', 'Distrito Federal e Territórios'], ['es', 'Espírito Santo'], ['go', 'Goiás'],
  ['ma', 'Maranhão'], ['mg', 'Minas Gerais'], ['ms', 'Mato Grosso do Sul'], ['mt', 'Mato Grosso'],
  ['pa', 'Pará'], ['pb', 'Paraíba'], ['pe', 'Pernambuco'], ['pi', 'Piauí'], ['pr', 'Paraná'],
  ['rj', 'Rio de Janeiro'], ['rn', 'Rio Grande do Norte'], ['ro', 'Rondônia'], ['rr', 'Roraima'],
  ['rs', 'Rio Grande do Sul'], ['sc', 'Santa Catarina'], ['se', 'Sergipe'], ['sp', 'São Paulo'],
  ['to', 'Tocantins'],
].map(([uf, nome]) => ({ alias: `tre-${uf}`, sigla: `TRE-${uf.toUpperCase()}`, nome: `Tribunal Regional Eleitoral de ${nome}` }))

const tribunaisMilitares = [
  { alias: 'tjmmg', sigla: 'TJMMG', nome: 'Tribunal de Justiça Militar de Minas Gerais' },
  { alias: 'tjmrs', sigla: 'TJMRS', nome: 'Tribunal de Justiça Militar do Rio Grande do Sul' },
  { alias: 'tjmsp', sigla: 'TJMSP', nome: 'Tribunal de Justiça Militar de São Paulo' },
]

const tribunaisEstaduais = [
  { alias: 'tjac', sigla: 'TJAC', nome: 'Tribunal de Justiça do Acre' },
  { alias: 'tjal', sigla: 'TJAL', nome: 'Tribunal de Justiça de Alagoas' },
  { alias: 'tjam', sigla: 'TJAM', nome: 'Tribunal de Justiça do Amazonas' },
  { alias: 'tjap', sigla: 'TJAP', nome: 'Tribunal de Justiça do Amapá' },
  { alias: 'tjba', sigla: 'TJBA', nome: 'Tribunal de Justiça da Bahia' },
  { alias: 'tjce', sigla: 'TJCE', nome: 'Tribunal de Justiça do Ceará' },
  { alias: 'tjdft', sigla: 'TJDFT', nome: 'Tribunal de Justiça do Distrito Federal e Territórios' },
  { alias: 'tjes', sigla: 'TJES', nome: 'Tribunal de Justiça do Espírito Santo' },
  { alias: 'tjgo', sigla: 'TJGO', nome: 'Tribunal de Justiça de Goiás' },
  { alias: 'tjma', sigla: 'TJMA', nome: 'Tribunal de Justiça do Maranhão' },
  { alias: 'tjmg', sigla: 'TJMG', nome: 'Tribunal de Justiça de Minas Gerais' },
  { alias: 'tjms', sigla: 'TJMS', nome: 'Tribunal de Justiça de Mato Grosso do Sul' },
  { alias: 'tjmt', sigla: 'TJMT', nome: 'Tribunal de Justiça de Mato Grosso' },
  { alias: 'tjpa', sigla: 'TJPA', nome: 'Tribunal de Justiça do Pará' },
  { alias: 'tjpb', sigla: 'TJPB', nome: 'Tribunal de Justiça da Paraíba' },
  { alias: 'tjpe', sigla: 'TJPE', nome: 'Tribunal de Justiça de Pernambuco' },
  { alias: 'tjpi', sigla: 'TJPI', nome: 'Tribunal de Justiça do Piauí' },
  { alias: 'tjpr', sigla: 'TJPR', nome: 'Tribunal de Justiça do Paraná' },
  { alias: 'tjrj', sigla: 'TJRJ', nome: 'Tribunal de Justiça do Rio de Janeiro' },
  { alias: 'tjrn', sigla: 'TJRN', nome: 'Tribunal de Justiça do Rio Grande do Norte' },
  { alias: 'tjro', sigla: 'TJRO', nome: 'Tribunal de Justiça de Rondônia' },
  { alias: 'tjrr', sigla: 'TJRR', nome: 'Tribunal de Justiça de Roraima' },
  { alias: 'tjrs', sigla: 'TJRS', nome: 'Tribunal de Justiça do Rio Grande do Sul' },
  { alias: 'tjsc', sigla: 'TJSC', nome: 'Tribunal de Justiça de Santa Catarina' },
  { alias: 'tjse', sigla: 'TJSE', nome: 'Tribunal de Justiça de Sergipe' },
  { alias: 'tjsp', sigla: 'TJSP', nome: 'Tribunal de Justiça de São Paulo' },
  { alias: 'tjto', sigla: 'TJTO', nome: 'Tribunal de Justiça do Tocantins' },
] as const

type ConsultaRamo = 'superiores' | 'estadual' | 'federal' | 'trabalho' | 'eleitoral' | 'militar'


function formatProcessNumber(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 20)
  if (digits.length <= 7) return digits
  if (digits.length <= 9) return `${digits.slice(0, 7)}-${digits.slice(7)}`
  if (digits.length <= 13) return `${digits.slice(0, 7)}-${digits.slice(7, 9)}.${digits.slice(9)}`
  if (digits.length <= 14) return `${digits.slice(0, 7)}-${digits.slice(7, 9)}.${digits.slice(9, 13)}.${digits.slice(13)}`
  if (digits.length <= 16) return `${digits.slice(0, 7)}-${digits.slice(7, 9)}.${digits.slice(9, 13)}.${digits.slice(13, 14)}.${digits.slice(14)}`
  return `${digits.slice(0, 7)}-${digits.slice(7, 9)}.${digits.slice(9, 13)}.${digits.slice(13, 14)}.${digits.slice(14, 16)}.${digits.slice(16)}`
}

function formatDate(value?: string, includeTime = false) {
  return formatDatajudDate(value, includeTime)
}

export function ConsultaTribunaisSuperioresPage() {
  return <ConsultaDataJudPage ramo="superiores" />
}

export function ConsultaJusticaEstadualPage() {
  return <ConsultaDataJudPage ramo="estadual" />
}

export function ConsultaJusticaFederalPage() {
  return <ConsultaDataJudPage ramo="federal" />
}

export function ConsultaJusticaTrabalhoPage() {
  return <ConsultaDataJudPage ramo="trabalho" />
}

export function ConsultaJusticaEleitoralPage() {
  return <ConsultaDataJudPage ramo="eleitoral" />
}

export function ConsultaJusticaMilitarPage() {
  return <ConsultaDataJudPage ramo="militar" />
}

function ConsultaDataJudPage({ ramo }: { ramo: ConsultaRamo }) {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  const [numeroProcesso, setNumeroProcesso] = useState(searchParams.get('numero') ?? '')
  const config = {
    superiores: { options: tribunaisSuperiores, orgao: 'Tribunais Superiores', title: 'Tribunais Superiores', initial: 'stj', description: 'Pesquise pelo número CNJ em um dos tribunais superiores disponíveis na API Pública do DataJud.' },
    estadual: { options: tribunaisEstaduais, orgao: 'Justiça Estadual', title: 'Justiça Estadual', initial: 'tjac', description: 'Pesquise pelo número CNJ em um dos tribunais estaduais disponíveis na API Pública do DataJud.' },
    federal: { options: tribunaisFederais, orgao: 'Justiça Federal', title: 'Justiça Federal', initial: 'trf1', description: 'Pesquise pelo número CNJ em um dos Tribunais Regionais Federais disponíveis na API Pública do DataJud.' },
    trabalho: { options: tribunaisTrabalho, orgao: 'Justiça do Trabalho', title: 'Justiça do Trabalho', initial: 'trt1', description: 'Pesquise pelo número CNJ em um dos Tribunais Regionais do Trabalho disponíveis na API Pública do DataJud.' },
    eleitoral: { options: tribunaisEleitorais, orgao: 'Justiça Eleitoral', title: 'Justiça Eleitoral', initial: 'tre-ac', description: 'Pesquise pelo número CNJ em um dos Tribunais Regionais Eleitorais disponíveis na API Pública do DataJud.' },
    militar: { options: tribunaisMilitares, orgao: 'Justiça Militar', title: 'Justiça Militar', initial: 'tjmmg', description: 'Pesquise pelo número CNJ nos tribunais militares estaduais disponíveis na API Pública do DataJud.' },
  }[ramo]
  const tribunalOptions = config.options
  const chaveOrgao = config.orgao
  const pageTitle = config.title
  const tribunalInicial = searchParams.get('tribunal')
  const [tribunal, setTribunal] = useState(tribunalOptions.some((item) => item.alias === tribunalInicial) ? tribunalInicial! : config.initial)
  // Um mesmo número pode trazer mais de um grau (ex.: 2º e 1º grau); o usuário escolhe qual detalhar.
  const [resultados, setResultados] = useState<DatajudProcess[]>([])
  const [grauIndex, setGrauIndex] = useState(0)
  const processo: DatajudProcess | null = resultados[grauIndex] ?? null
  const [errorMessage, setErrorMessage] = useState('')
  const [searchedNumber, setSearchedNumber] = useState('')
  const [isSearching, setIsSearching] = useState(false)
  const [movementOrder, setMovementOrder] = useState<'recentes' | 'antigas'>('recentes')
  const [movementFilter, setMovementFilter] = useState('')

  const { data: publicKeys = [], isLoading: loadingKey } = useQuery({
    queryKey: ['public-keys', user?.id],
    queryFn: usuariosApi.listarChavesPublicas,
    enabled: Boolean(user),
  })

  const publicKey = publicKeys.find((item) => item.orgao.trim().toLocaleLowerCase('pt-BR') === chaveOrgao.toLocaleLowerCase('pt-BR'))?.chavePublica
  const selectedTribunal = tribunalOptions.find((item) => item.alias === tribunal) ?? tribunalOptions[0]
  // Histórico completo, sempre em ordem cronológica; a ordem de exibição e o filtro são aplicados depois.
  const sortedMovements = [...(processo?.movimentos ?? [])].sort((a, b) => movementTime(a) - movementTime(b))
  const latestMovement = sortedMovements[sortedMovements.length - 1]
  const firstMovement = sortedMovements[0]
  const term = movementFilter.trim().toLowerCase()
  const movements = (movementOrder === 'recentes' ? [...sortedMovements].reverse() : sortedMovements).filter((movement) => {
    if (!term) return true
    const haystack = [movement.nome, ...(movement.complementos ?? []), ...(movement.complementosTabelados ?? []).map((item) => [item.nome, item.valor, item.descricao].filter(Boolean).join(' '))].filter(Boolean).join(' ').toLowerCase()
    return haystack.includes(term)
  })
  // Resumo dos tipos de movimentação mais frequentes, para dar visão geral do histórico.
  const tiposFrequentes = Object.entries(sortedMovements.reduce<Record<string, number>>((acc, movement) => {
    const nome = movement.nome ?? 'Movimentação processual'
    acc[nome] = (acc[nome] ?? 0) + 1
    return acc
  }, {})).sort((a, b) => b[1] - a[1]).slice(0, 8)
  const movementGroups = movements.reduce<{ key: string; label: string; items: DatajudMovement[] }[]>((groups, movement) => {
    const date = movement.dataHora ? new Date(movement.dataHora) : null
    const valid = Boolean(date && !Number.isNaN(date.getTime()))
    const key = valid && date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` : 'sem-data'
    let group = groups.find((item) => item.key === key)
    if (!group) {
      group = { key, label: valid && date ? new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(date) : 'Sem data', items: [] }
      groups.push(group)
    }
    group.items.push(movement)
    return groups
  }, [])

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setResultados([])
    setGrauIndex(0)
    setErrorMessage('')

    const digits = numeroProcesso.replace(/\D/g, '')
    if (digits.length !== 20) {
      setErrorMessage('Informe o número CNJ completo, com 20 dígitos.')
      return
    }
    if (!publicKey?.trim()) {
      setErrorMessage(`Cadastre sua chave pública do DataJud para ${chaveOrgao} na página Perfil antes de consultar.`)
      return
    }

    setIsSearching(true)
    setSearchedNumber(digits)
    try {
      const result: DatajudResponse = await usuariosApi.consultarProcessoDataJud({
        tribunal: selectedTribunal.alias,
        numeroProcesso: digits,
      })
      const encontrados = datajudProcessos(result)
      if (encontrados.length === 0) {
        setErrorMessage('Nenhum processo público foi localizado nesse tribunal com o número informado.')
        return
      }
      setResultados(encontrados)
    } catch (error) {
      setErrorMessage(safeApiErrorMessage(error, 'Não foi possível consultar o DataJud agora.'))
    } finally {
      setIsSearching(false)
    }
  }

  return (
    <div className="flex h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <TopBar title="" hideModuleBar hideUserMenu />
      <main className="flex-1 overflow-y-auto p-5 sm:p-8">
        <div className="mx-auto max-w-6xl space-y-6">
          <Link to="/integracao-orgaos" className="inline-flex items-center gap-2 text-sm font-semibold text-[#087E96] transition hover:text-[#065F73] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087E96]/40">
            <ArrowLeft size={16} /> Voltar para Integração com Órgãos
          </Link>

          <PageBanner
            section="Integrações"
            title={pageTitle}
            description={config.description}
          />

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-7">
            <div className="mb-5 flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#087E96]/10 text-[#087E96] dark:bg-[#20B987]/15 dark:text-[#20B987]"><Search size={20} /></span>
              <div>
                <h2 className="text-lg font-bold text-[#102B46] dark:text-white">Consultar processo</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{config.description}</p>
              </div>
            </div>

            <form onSubmit={handleSearch} className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,0.85fr)_auto] lg:items-end">
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200">Número do processo (CNJ)</span>
                <input
                  inputMode="numeric"
                  autoComplete="off"
                  value={numeroProcesso}
                  onChange={(event) => setNumeroProcesso(formatProcessNumber(event.target.value))}
                  placeholder="0000000-00.0000.0.00.0000"
                  aria-label="Número do processo no padrão CNJ"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium tracking-wide text-slate-900 outline-none transition focus:border-[#087E96] focus:ring-4 focus:ring-[#087E96]/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200">Tribunal</span>
                <select value={tribunal} onChange={(event) => setTribunal(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-900 outline-none transition focus:border-[#087E96] focus:ring-4 focus:ring-[#087E96]/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white">
                  {tribunalOptions.map((item) => <option key={item.alias} value={item.alias}>{item.sigla} · {item.nome}</option>)}
                </select>
              </label>
              <button type="submit" disabled={isSearching || loadingKey} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#102B46] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0B2035] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#087E96]/25 disabled:cursor-not-allowed disabled:opacity-60">
                {isSearching ? <LoaderCircle size={17} className="animate-spin" /> : <Search size={17} />}
                {isSearching ? 'Consultando…' : 'Consultar processo'}
              </button>
            </form>

            <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck size={14} className="text-[#087E96] dark:text-[#20B987]" />
              {loadingKey ? 'Verificando chave pública cadastrada…' : publicKey ? 'Usando a chave pública do DataJud cadastrada no seu perfil.' : <>Nenhuma chave configurada. <Link to="/perfil" className="font-semibold text-[#087E96] underline underline-offset-2">Cadastrar chave no perfil</Link></>}
              <span className="inline-flex items-center gap-1 lg:ml-auto">Dados públicos do CNJ <a href="https://datajud-wiki.cnj.jus.br/api-publica/termo-uso/" target="_blank" rel="noreferrer" aria-label="Abrir termo de uso do DataJud em nova aba" className="font-semibold text-[#087E96] underline underline-offset-2">Termo de uso <ExternalLink size={12} /></a></span>
            </div>
          </section>

          {isSearching && <p role="status" className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">Consultando o DataJud. A resposta pode levar até 1 minuto; aguarde sem fechar a página.</p>}
          {errorMessage && (
            <div role="alert" className="flex items-start gap-3 rounded-xl border border-[#F96313]/25 bg-[#FFF7ED] px-4 py-3 text-sm text-[#102B46] dark:border-[#F96313]/25 dark:bg-[#FFF7ED] dark:text-[#102B46]">
              <CircleAlert size={18} className="mt-0.5 shrink-0 text-[#F96313]" />
              <p className="font-medium leading-6">{errorMessage}</p>
            </div>
          )}

          {resultados.length > 1 && (
            <div role="group" aria-label="Grau do processo" className="flex flex-wrap gap-2">
              {resultados.map((item, index) => (
                <button key={`${item.id ?? item.grau}-${index}`} type="button" aria-pressed={grauIndex === index} onClick={() => setGrauIndex(index)} className={`rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${grauIndex === index ? 'border-[#087E96] bg-[#087E96] text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-[#087E96] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'}`}>
                  {grauLabel(item.grau)}
                  <span className="ml-2 text-xs font-normal opacity-80">{item.movimentos?.length ?? 0} mov.</span>
                </button>
              ))}
            </div>
          )}
          {processo && (
            <>
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-7">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="flex items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#087E96]/10 text-[#087E96] dark:bg-[#20B987]/15 dark:text-[#20B987]"><Gavel size={20} /></span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#087E96] dark:text-[#20B987]">{processo.tribunal ?? selectedTribunal.sigla} · {grauLabel(processo.grau)}</p>
                      <h2 className="mt-1 break-all font-mono text-lg font-bold text-[#102B46] dark:text-white sm:text-xl">{formatProcessNumber(processo.numeroProcesso ?? searchedNumber)}</h2>
                      <p className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-300">{processo.classe?.nome ?? 'Classe processual não informada'}</p>
                    </div>
                  </div>
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"><ShieldCheck size={14} /> Processo público</span>
                </div>

                <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
                  <InfoItem label="Órgão julgador" value={processo.orgaoJulgador?.nome ?? 'Não informado'} />
                  <InfoItem label="Distribuição" value={formatDate(processo.dataAjuizamento)} />
                  <InfoItem label="Sistema" value={processo.sistema?.nome ?? 'Não informado'} />
                  <InfoItem label="Formato" value={processo.formato?.nome ?? 'Não informado'} />
                  <InfoItem label="Sigilo" value={nivelSigiloLabel(processo.nivelSigilo)} />
                  <InfoItem label="Assunto" value={processo.assuntos?.map((item) => item.nome).filter(Boolean).join(', ') || 'Não informado'} />
                </dl>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-7">
                <div className="mb-6 flex items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#F96313]/10 text-[#F96313]"><CalendarDays size={20} /></span>
                  <div>
                    <h2 className="text-lg font-bold text-[#102B46] dark:text-white">Andamentos do processo</h2>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Movimentações disponibilizadas pelo {processo.tribunal ?? selectedTribunal.sigla} no DataJud.</p>
                  </div>
                </div>
                {sortedMovements.length > 0 && (
                  <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{sortedMovements.length} {sortedMovements.length === 1 ? 'movimentação' : 'movimentações'} · de {formatDate(firstMovement?.dataHora)} até {formatDate(latestMovement?.dataHora)}</p>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <input type="search" value={movementFilter} onChange={(event) => setMovementFilter(event.target.value)} placeholder="Filtrar por texto ou complemento" aria-label="Filtrar movimentações" className="kea-ui-input h-10 w-full rounded-xl border px-3 text-sm sm:w-64" />
                      <div role="group" aria-label="Ordem das movimentações" className="inline-flex shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-950">
                        {([['recentes', 'Mais recentes'], ['antigas', 'Mais antigas']] as const).map(([value, label]) => (
                          <button key={value} type="button" aria-pressed={movementOrder === value} onClick={() => setMovementOrder(value)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${movementOrder === value ? 'bg-white text-[#102B46] shadow-sm dark:bg-slate-800 dark:text-white' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'}`}>{label}</button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
                {sortedMovements.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500 dark:bg-slate-950 dark:text-slate-400">O DataJud não retornou movimentações para este processo.</p>
                ) : movements.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500 dark:bg-slate-950 dark:text-slate-400">Nenhuma movimentação corresponde ao filtro.</p>
                ) : (
                  <div className="space-y-8">
                    <div role="group" className="flex flex-wrap gap-2" aria-label="Tipos de movimentação mais frequentes">
                      {tiposFrequentes.map(([nome, total]) => (
                        <span key={nome} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">
                          {nome}
                          <span className="rounded-full bg-[#087E96]/15 px-1.5 text-[11px] font-bold text-[#087E96] dark:text-[#20B987]">{total}</span>
                        </span>
                      ))}
                    </div>
                    {movementGroups.map((group) => (
                      <section key={group.key} aria-label={`Movimentações de ${group.label}`}>
                        <h3 className="mb-4 flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#087E96] dark:text-[#20B987]">
                          <CalendarDays size={14} aria-hidden="true" />
                          {group.label}
                          <span className="font-medium normal-case tracking-normal text-slate-500 dark:text-slate-400">· {group.items.length} {group.items.length === 1 ? 'movimentação' : 'movimentações'}</span>
                        </h3>
                        <ol className="relative ml-2 border-l-2 border-[#087E96]/20 pl-6 dark:border-[#20B987]/20">
                          {group.items.map((movement) => {
                            const isLatest = movement === latestMovement
                            const orgaoMovimento = movement.orgaoJulgador?.nome
                            const tabelados = movement.complementosTabelados ?? []
                            const complements = [
                              ...(movement.complementos ?? []),
                              ...(movement.complementosTabelados ?? []).map(complementoTexto),
                              ...(orgaoMovimento && orgaoMovimento !== processo?.orgaoJulgador?.nome ? [`Órgão julgador: ${orgaoMovimento}`] : []),
                            ].filter(Boolean)
                            return (
                              <li key={`${movement.codigo ?? 'mov'}-${movement.dataHora ?? ''}-${sortedMovements.indexOf(movement)}`} className="relative pb-7 last:pb-0">
                                <span className={`absolute -left-[calc(1.5rem+5px)] top-1.5 h-3 w-3 rounded-full border-2 border-white dark:border-slate-900 ${isLatest ? 'bg-[#F96313] ring-4 ring-[#F96313]/15' : 'bg-[#087E96] dark:bg-[#20B987]'}`} />
                                <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                                  <h4 className={`text-sm font-semibold ${isLatest ? 'text-[#102B46] dark:text-white' : 'text-slate-700 dark:text-slate-200'}`}>{movement.nome ?? 'Movimentação processual'}{isLatest && <span className="ml-2 rounded-full bg-[#F96313]/10 px-2 py-0.5 text-[11px] font-bold text-[#F96313]">Mais recente</span>}</h4>
                                  <time className="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">{formatDate(movement.dataHora, true)}</time>
                                </div>
                                {complements.length > 0 && <ul className="mt-2 space-y-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{complements.map((item, itemIndex) => <li key={`${itemIndex}-${item}`}>{item}</li>)}</ul>}
                                <details className="group mt-3">
                                  <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs font-semibold text-[#087E96] hover:underline dark:text-[#20B987]">Ver detalhes da movimentação</summary>
                                  <dl className="mt-3 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-700 dark:bg-slate-950 sm:grid-cols-2">
                                    <div><dt className="font-medium text-slate-500 dark:text-slate-400">Código da movimentação</dt><dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100">{movement.codigo ?? 'Não informado'}</dd></div>
                                    <div><dt className="font-medium text-slate-500 dark:text-slate-400">Data e hora</dt><dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100">{formatDate(movement.dataHora, true)}</dd></div>
                                    <div className="sm:col-span-2"><dt className="font-medium text-slate-500 dark:text-slate-400">Órgão julgador</dt><dd className="mt-0.5 font-semibold text-slate-800 dark:text-slate-100">{movement.orgaoJulgador?.nome ?? 'Não informado'}{movement.orgaoJulgador?.codigo !== undefined && <span className="ml-2 font-normal text-slate-500 dark:text-slate-400">código {movement.orgaoJulgador.codigo}</span>}</dd></div>
                                    <div className="sm:col-span-2"><dt className="font-medium text-slate-500 dark:text-slate-400">Complementos tabelados</dt>
                                      {tabelados.length === 0 ? <dd className="mt-0.5 text-slate-500 dark:text-slate-400">Nenhum complemento informado.</dd> : (
                                        <dd className="mt-1 overflow-x-auto">
                                          <table className="w-full min-w-[420px] text-left">
                                            <thead className="text-[11px] uppercase text-slate-500 dark:text-slate-400"><tr><th className="py-1 pr-3 font-semibold">Tipo</th><th className="py-1 pr-3 font-semibold">Código</th><th className="py-1 pr-3 font-semibold">Valor</th><th className="py-1 font-semibold">Descrição</th></tr></thead>
                                            <tbody className="text-slate-800 dark:text-slate-100">{tabelados.map((item, itemIndex) => <tr key={`${item.codigo ?? 'c'}-${itemIndex}`} className="border-t border-slate-200 dark:border-slate-800"><td className="py-1.5 pr-3">{item.descricao?.replace(/_/g, ' ') ?? '—'}</td><td className="py-1.5 pr-3">{item.codigo ?? '—'}</td><td className="py-1.5 pr-3">{item.valor ?? '—'}</td><td className="py-1.5">{item.nome ?? '—'}</td></tr>)}</tbody>
                                          </table>
                                        </dd>
                                      )}
                                    </div>
                                  </dl>
                                </details>
                              </li>
                            )
                          })}
                        </ol>
                      </section>
                    ))}
                  </div>
                )}
                {processo.dataHoraUltimaAtualizacao && <p className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">Dados atualizados em {formatDate(processo.dataHoraUltimaAtualizacao, true)} · Fonte: DataJud/CNJ.</p>}
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  )
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="mt-1 break-words text-sm font-semibold text-slate-800 dark:text-slate-100">{value}</dd>
    </div>
  )
}
