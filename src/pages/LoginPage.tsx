import axios from 'axios'
import { useForm } from 'react-hook-form'
import { useEffect, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { authApi } from '../api/auth'
import { useAuth } from '../context/useAuth'
import { Mail, Lock, ArrowRight, Eye, EyeOff } from 'lucide-react'
import { useToast } from '../components/Toast'
import { TrialModal } from '../components/site/TrialModal'
import logo from '../assets/logotipo_kealex.png'
import background from '../assets/kealex_background_2560x1440.png'

function loginErrorMessage(error: unknown): string {
  if (!axios.isAxiosError(error)) return 'Não foi possível concluir o login. Tente novamente.'

  const status = error.response?.status
  const data = error.response?.data as { detail?: unknown; message?: unknown } | undefined
  const reason = String(data?.detail ?? data?.message ?? '').toLowerCase()

  if (status === 401) {
    return 'E-mail ou senha não conferem. Confira os dados e tente novamente. Se esqueceu sua senha, fale com o suporte.'
  }
  if (status === 403) {
    if (/trial.*expir|trial venc/.test(reason)) return 'Seu período de teste terminou. Escolha um plano para reativar o acesso ou fale com o suporte.'
    if (/assinatura.*(pendente|vencida|expir)|regularize.*pagamento|conta inativa/.test(reason)) {
      return 'O acesso da sua conta está pausado por uma pendência na assinatura. Regularize o pagamento ou fale com o suporte.'
    }
    if (/not authenticated|token tempor.rio|sess.o/.test(reason)) return 'Sua sessão não foi autorizada. Entre novamente para continuar.'
    return 'Seu acesso está temporariamente bloqueado. Verifique a situação da assinatura ou fale com o suporte.'
  }
  if (!error.response) return 'Não foi possível conectar ao Kealex. Verifique sua internet e tente novamente.'
  if (status && status >= 500) return 'O Kealex está temporariamente indisponível. Aguarde alguns instantes e tente novamente.'
  return 'Não foi possível entrar com esses dados. Confira as informações ou fale com o suporte.'
}

const schema = z.object({
  email: z.string().min(1, 'Informe seu e-mail').email('E-mail inválido'),
  senha: z.string().min(1, 'Informe sua senha').min(6, 'Mínimo 6 caracteres'),
})
type FormData = z.infer<typeof schema>
type LoginLocationState = { from?: { pathname?: string } } | null

export function LoginPage() {
  const { login, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const paymentConfirmed = new URLSearchParams(location.search).get('pagamento') === 'confirmado'
  const from = (location.state as LoginLocationState)?.from?.pathname
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) })
  const { error: toastError } = useToast()
  const [showPassword, setShowPassword] = useState(false)
  const [trialOpen, setTrialOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [loginError, setLoginError] = useState<unknown>(null)

  useEffect(() => {
    if (!user || location.pathname !== '/entrar') return

    const trialExpired = user.plano === 'trial' && !!user.trialExpiresAt
      && Date.parse(user.trialExpiresAt) <= Date.now()
    if ((user.plano === 'pending' || user.subscriptionStatus?.toLowerCase() === 'pending')
      && (user.plano !== 'trial' || trialExpired)) {
      navigate('/pagamento-pendente', { replace: true })
      return
    }

    const blockedPaidPlan = user.plano !== 'trial'
      && (user.tenantAtivo === false || Boolean(user.subscriptionStatus && user.subscriptionStatus.toLowerCase() !== 'active'))
    const safeFrom = from && from !== '/entrar' && from !== '/login' ? from : null
    const destination = trialExpired || blockedPaidPlan
      ? '/trial-expirado'
      : safeFrom ?? (user.role === 'escritorio' ? '/equipe' : '/processos')
    navigate(destination, { replace: true })
  }, [user, location.pathname, from, navigate])

  const handleLogin = handleSubmit(async (values) => {
    setIsSubmitting(true)
    setLoginError(null)
    try {
      const data = await authApi.login(values.email, values.senha)
      if (!data.accessToken) throw new Error('A autenticação não retornou uma sessão válida.')
      login(data)
    } catch (error: unknown) {
      setLoginError(error)
      const isTimeout = axios.isAxiosError(error)
        && (error.code === 'ECONNABORTED' || error.response?.status === 504)
      if (isTimeout) toastError('Servidor não está respondendo. Verifique se o backend está rodando.')
    } finally {
      setIsSubmitting(false)
    }
  })

  return (
    <main className="login-page" style={{ backgroundImage: `url("${background}")` }}>
      <motion.section
        className="login-card"
        aria-labelledby="login-title"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <Link to="/" className="login-logo-link" aria-label="KEALEX — página inicial">
          <img src={logo} alt="KEALEX" className="login-logo" />
        </Link>

        <header className="login-heading">
          <h1 id="login-title">Bem-vindo(a)</h1>
          <p>Acesse sua conta para continuar.</p>
          {paymentConfirmed && (
            <p role="status" className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              Pagamento confirmado. Entre com seu e-mail e senha para acessar sua conta.
            </p>
          )}
        </header>

        <form onSubmit={handleLogin} className="login-form" noValidate>
          <div className="login-field">
            <label htmlFor="email">E-mail</label>
            <div className="login-input-wrap">
              <Mail size={19} aria-hidden="true" />
              <input
                {...register('email')}
                id="email"
                type="email"
                placeholder="seu@email.com"
                autoComplete="email"
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'email-error' : undefined}
              />
            </div>
            {errors.email && <p id="email-error" className="login-field-error" role="alert">{errors.email.message}</p>}
          </div>

          <div className="login-field">
            <label htmlFor="senha">Senha</label>
            <div className="login-input-wrap">
              <Lock size={19} aria-hidden="true" />
              <input
                {...register('senha')}
                id="senha"
                type={showPassword ? 'text' : 'password'}
                placeholder="Sua senha"
                autoComplete="current-password"
                aria-invalid={!!errors.senha}
                aria-describedby={errors.senha ? 'senha-error' : undefined}
              />
              <button
                type="button"
                className="login-password-toggle"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
            {errors.senha && <p id="senha-error" className="login-field-error" role="alert">{errors.senha.message}</p>}
          </div>

          <div className="login-recovery-row">
            <a href="mailto:suporte@kealabs.com.br?subject=Recupera%C3%A7%C3%A3o%20de%20acesso">
              NÃ£o consegue acessar? Fale com o suporte.
            </a>
          </div>

          {Boolean(loginError) && (
            <motion.p className="login-error" role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {loginErrorMessage(loginError)}
            </motion.p>
          )}

          <motion.button
            type="submit"
            disabled={isSubmitting}
            whileTap={{ scale: 0.99 }}
            className="login-submit"
          >
            {isSubmitting ? (
              <><span className="login-spinner" aria-hidden="true" />Entrando...</>
            ) : (
              <>Entrar <ArrowRight size={21} aria-hidden="true" /></>
            )}
          </motion.button>
        </form>

        <footer className="login-footer">
          <span>Não tem uma conta?</span>{' '}
          <button type="button" onClick={() => setTrialOpen(true)}>Crie sua conta grátis por 7 dias</button>
        </footer>
      </motion.section>
      <TrialModal open={trialOpen} onClose={() => setTrialOpen(false)} />
    </main>
  )
}
