import { api, getSessionAuthHeaders } from './client'

const postEscritorio = <T,>(path: string, data: unknown, accessToken?: string) =>
  api.post<T>(path, data, { headers: getSessionAuthHeaders(accessToken) }).then((r) => r.data)

export interface Escritorio {
  id: string
  codigo: string
  tenantId: string
  nome: string
  cnpj?: string
  endereco?: string
  telefone?: string
  email?: string
  ativo: boolean
  limiteAdvogados: number
  usuariosAtivos: number
  advogadosAtivos: number
  acessoConfigurado?: boolean
  createdAt: string
  updatedAt: string
}

export const escritoriosApi = {
  list: () =>
    api.get<Escritorio[]>('/v1/lex/escritorios', { headers: getSessionAuthHeaders() }).then((r) => r.data),

  get: (id: string, accessToken?: string) =>
    postEscritorio<Escritorio>('/v1/lex/escritorios/get', { id }, accessToken),

  create: (data: Omit<Escritorio, 'id' | 'codigo' | 'tenantId' | 'ativo' | 'limiteAdvogados' | 'usuariosAtivos' | 'advogadosAtivos' | 'createdAt' | 'updatedAt'> & { limiteAdvogados?: number; emailAcesso?: string; senhaInicial?: string }) =>
    postEscritorio<Escritorio>('/v1/lex/escritorios', data),

  createAccess: (data: { escritorioId: string; emailAcesso: string; senhaInicial: string }) =>
    postEscritorio('/v1/lex/escritorios/criar-acesso', data),

  update: (id: string, data: Partial<Escritorio>) =>
    postEscritorio<Escritorio>('/v1/lex/escritorios/update', { id, ...data }),

  remove: (id: string) =>
    postEscritorio('/v1/lex/escritorios/delete', { id }),

  // Associa ou desassocia usuário a escritório
  associarMembro: (usuarioId: string, escritorioId: string | null) =>
    postEscritorio('/v1/lex/escritorios/associar-membro', { usuarioId, escritorioId }),
}
