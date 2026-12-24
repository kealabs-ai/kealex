// Modelo da resposta do DataJud (API pública do CNJ), conforme retornada pelo endpoint
// POST /v1/lex/usuarios/consultas/datajud (formato Elasticsearch: hits.hits[]._source).

export type DatajudNomeCodigo = { codigo?: number | string; nome?: string }

export type DatajudComplementoTabelado = {
  codigo?: number
  nome?: string
  descricao?: string
  valor?: number | string
}

export type DatajudMovement = {
  codigo?: number
  nome?: string
  // ISO 8601 em UTC, ex.: "2026-08-25T12:21:48.000Z"
  dataHora?: string
  complementosTabelados?: DatajudComplementoTabelado[]
  complementos?: string[]
  orgaoJulgador?: DatajudNomeCodigo
}

export type DatajudProcess = {
  id?: string
  tribunal?: string
  // G1 = 1º grau, G2 = 2º grau; superiores podem vir com outro código.
  grau?: string
  numeroProcesso?: string
  // Formato compacto AAAAMMDDHHMMSS, ex.: "20260818161107" (horário local do tribunal).
  dataAjuizamento?: string
  nivelSigilo?: number
  orgaoJulgador?: DatajudNomeCodigo & { codigoMunicipioIBGE?: number | null }
  classe?: DatajudNomeCodigo
  sistema?: DatajudNomeCodigo
  formato?: DatajudNomeCodigo
  dataHoraUltimaAtualizacao?: string
  movimentos?: DatajudMovement[]
  assuntos?: DatajudNomeCodigo[]
}

export type DatajudHit = { _index?: string; _id?: string; _score?: number; _source?: DatajudProcess }

export type DatajudResponse = {
  took?: number
  timed_out?: boolean
  hits?: { total?: { value?: number; relation?: string }; hits?: DatajudHit[] }
}

// Retorna todos os processos encontrados, na ordem devolvida pela API.
// Um mesmo número pode aparecer em mais de um grau (ex.: G2 e G1), por isso não se usa só o primeiro.
export function datajudProcessos(response: DatajudResponse | null | undefined): DatajudProcess[] {
  return (response?.hits?.hits ?? [])
    .map((hit) => hit._source)
    .filter((source): source is DatajudProcess => Boolean(source))
}

// Converte "AAAAMMDDHHMMSS" (sem fuso) ou ISO 8601 em Date. Retorna null se não for válido.
export function parseDatajudDate(value?: string | null): Date | null {
  if (!value) return null
  const compact = /^(\d{4})(\d{2})(\d{2})(\d{2})?(\d{2})?(\d{2})?$/.exec(value.trim())
  if (compact) {
    const [, year, month, day, hour = '0', minute = '0', second = '0'] = compact
    const date = new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second))
    return Number.isNaN(date.getTime()) ? null : date
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDatajudDate(value?: string | null, includeTime = false): string {
  const date = parseDatajudDate(value)
  if (!date) return 'Não informado'
  return new Intl.DateTimeFormat('pt-BR', includeTime
    ? { dateStyle: 'long', timeStyle: 'short' }
    : { dateStyle: 'long' },
  ).format(date)
}

export function movementTime(movement: DatajudMovement): number {
  return parseDatajudDate(movement.dataHora)?.getTime() ?? 0
}

export function grauLabel(grau?: string | null): string {
  if (!grau) return 'Grau não informado'
  const normalized = grau.trim().toUpperCase()
  if (normalized === 'G1') return '1º grau'
  if (normalized === 'G2') return '2º grau'
  return grau
}

// Transforma o complemento tabelado em texto legível: "tipo_de_conclusao" + "para decisão" → "Tipo de conclusao: para decisão".
export function complementoTexto(item: DatajudComplementoTabelado): string {
  const rotulo = item.descricao
    ? item.descricao.replace(/_/g, ' ').replace(/^./, (letter) => letter.toUpperCase())
    : ''
  const valor = item.nome ?? (item.valor !== undefined ? String(item.valor) : '')
  return [rotulo, valor].filter(Boolean).join(': ')
}

export function nivelSigiloLabel(nivel?: number): string {
  return nivel === undefined || nivel === 0 ? 'Público' : `Restrito (nível ${nivel})`
}
