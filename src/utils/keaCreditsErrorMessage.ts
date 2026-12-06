import axios from 'axios'

export function keaCreditsErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError(error)) return fallback

  const status = error.response?.status
  if (status === 404) {
    return 'O serviço de KeaCredits não encontrou esta rota. A API pode precisar ser atualizada.'
  }
  if (status === 401) return 'Não foi possível consultar os KeaCredits. Verifique sua sessão e tente novamente.'
  if (status === 403) return 'Sua conta não tem permissão para acessar os KeaCredits.'
  if (status && status >= 500) return 'O serviço de KeaCredits está instável. Tente novamente em instantes.'
  if (!error.response) return 'Não foi possível conectar ao serviço de KeaCredits. Verifique sua conexão e tente novamente.'

  return `${fallback} (HTTP ${status})`
}
