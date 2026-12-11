import { api, getSessionAuthHeaders } from './client'
import { logger } from '../utils/logger'

export interface KeaCreditsWallet {
  saldoKeaCredits: number
}

export interface KeaCreditsRecharge {
  id: string
  credits: number
  value: number
  status: 'PENDING' | 'RECEIVED' | 'OVERDUE' | 'CANCELLED' | 'FAILED'
  pixQrCode?: string
  pixCopyPaste?: string
  pixExpiresAt?: string
}

export interface KeaCreditsPackage {
  id: string
  nome: string
  credits: number
  valorCentavos: number
}

export const KEA_CREDITS_QUERY_KEY = ['kea-credits', 'wallet'] as const

const handleKeaCreditsError = <T,>(request: Promise<T>): Promise<T> =>
  request.catch((error: unknown) => {
    logger.error('kea_credits.request_failed')
    throw error
  })

export const keaCreditsApi = {
  wallet: (accessToken?: string) => handleKeaCreditsError(api.get<KeaCreditsWallet>('/k1/lex/kea-store/carteira', { headers: getSessionAuthHeaders(accessToken) }).then((response) => response.data)),
  packages: (accessToken?: string) => handleKeaCreditsError(api.get<KeaCreditsPackage[]>('/k1/lex/kea-store/pacotes', { headers: getSessionAuthHeaders(accessToken) }).then((response) => response.data)),
  createRecharge: (packageId: string, idempotencyKey: string, accessToken?: string) =>
    handleKeaCreditsError(api.post<KeaCreditsRecharge>('/k1/lex/kea-store/recargas', { packageId }, { headers: { ...getSessionAuthHeaders(accessToken), 'Idempotency-Key': idempotencyKey } }).then((response) => response.data)),
  recharge: (id: string, accessToken?: string) => handleKeaCreditsError(api.get<KeaCreditsRecharge>(`/k1/lex/kea-store/recargas/${id}`, { headers: getSessionAuthHeaders(accessToken) }).then((response) => response.data)),
}
