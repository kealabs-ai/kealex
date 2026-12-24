type ChatError = {
  code?: unknown
  response?: { status?: unknown; data?: { detail?: unknown } }
}

export function aiChatErrorMessage(error: unknown, provider: string): string {
  const chatError = error && typeof error === 'object' ? (error as ChatError) : undefined
  const status = chatError?.response?.status
  const detail = chatError?.response?.data?.detail

  // Timeout do cliente: a análise ainda estava em andamento quando o limite de espera foi atingido.
  if (chatError?.code === 'ECONNABORTED' || chatError?.code === 'ETIMEDOUT') {
    return 'A IA demorou mais que o tempo limite de espera (5 minutos). Divida o texto em partes menores ou anexe o documento e tente novamente.'
  }
  if (status === 401) return `Chave da API ${provider} inválida. Verifique as configurações.`
  if (status === 404) return 'A rota de chat não foi encontrada no servidor. Atualize o serviço de configurações de IA.'
  // 413 traz mensagem própria do servidor, sem conteúdo do documento.
  if (status === 413) {
    return typeof detail === 'string' && detail
      ? detail
      : 'O texto é longo demais para o chat. Anexe o documento ou divida o texto em partes.'
  }
  if (status === 502 || status === 503 || status === 504) {
    return `O servidor não conseguiu concluir a chamada à IA (erro ${status}). Não é falha de credencial. Se o texto for muito longo, divida em partes e tente novamente.`
  }
  return 'Erro ao conectar com a IA. Verifique sua configuração.'
}
