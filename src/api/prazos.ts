import { api, getSessionAuthHeaders } from './client'
import type { Prazo } from '../types'

export const prazosApi = {
  list: () => api.get<Prazo[]>('/k1/lex/prazos', { headers: getSessionAuthHeaders() }).then((r) => r.data),
  vencendo: (dias = 7) => api.post<Prazo[]>('/k1/lex/prazos/vencendo', { dias }, { headers: getSessionAuthHeaders() }).then((r) => r.data),
  byProcesso: (processoId: string) =>
    api.post<Prazo[]>('/k1/lex/prazos/by-processo', { processoId }, { headers: getSessionAuthHeaders() }).then((r) => r.data),
  get: (id: string) => api.post<Prazo>('/k1/lex/prazos/get', { id }, { headers: getSessionAuthHeaders() }).then((r) => r.data),
  create: (data: { processoId: string; titulo: string; descricao: string; dataVencimento: string }) =>
    api.post<Prazo>('/k1/lex/prazos', data, { headers: getSessionAuthHeaders() }).then((r) => r.data),
  update: (id: string, data: Partial<Prazo>) =>
    api.post<Prazo>('/k1/lex/prazos/update', { id, ...data }, { headers: getSessionAuthHeaders() }).then((r) => r.data),
  remove: (id: string) => api.post('/k1/lex/prazos/delete', { id }, { headers: getSessionAuthHeaders() }).then((r) => r.data),
}
