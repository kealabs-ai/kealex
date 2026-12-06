import { api, getSessionAuthHeaders } from './client'
import type { Processo } from '../types'
import type { Cliente } from '../types'
import { logger } from '../utils/logger'

export type ProcessoMutationInput = Pick<Processo, 'numero' | 'titulo' | 'descricao' | 'clienteId' | 'vara' | 'tribunal'> & {
  status?: Processo['status']
  fases?: string[]
  clientesVinculados?: ProcessoClienteInput[]
}

export const processosApi = {
  list: async (accessToken?: string) => {
    const response = await api.get<Processo[]>('/v1/lex/processos', { headers: getSessionAuthHeaders(accessToken) })
    return response.data
  },
  get: (id: string) => api.post<Processo>('/v1/lex/processos/get', { id }, { headers: getSessionAuthHeaders() }).then((r) => r.data),
  create: (data: ProcessoMutationInput) => api.post<Processo>('/v1/lex/processos', data, { headers: getSessionAuthHeaders() }).then((r) => r.data),
  update: (id: string, data: ProcessoMutationInput) =>
    api.post<Processo>('/v1/lex/processos/update', { id, ...data }, { headers: getSessionAuthHeaders() }).then((r) => r.data),
  remove: (id: string) => api.post('/v1/lex/processos/delete', { id }, { headers: getSessionAuthHeaders() }).then((r) => r.data),
  clients: (processId: string) => api.get<ProcessoClienteVinculado[]>(`/v1/lex/processos/${encodeURIComponent(processId)}/clients`, { headers: getSessionAuthHeaders() }).then((r) => r.data),
  replaceClients: (processId: string, clients: ProcessoClienteInput[]) => api.post<ProcessoClienteVinculado[]>(`/v1/lex/processos/${encodeURIComponent(processId)}/clients`, { clientes: clients }, { headers: getSessionAuthHeaders() }).then((r) => r.data),
  parties: (processId: string) => api.get<ProcessoParte[]>(`/v1/lex/processos/${encodeURIComponent(processId)}/parties`, { headers: getSessionAuthHeaders() }).then((r) => r.data),
  addParty: (processId: string, party: ProcessoParteInput) => api.post<ProcessoParte>(`/v1/lex/processos/${encodeURIComponent(processId)}/parties`, party, { headers: getSessionAuthHeaders() }).then((r) => r.data),
  avancarFase: async (id: string, faseAtual: number) => {
    try {
      const response = await api.post<Processo>('/v1/lex/processos/avancar-fase', { processoId: id, faseAtual }, { headers: getSessionAuthHeaders() })
      return response.data
    } catch (error: unknown) {
      logger.error('process.phase_advance_failed')
      throw error
    }
  }
}

export type ProcessoClienteInput = { clienteId: string; proceduralRole: string; proceduralPole?: string; isPrimary: boolean; notes?: string }
export type ProcessoClienteVinculado = Cliente & { linkId: string; proceduralRole: string; proceduralPole?: string | null; isPrimary: boolean; qualificationSnapshot?: Record<string, unknown> | null; notes?: string | null }
export type ProcessoParteInput = { name: string; personType: 'fisica' | 'juridica'; document?: string; email?: string; phone?: string; address?: string; proceduralRole: string; isUnknown: boolean }
export type ProcessoParte = ProcessoParteInput & { id: string }
