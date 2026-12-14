import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { configuracoesApi } from '../api/configuracoes'
import { useAgentesPublicos, useMeusAgentes } from './useAgentes'
import { useAIPolicy } from './useAIPolicy'
import { useConfigIaAtiva } from './useConfiguracoes'
import type { AgenteIA } from '../types'

/**
 * Escolha de modelo para a análise de documentos (perfil advogado).
 * Mesma prioridade do chat: agente selecionado, depois a chave ativa do próprio usuário
 * (tabela de chaves pessoais), e por fim a configuração salva pelo administrador.
 */
export function useChatModelSelection() {
  const { data: configPadrao, isLoading: configLoading } = useConfigIaAtiva()
  const { data: minhasChaves = [], isLoading: chavesLoading } = useQuery({ queryKey: ['minhas-chaves-ia'], queryFn: configuracoesApi.getMyIaKeys })
  const { data: agentesPublicos = [], isLoading: agentesLoading } = useAgentesPublicos()
  const { data: meusAgentes = [] } = useMeusAgentes()
  const { data: aiPolicy } = useAIPolicy()
  const chavePessoal = minhasChaves.find((item) => item.is_active) ?? null

  const agentesDisponiveis = useMemo(() => [...agentesPublicos, ...meusAgentes].filter((agent) => {
    const allowed = aiPolicy?.allowed_models ?? []
    return agent.ativo && (!allowed.length || allowed.includes(agent.modelo) || allowed.includes(`${agent.provider}:${agent.modelo}`))
  }), [agentesPublicos, meusAgentes, aiPolicy?.allowed_models])

  const [agenteId, setAgenteId] = useState('')
  // Se o agente escolhido sair da lista (ex.: politica mudou), a escolha volta para o padrao.
  const agenteSelecionado: AgenteIA | null = agentesDisponiveis.find((item) => item.id === agenteId) ?? null

  const origem: 'agente' | 'chave-pessoal' | 'configuracao' = agenteSelecionado ? 'agente' : chavePessoal ? 'chave-pessoal' : 'configuracao'
  const provider = agenteSelecionado?.provider ?? chavePessoal?.provider ?? configPadrao?.provider ?? ''
  const modelo = agenteSelecionado?.modelo ?? chavePessoal?.model ?? configPadrao?.modelo ?? ''
  const pronto = agenteSelecionado
    ? Boolean(agenteSelecionado.ativo && agenteSelecionado.configured)
    : chavePessoal
      ? Boolean(chavePessoal.model)
      : Boolean(configPadrao?.ativo && configPadrao.configured)
  const carregando = configLoading || agentesLoading || chavesLoading

  return {
    agentesDisponiveis,
    agenteId: agenteSelecionado?.id ?? '',
    setAgenteId,
    origem,
    provider,
    modelo,
    pronto,
    carregando,
  }
}
