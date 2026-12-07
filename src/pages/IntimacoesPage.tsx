import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Bell, Search, Sparkles, Clock, CheckCircle, Eye, AlertTriangle, RefreshCw, FileText } from 'lucide-react'
import { TopBar } from '../components/TopBar'
import { PageBanner } from '../components/PageBanner'
import { DataCard, EmptyState, SkeletonRow } from '../components/Cards'
import { Card } from '@/components/ui/card'
import { useIntimacoes, useUpdateIntimacao } from '../hooks/useIntimacoes'
import type { StatusIntimacao } from '../types'

const statusConfig: Record<StatusIntimacao, { label: string; color: string; icon: any }> = {
  nova: { label: 'Nova', color: 'bg-rose-500/15 text-rose-400 border-rose-500/20', icon: AlertTriangle },
  lida: { label: 'Lida', color: 'bg-amber-500/15 text-amber-400 border-amber-500/20', icon: Eye },
  respondida: { label: 'Respondida', color: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20', icon: CheckCircle },
  ignorada: { label: 'Ignorada', color: 'bg-slate-500/15 text-slate-400 border-slate-500/20', icon: Eye },
}

function IntimacaoBadge({ status }: { status: StatusIntimacao }) {
  const cfg = statusConfig[status]
  const Icon = cfg.icon
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${cfg.color}`}>
      <Icon size={10} />
      {cfg.label}
    </span>
  )
}

export function IntimacoesPage() {
  const { data, isLoading, refetch, isRefetching } = useIntimacoes()
  const updateIntimacao = useUpdateIntimacao()
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)

  const intimacoes = Array.isArray(data) ? data : []

  const filtered = intimacoes.filter(
    (i) =>
      i.processoTitulo?.toLowerCase().includes(search.toLowerCase()) ||
      i.processoNumero?.toLowerCase().includes(search.toLowerCase()) ||
      i.diario.toLowerCase().includes(search.toLowerCase())
  )

  const novas = intimacoes.filter((i) => i.status === 'nova').length

  const markAs = (id: string, status: StatusIntimacao) => {
    updateIntimacao.mutate({ id, data: { status } })
  }

  const stats = [
    { label: 'Total', detail: 'Intimações registradas', value: intimacoes.length, icon: <Bell size={17} className="text-blue-600 dark:text-blue-300" /> },
    { label: 'Novas', detail: 'Aguardando leitura', value: novas, icon: <AlertTriangle size={17} className="text-rose-600 dark:text-rose-300" /> },
    { label: 'Lidas', detail: 'Publicações revisadas', value: intimacoes.filter((i) => i.status === 'lida').length, icon: <Eye size={17} className="text-amber-600 dark:text-amber-300" /> },
    { label: 'Respondidas', detail: 'Intimações respondidas', value: intimacoes.filter((i) => i.status === 'respondida').length, icon: <CheckCircle size={17} className="text-emerald-600 dark:text-emerald-300" /> },
  ]

  return (
    <div className="kea-process-page">
      <TopBar title="" hideModuleBar />

      <div className="kea-process-content">
        <PageBanner
          title="Intimações & DJE"
          description="Central de triagem de publicações em Diários de Justiça. Acompanhe novidades e prazos em um só lugar."
          action={
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() => refetch()}
              disabled={isRefetching}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-sm font-semibold rounded-xl shadow-md shadow-indigo-600/30 hover:shadow-indigo-600/50 transition-all duration-300 disabled:opacity-60"
            >
              <RefreshCw size={14} className={isRefetching ? 'animate-spin' : ''} />
              {isRefetching ? 'Atualizando...' : 'Atualizar'}
            </motion.button>
          }
        />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Indicadores de intimações">
          {stats.map((stat) => <Card key={stat.label} className="grid min-h-[118px] grid-cols-[1fr_auto] content-start gap-x-3 gap-y-1 rounded-xl p-4 shadow-sm transition hover:border-teal-500">
            <span className="self-center text-xs font-medium text-slate-500 dark:text-slate-400">{stat.label}</span>
            {stat.icon}
            <strong className="col-span-2 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{stat.value}</strong>
            <span className="col-span-2 text-xs text-slate-500 dark:text-slate-400">{stat.detail}</span>
          </Card>)}
        </div>

        <DataCard delay={0.2}>
          <div className="flex items-center gap-3 p-4 border-b border-slate-100 dark:border-indigo-950/40">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por processo, número ou diário..."
                className="w-full pl-9 pr-4 py-2 text-sm bg-transparent border border-slate-200 dark:border-indigo-950/60 rounded-xl focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/10 transition-all text-slate-800 dark:text-slate-200 placeholder-slate-400"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-indigo-950/30">
            {isLoading ? (
              [...Array(3)].map((_, i) => <SkeletonRow key={i} variant="list" />)
            ) : filtered.length === 0 ? (
              <EmptyState message="Nenhuma intimação encontrada" icon={<Bell size={28} className="text-slate-300" />} />
            ) : (
              <AnimatePresence>
                {filtered.map((item, i) => (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="p-4 hover:bg-slate-50 dark:hover:bg-indigo-950/20 transition-all duration-200"
                  >
                    <div className="flex items-start gap-4">
                      <div className="mt-1 shrink-0">
                        <FileText size={17} className={item.status === 'nova' ? 'text-rose-600 dark:text-rose-300' : item.status === 'lida' ? 'text-amber-600 dark:text-amber-300' : item.status === 'respondida' ? 'text-emerald-600 dark:text-emerald-300' : 'text-slate-500 dark:text-slate-400'} />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className="text-xs font-mono text-indigo-500 dark:text-indigo-400">
                            {item.processoNumero}
                          </span>
                          <IntimacaoBadge status={item.status} />
                          {item.status === 'nova' && (
                            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                          )}
                        </div>

                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-0.5">
                          {item.processoTitulo}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                          {item.diario} • {new Date(item.dataPublicacao).toLocaleDateString('pt-BR')}
                        </p>

                        {item.resumoIA && (
                          <div className="flex items-start gap-2 p-3 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-500/15 rounded-xl mb-2">
                            <Sparkles size={13} className="text-indigo-500 shrink-0 mt-0.5" />
                            <p className="text-xs text-indigo-700 dark:text-indigo-300 leading-relaxed">
                              <span className="font-semibold">IA: </span>{item.resumoIA}
                            </p>
                          </div>
                        )}

                        {item.prazoCalculado && (
                          <div className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400">
                            <Clock size={11} />
                            <span>Prazo calculado: <strong>{new Date(item.prazoCalculado).toLocaleDateString('pt-BR')}</strong></span>
                          </div>
                        )}

                        <AnimatePresence>
                          {expanded === item.id && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              className="overflow-hidden"
                            >
                              <div className="mt-3 p-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-700/50">
                                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                  {item.conteudo}
                                </p>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      <div className="flex flex-col gap-1.5 shrink-0">
                        <button
                          onClick={() => setExpanded(expanded === item.id ? null : item.id)}
                          className="px-2.5 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 rounded-lg transition-all"
                        >
                          {expanded === item.id ? 'Fechar' : 'Ver texto'}
                        </button>
                        {item.status === 'nova' && (
                          <button
                            onClick={() => markAs(item.id, 'lida')}
                            disabled={updateIntimacao.isPending}
                            className="px-2.5 py-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 rounded-lg transition-all disabled:opacity-50"
                          >
                            Marcar lida
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
          </div>
        </DataCard>
      </div>
    </div>
  )
}
