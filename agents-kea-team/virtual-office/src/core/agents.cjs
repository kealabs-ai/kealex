const AGENTS = [
  { id: 'kea-orchestrator', name: 'Orchestrator', role: 'Coordenação', color: '#8b5cf6', accent: 'violet', specialty: 'Planejamento e consolidação', station: 'Centro de comando' },
  { id: 'kea-architect', name: 'Architect', role: 'Arquitetura', color: '#a855f7', accent: 'purple', specialty: 'Contratos e decisões técnicas', station: 'Estação de arquitetura' },
  { id: 'kea-frontend', name: 'Frontend', role: 'Interface', color: '#ec4899', accent: 'pink', specialty: 'React, UX e acessibilidade', station: 'Estúdio de interface' },
  { id: 'kea-backend', name: 'Backend', role: 'Serviços', color: '#3b82f6', accent: 'blue', specialty: 'APIs, dados e segurança', station: 'Laboratório de serviços' },
  { id: 'kea-qa', name: 'QA', role: 'Qualidade', color: '#10b981', accent: 'green', specialty: 'Critérios e evidências', station: 'Bancada de qualidade' },
  { id: 'kea-business', name: 'Business', role: 'Produto', color: '#d4a017', accent: 'gold', specialty: 'Jornadas e domínio jurídico', station: 'Sala de produto' },
]
const STATES = ['IDLE', 'AWAITING', 'QUEUED', 'ANALYZING', 'PLANNING', 'WORKING', 'IMPLEMENTING', 'COLLABORATING', 'REVIEWING', 'VALIDATING', 'TESTING', 'WAITING', 'WAITING_CORRECTION', 'NOT_APPLICABLE', 'BLOCKED', 'FAILED', 'COMPLETED', 'CANCELLED', 'UNKNOWN', 'DISCONNECTED']
const TERMINAL = new Set(['COMPLETED', 'FAILED', 'CANCELLED'])
module.exports = { AGENTS, STATES, TERMINAL }
