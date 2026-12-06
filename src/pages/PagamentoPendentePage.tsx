import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Clock, XCircle, RefreshCw, ShieldCheck } from 'lucide-react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useTrial } from '../hooks/useTrial'
import logo from '../assets/logotipo_kealex.png'
import { assinaturaApi, redirectToAsaasCheckout, PLANOS_CONFIG } from '../api/assinatura'
import type { Periodicidade } from '../api/assinatura'
import { AssinaturaModal } from '../components/AssinaturaModal'
import { clearCheckoutToken, readCheckoutToken } from '../utils/checkoutTokenStorage'

type LocationState = { plano?: 'starter' | 'professional'; periodicidade?: Periodicidade; statusGateway?: string } | null

const STATUS_MSGS: Record<string, { icon: typeof AlertCircle; cor: string; titulo: string; msg: string }> = {
  PENDING: { icon: Clock, cor: 'amber', titulo: 'Pagamento pendente', msg: 'Aguardamos a confirmação do Asaas. Não é necessário iniciar outra cobrança.' },
  AWAITING_RISK_ANALYSIS: { icon: Clock, cor: 'amber', titulo: 'Em análise', msg: 'Seu pagamento está em análise de risco. Aguarde a confirmação do Asaas.' },
  DECLINED: { icon: XCircle, cor: 'red', titulo: 'Pagamento recusado', msg: 'Seu cartão foi recusado pelo banco. Verifique os dados ou use outro cartão.' },
  REFUSED: { icon: XCircle, cor: 'red', titulo: 'Pagamento recusado', msg: 'Seu cartão foi recusado pelo banco. Verifique os dados ou use outro cartão.' },
  CANCELED: { icon: XCircle, cor: 'red', titulo: 'Pagamento cancelado', msg: 'O pagamento foi cancelado. Tente novamente.' },
  OVERDUE: { icon: AlertCircle, cor: 'red', titulo: 'Pagamento expirado', msg: 'O prazo para pagamento expirou. Tente novamente.' },
}

function getStatusInfo(status?: string) {
  if (!status) return STATUS_MSGS.PENDING
  return STATUS_MSGS[status.toUpperCase()] ?? { icon: AlertCircle, cor: 'red', titulo: 'Pagamento não confirmado', msg: `Pagamento não aprovado (status: ${status}). Verifique os dados e tente novamente.` }
}

