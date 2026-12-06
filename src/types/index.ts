export type Role = 'admin' | 'escritorio' | 'advogado' | 'juridico' | 'cliente'
export type StatusProcesso = 'ativo' | 'arquivado' | 'encerrado'
export type TipoDocumento = 'peticao' | 'contrato' | 'comprovante' | 'outro'
export type StatusDocumento = 'pendente' | 'aprovado' | 'rejeitado'
export type StatusHonorario = 'pendente' | 'pago' | 'vencido' | 'cancelado'
export type StatusPrazo = 'pendente' | 'concluido' | 'vencido'
export type StatusIntimacao = 'nova' | 'lida' | 'respondida' | 'ignorada'
export type StatusAudiencia = 'agendada' | 'realizada' | 'cancelada' | 'adiada'
export type ActivityStatus = string
export type ActivityPriority = 'baixa' | 'media' | 'alta'
export type FaseProcessoStatus = 'concluida' | 'ativa' | 'futura'

export interface BaseEntity {
  id: string
  createdAt: string
  updatedAt: string
}

export interface FaseProcesso {
  id: string
  label: string
  status: FaseProcessoStatus
  data?: string
}

export interface Processo extends BaseEntity {
  tenantId?: string
  numero: string
  titulo: string
  descricao: string
  status: StatusProcesso
  advogadoId: string
  clienteId: string
  clienteNome?: string
  clienteEmail?: string
  vara: string
  tribunal: string
  fases?: FaseProcesso[]
  faseAtual?: number
}

export interface Intimacao extends BaseEntity {
  processoId?: string
  processoNumero?: string
  processoTitulo?: string
  diario: string
  dataPublicacao: string
  conteudo: string
  resumoIA?: string
  prazoCalculado?: string
  status: StatusIntimacao
}

export interface Audiencia extends BaseEntity {
  processoId: string
  processoTitulo?: string
  tipo: string
  dataHora: string
  local: string
  juiz?: string
  partes?: string
  observacoes?: string
  roteiro?: string
  status: StatusAudiencia
}

export interface Cliente extends BaseEntity {
  tenantId: string
  advogadoId: string
  nome: string
  email: string
  telefone?: string
  cpfCnpj?: string
  cep?: string
  endereco?: string
  cidade?: string
  estado?: string
  rg?: string
  orgaoExpedidor?: string
  nacionalidade?: string
  estadoCivil?: string
  profissao?: string
  dataNascimento?: string
  razaoSocial?: string
  nomeFantasia?: string
  inscricaoEstadual?: string
  inscricaoMunicipal?: string
  representanteLegal?: string
  whatsapp?: string
  observacoes?: string
}

export interface Documento extends BaseEntity {
  tenantId?: string
  processoId: string
  uploadadoPorId: string
  nome: string
  tipo: TipoDocumento
  status: StatusDocumento
  urlArquivo: string
  tamanhoBytes: number
}

export interface Honorario extends BaseEntity {
  processoId: string
  clienteId: string
  advogadoId: string
  descricao: string
  valorCentavos: number
  dataVencimento: string
  dataPagamento?: string
  status: StatusHonorario
}

export interface Prazo extends BaseEntity {
  processoId: string
  advogadoId: string
  titulo: string
  descricao: string
  dataVencimento: string
  status: StatusPrazo
}

export interface Activity extends BaseEntity {
  userId: string
  title: string
  description: string
  status: ActivityStatus
  statusEnteredAt?: string | null
  priority: ActivityPriority
  dueDate: string | null
}

export interface ActivityColumn extends BaseEntity {
  userId?: string
  title: string
  color: string
  position: number
}

export interface Usuario extends BaseEntity {
  tenantId?: string
  nome: string
  email: string
  role: Role
  ativo: boolean
  escritorioId?: string
  oab?: string
}

export type StatusCobranca = 'pendente' | 'pago' | 'cancelado'

export interface Cobranca extends BaseEntity {
  tenantId: string
  processoId: string
  clienteId: string
  valorCentavos: number
  status: StatusCobranca
  faseAtual: number
  faseLabel: string
  dataVencimento: string | null
  dataPagamento: string | null
  motivoCancelamento: string | null
}

export interface DashboardFinanceiro {
  totalPendente: number
  totalPago: number
  totalVencido: number
  totalGeral: number
}

export type Plano = 'trial' | 'starter' | 'professional' | 'enterprise'
export type SubscriptionStatus = 'trialing' | 'active' | 'pending' | 'past_due' | 'canceled' | 'inactive'

export interface AuthUser {
  id: string
  tenantId?: string
  nome: string
  email: string
  role: Role
  permissions?: string[]
  accessToken: string
  subscriptionStatus?: SubscriptionStatus | string | null
  tenantAtivo?: boolean
  trialStartedAt?: string
  trialExpiresAt?: string
  plano?: Plano | string
  modalidade?: 'autonomo' | 'escritorio'
  escritorioId?: string
  codigoEscritorio?: string
  escritorioNome?: string
  oab?: string
  avatarUrl?: string
  avatarId?: string
}

export type AIProvider = 'cerebras' | 'groq' | 'openai' | 'claude' | 'google' | 'deepseek'

export interface AgenteIA extends BaseEntity {
  tenantId: string
  escritorioId?: string
  nome: string
  descricao?: string
  provider: AIProvider
  api_key?: string
  configured?: boolean
  modelo: string
  max_tokens: number
  system_prompt?: string
  ativo: boolean
  publico: boolean // Se pode ser usado por clientes
}
