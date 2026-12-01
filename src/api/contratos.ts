import { api } from './client'

export type ContractStatus = 'rascunho' | 'aguardando_assinaturas' | 'assinado' | 'expirado' | 'cancelado'
export type ContractKind = 'CONTRATO_HONORARIOS' | 'PROCURACAO' | 'TERMO_ADESAO' | 'ADITIVO' | 'OUTROS'

export interface ContractRecord {
  id: string
  title: string
  kind: ContractKind
  status: ContractStatus
  client_id: string
  client_name: string
  version: number
  created_at: string
  expires_at?: string | null
  signers: Array<{ name: string; role: string; status: string }>
}

export interface ContractDraft {
  title: string
  kind: ContractKind
  client_id: string
  content: string
  expiration_days: number
  signers: Array<{ name: string; email: string; role: 'OUTORGANTE_CLIENTE' | 'ADVOGADO' | 'TESTEMUNHA' | 'REPRESENTANTE_LEGAL'; order_index: number }>
}

const root = '/v1/lex/contratos'
export const contratosApi = {
  list: async () => (await api.get<ContractRecord[]>(root)).data,
  create: async (data: ContractDraft, idempotencyKey: string) => (await api.post<ContractRecord>(root, data, { headers: { 'Idempotency-Key': idempotencyKey } })).data,
  send: async (id: string) => (await api.post(`${root}/${id}/send`)).data,
}
