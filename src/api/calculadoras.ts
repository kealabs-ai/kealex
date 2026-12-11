import { api } from './client'

export type CalculatorType = 'PRAZOS_PROCESSUAIS' | 'ATUALIZACAO_JUROS' | 'HONORARIOS' | 'LIQUIDACAO_CIVEL' | 'VERBAS_TRABALHISTAS' | 'CALCULO_CONSOLIDADO'
export interface CalculationResult {
  versao_motor: string
  tipo: CalculatorType
  parametros_snapshot: Record<string, unknown>
  tabela_snapshot: Record<string, unknown>
  resultado: { valor_centavos?: number | null; data_fatal?: string; premissas: string[]; linhas: Array<Record<string, unknown>>; [key: string]: unknown }
}
export interface CalculationMemory {
  id: string
  titulo: string
  tipo: CalculatorType
  processo_id?: string | null
  cliente_id?: string | null
  versao_motor: string
  resultado: CalculationResult['resultado']
  snapshot_sha256: string
  criado_em: string
  parametros: Record<string, unknown>
  tabela_parametros: Record<string, unknown>
  valor_centavos?: number | null
}
export interface CalculationRequest {
  tipo: CalculatorType
  titulo: string
  processo_id?: string
  cliente_id?: string
  parametros: Record<string, unknown>
}

const root = '/v1/lex/calculadoras'
export const calculadorasApi = {
  preview: (body: CalculationRequest) => api.post<CalculationResult>(`${root}/preview`, body).then((response) => response.data),
  save: (body: CalculationRequest, idempotencyKey: string) => api.post<CalculationMemory>(`${root}/calculos`, body, { headers: { 'Idempotency-Key': idempotencyKey } }).then((response) => response.data),
  consolidate: (body: { titulo: string; memorias_ids: string[]; processo_id?: string; cliente_id?: string }, idempotencyKey: string) => api.post<CalculationMemory>(`${root}/calculos/consolidar`, body, { headers: { 'Idempotency-Key': idempotencyKey } }).then((response) => response.data),
  list: (processId?: string) => api.get<CalculationMemory[]>(`${root}/calculos`, { params: processId ? { processo_id: processId } : undefined }).then((response) => response.data),
  get: (id: string) => api.get<CalculationMemory>(`${root}/calculos/${id}`).then((response) => response.data),
}