export function PagamentoPendentePage() {
  const { logout, user, updateUser } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const checkoutReturn = new URLSearchParams(location.search).get('checkout') === 'retorno'
  const state = (location.state as LocationState) ?? {}
  const planoPreservado = state.plano ?? 'professional'
  const periodicidadePreservada = state.periodicidade ?? 'mensal'
  const statusGateway = state.statusGateway
  const checkoutToken = checkoutReturn ? readCheckoutToken() : null
  const hasPendingCheckoutToken = Boolean(checkoutToken)
  const statusInfo = checkoutReturn
    ? { icon: Clock, cor: 'amber', titulo: 'Aguardando confirmação do Asaas', msg: 'O checkout foi concluído ou retornou ao Kealex. A ativação depende da confirmação recebida por webhook; esta página atualizará o status automaticamente.' }
    : getStatusInfo(statusGateway)
  const StatusIcon = statusInfo.icon
  const corClasse = statusInfo.cor === 'amber' ? { bg: 'bg-amber-50', border: 'border-amber-200', icon: 'text-amber-500', titulo: 'text-amber-800', msg: 'text-amber-700' } : { bg: 'bg-red-50', border: 'border-red-200', icon: 'text-red-500', titulo: 'text-red-800', msg: 'text-red-700' }
  const [assinaturaOpen, setAssinaturaOpen] = useState(Boolean(user) && !checkoutReturn)

  const { isTrial, daysLeft } = useTrial()
  const { data: billingStatus, isFetching } = useQuery({
    queryKey: ['billing-status', hasPendingCheckoutToken ? 'checkout' : 'session'],
    queryFn: () => checkoutToken
      ? assinaturaApi.billingStatusWithToken(checkoutToken)
      : assinaturaApi.billingStatus(user?.accessToken),
    enabled: hasPendingCheckoutToken || Boolean(user?.accessToken),
    refetchInterval: 10_000,
  })

  const { data: existingSubscription } = useQuery({
    queryKey: ['assinatura-existente', user?.tenantId],
    queryFn: assinaturaApi.getAssinatura,
    enabled: Boolean(user),
    staleTime: 0,
  })

  const planoData = existingSubscription ? PLANOS_CONFIG.find((p) => p.id === existingSubscription.plano) : null

  useEffect(() => {
    if (billingStatus?.status !== 'active') return
    if (!user && hasPendingCheckoutToken) {
      // The pre-registration token is intentionally not a full app session.
      // Once the webhook activates the tenant, require a normal login.
      clearCheckoutToken()
      navigate('/entrar?pagamento=confirmado', { replace: true })
      return
    }
    updateUser({ plano: billingStatus.plano, subscriptionStatus: 'active', tenantAtivo: true })
    navigate('/processos', { replace: true })
  }, [billingStatus, hasPendingCheckoutToken, navigate, updateUser, user])

  function handleLogout() {
    logout()
    clearCheckoutToken()
    navigate('/entrar', { replace: true })
  }

  return (
    <>
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6">
        <motion.div
          className="w-full max-w-md text-center"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <Link to="/">
            <img src={logo} alt="Kealex" className="h-8 w-auto object-contain mx-auto mb-8" />
          </Link>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 mb-6">
            <div className={`w-14 h-14 rounded-2xl ${corClasse.bg} ${corClasse.border} border flex items-center justify-center mx-auto mb-5`}>
              <StatusIcon size={24} className={corClasse.icon} />
            </div>

            <h1 className="text-2xl font-extrabold text-[#081B33] mb-2">{statusInfo.titulo}</h1>
            <p className="text-sm text-[#596B82] mb-6">{statusInfo.msg}</p>

            {isTrial && daysLeft !== null && daysLeft > 0 && (
              <div className="bg-blue-50 border border-blue-200 rounded-xl px-3 py-2.5 mb-6 flex items-start gap-2 text-xs text-blue-700">
                <ShieldCheck size={13} className="shrink-0 mt-0.5" />
                <span>Você está no trial gratuito. A cobrança só inicia após os <strong>{daysLeft} dias restantes</strong>.</span>
              </div>
            )}

            {existingSubscription && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-6 text-left space-y-2">
                <p className="text-xs font-bold text-slate-700 uppercase tracking-wide mb-3">Assinatura pendente</p>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Plano</span>
                  <span className="font-semibold text-[#081B33]">{planoData?.nome || existingSubscription.plano}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Periodicidade</span>
                  <span className="font-semibold text-[#081B33]">{existingSubscription.periodicidade === 'trimestral' ? 'Trimestral (3 meses)' : 'Mensal'}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Valor</span>
                  <span className="font-semibold text-[#081B33]">R$ {existingSubscription.valor.toFixed(2).replace('.', ',')}</span>
                </div>
                <div className="flex items-center justify-between text-sm border-t border-slate-200 pt-2 mt-2">
                  <span className="text-slate-500">Status</span>
                  <span className="font-semibold text-amber-600">Pendente</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Criada em</span>
                  <span className="font-semibold text-[#081B33]">{new Date(existingSubscription.createdAt).toLocaleDateString('pt-BR')}</span>
                </div>
                {existingSubscription.nextDueDate && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500">Próximo vencimento</span>
                    <span className="font-semibold text-[#081B33]">{new Date(existingSubscription.nextDueDate).toLocaleDateString('pt-BR')}</span>
                  </div>
                )}
              </div>
            )}

            {existingSubscription && (
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 mb-6 text-left">
                <p className="text-xs text-blue-700"><strong>Não criamos uma nova cobrança.</strong> Continue o pagamento existente.</p>
              </div>
            )}

            {!checkoutReturn && !['PENDING', 'AWAITING_RISK_ANALYSIS'].includes(statusGateway?.toUpperCase() ?? '') && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-6 text-left space-y-2">
                <p className="text-xs font-bold text-slate-700 uppercase tracking-wide">O que pode ter ocorrido</p>
                <ul className="space-y-1.5 text-xs text-slate-600">
                  <li className="flex items-start gap-2"><CheckCircle2 size={12} className="shrink-0 mt-0.5 text-slate-400" /> Dados do cartão incorretos (número, validade ou CVV)</li>
                  <li className="flex items-start gap-2"><CheckCircle2 size={12} className="shrink-0 mt-0.5 text-slate-400" /> Cartão sem limite disponível</li>
                  <li className="flex items-start gap-2"><CheckCircle2 size={12} className="shrink-0 mt-0.5 text-slate-400" /> Cartão bloqueado pelo banco emissor</li>
                </ul>
              </div>
            )}

            <button
              onClick={() => {
                if (billingStatus?.checkoutUrl) {
                  try { redirectToAsaasCheckout(billingStatus.checkoutUrl) } catch { setAssinaturaOpen(true) }
                } else setAssinaturaOpen(true)
              }}
              className="w-full bg-[#F96313] hover:bg-[#e0550f] text-white font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2 mb-3"
            >
              {checkoutReturn ? 'Continuar checkout existente' : 'Tentar novamente'}
            </button>

            <button
              onClick={handleLogout}
              disabled={isFetching}
              className="w-full flex items-center justify-center gap-2 py-2.5 border border-slate-200 text-slate-500 hover:text-slate-700 hover:bg-slate-50 rounded-xl text-xs font-semibold transition-all"
            >
              {isFetching ? <><RefreshCw size={12} className="animate-spin" /> Verificando pagamento...</> : 'Sair da conta'}
            </button>
          </div>

          <p className="text-xs text-slate-400">
            Precisa de ajuda?{' '}
            <a href="mailto:suporte@kealabs.com.br" className="text-[#00C2A8] hover:underline">
              suporte@kealabs.com.br
            </a>
          </p>
        </motion.div>
      </div>

      {user && assinaturaOpen && (
        <AssinaturaModal
          open
          planoInicial={planoPreservado}
          periodicidadeInicial={periodicidadePreservada}
          onClose={() => setAssinaturaOpen(false)}
        />
      )}
    </>
  )
}
