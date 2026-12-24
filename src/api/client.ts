import axios from 'axios'
import { clearStoredSession, readAccessToken, saveAccessToken } from '../utils/authSessionStorage'
import { readAuthRoutingText } from '../utils/authRoutingText'
import { createRequestId } from '../utils/requestId'
import type { AuthUser } from '../types'

const baseURL = import.meta.env.KEALEX_API_BASE_URL
let lastForbiddenNoticeAt = 0
let sessionAccessToken: string | null = null
let refreshSessionPromise: Promise<AuthUser | null> | null = null

function isKeaCreditsRequest(url?: string): boolean {
  const path = url?.split('?')[0]
  return path === '/k1/lex/kea-store' || Boolean(path?.startsWith('/k1/lex/kea-store/'))
}

export function getSessionAuthHeaders(accessToken?: string): Record<string, string> {
  const token = accessToken || sessionAccessToken || readAccessToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export const api = axios.create({ 
  baseURL,
  timeout: 30000 // 30 segundos
})

// X-Kealex-Client: exigido pelo svc-auth em refresh/logout/activity (defesa contra CSRF, junto com a checagem de Origin).
const sessionApi = axios.create({
  baseURL,
  timeout: 30_000,
  withCredentials: true,
  headers: { 'X-Kealex-Client': 'web' },
})

export function refreshSession(): Promise<AuthUser | null> {
  if (!refreshSessionPromise) {
    refreshSessionPromise = sessionApi.post<AuthUser>('/k1/lex/auth/refresh').then(({ data }) => {
      if (!data.accessToken) return null
      saveAccessToken(data.accessToken)
      setSessionAccessToken(data.accessToken)
      window.dispatchEvent(new CustomEvent('kea:session-refreshed', { detail: { user: data } }))
      return data
    }).catch(() => null).finally(() => {
      refreshSessionPromise = null
    })
  }
  return refreshSessionPromise
}

export function endServerSession(): void {
  void sessionApi.post('/k1/lex/auth/logout').catch(() => undefined)
}

export function setSessionAccessToken(token: string | null): void {
  sessionAccessToken = token
  if (token) api.defaults.headers.common.Authorization = `Bearer ${token}`
  else delete api.defaults.headers.common.Authorization
}

setSessionAccessToken(readAccessToken())

api.interceptors.request.use((config) => {
  const url = config.url?.split('?')[0]
  const isPublicAuthRequest = url === '/k1/lex/auth/login' || url === '/auth/login' || url === '/k1/lex/auth/register'
  if (isPublicAuthRequest) config.headers.delete('Authorization')
  else {
    const token = sessionAccessToken || readAccessToken()
    const authorization = config.headers.get('Authorization')
    if (token && !authorization) config.headers.set('Authorization', `Bearer ${token}`)
  }
  const requestId = config.headers.get('X-Request-Id') || createRequestId()
  config.headers.set('X-Request-Id', requestId)
  if (!config.headers.has('X-Correlation-Id')) config.headers.set('X-Correlation-Id', requestId)
  return config
})

api.interceptors.response.use(
  (r) => r,
  async (err) => {
    const url = err.config?.url?.split('?')[0]
    const isLoginRequest = url === '/k1/lex/auth/login' || url === '/auth/login' || url === '/k1/lex/auth/register'
    const isSessionRequest = url === '/k1/lex/auth/refresh' || url === '/k1/lex/auth/logout'
    const isCreditsRequest = isKeaCreditsRequest(url)

    if (err.response?.status === 401 && !isLoginRequest && !isSessionRequest) {
      const request = err.config as (typeof err.config & { _authRetried?: boolean }) | undefined
      if (request && !request._authRetried) {
        request._authRetried = true
        const refreshedUser = await refreshSession()
        if (refreshedUser) {
          request.headers.set('Authorization', `Bearer ${refreshedUser.accessToken}`)
          return api(request)
        }
      }

      if (!isCreditsRequest) {
        clearStoredSession()
        setSessionAccessToken(null)
        endServerSession()
        if (window.location.pathname !== '/entrar') {
          window.location.href = '/entrar'
        }
      }
    }

    if (err.response?.status === 403 && !isCreditsRequest) {
      const reason = readAuthRoutingText(err.response?.data, 'detail').toLowerCase()
      const now = Date.now()
      if (now - lastForbiddenNoticeAt > 5_000) {
        lastForbiddenNoticeAt = now
        const message = /(trial|assinatura|conta inativa|expirad)/.test(reason)
          ? 'O acesso da conta está pausado. Verifique a assinatura ou fale com o administrador do escritório.'
          : 'Você não tem permissão para realizar esta ação.'
        window.dispatchEvent(new CustomEvent('kea:api-forbidden', { detail: { message } }))
      }
    }

    return Promise.reject(err)
  }
)
