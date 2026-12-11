import { useMemo, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowUpRight, Clock3, FileCheck2, FileSignature, FileText, Plus, Search, ShieldCheck, Users, X } from 'lucide-react'
import { contratosApi, type ContractDraft, type ContractKind, type ContractRecord } from '../api/contratos'
import { TopBar } from '../components/TopBar'
import { PageBanner } from '../components/PageBanner'
import { Button } from '../components/UI'
import { useToast } from '../components/Toast'
import { useClientes } from '../hooks/useClientes'

const kindLabels: Record<ContractKind, string> = {
  CONTRATO_HONORARIOS: 'Contrato de honorários', PROCURACAO: 'Procuração', TERMO_ADESAO: 'Termo de adesão', ADITIVO: 'Aditivo', OUTROS: 'Outro documento',
}
const statusLabels: Record<string, string> = { rascunho: 'Rascunho', aguardando_assinaturas: 'Aguardando assinatura', assinado: 'Assinado', expirado: 'Expirado', cancelado: 'Cancelado' }
const statusStyles: Record<string, string> = {
  rascunho: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200',
  aguardando_assinaturas: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  assinado: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  expirado: 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300', cancelado: 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300',
}
const blankDraft: ContractDraft = { title: '', kind: 'CONTRATO_HONORARIOS', client_id: '', content: '', expiration_days: 15, signers: [{ name: '', email: '', role: 'OUTORGANTE_CLIENTE', order_index: 1 }] }

export function ContratosPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('todos')
  const [showCreate, setShowCreate] = useState(false)
  const [draft, setDraft] = useState<ContractDraft>(blankDraft)
  const queryClient = useQueryClient()
  const toast = useToast()
  const contractsQuery = useQuery({ queryKey: ['contracts'], queryFn: contratosApi.list })
  const clientsQuery = useClientes()
  const clients = Array.isArray(clientsQuery.data) ? clientsQuery.data : []
  const create = useMutation({ mutationFn: ({ data, key }: { data: ContractDraft; key: string }) => contratosApi.create(data, key), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['contracts'] }); setShowCreate(false); setDraft(blankDraft); toast.success('Contrato criado como rascunho.') }, onError: () => toast.error('Não foi possível criar o contrato. Verifique a conexão com o serviço.') })
  const send = useMutation({ mutationFn: contratosApi.send, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['contracts'] }); toast.success('Documento enviado para assinatura.') }, onError: () => toast.error('Não foi possível enviar para assinatura.') })
  const records = Array.isArray(contractsQuery.data) ? contractsQuery.data : []
  const filtered = useMemo(() => records.filter((row) => (status === 'todos' || row.status === status) && `${row.title} ${row.client_name} ${kindLabels[row.kind]}`.toLowerCase().includes(search.toLowerCase())), [records, status, search])
  const pending = records.filter((row) => row.status === 'aguardando_assinaturas').length
  const signed = records.filter((row) => row.status === 'assinado').length

  return <div className="kea-process-page">
    <TopBar title="Contratos e assinaturas" hideModuleBar />
    <div className="kea-process-content space-y-5">
      <PageBanner section="Jurídico" title="Contratos e assinaturas" description="Crie documentos jurídicos, acompanhe assinaturas e mantenha a trilha de auditoria em um só lugar." action={<Button icon={<Plus size={16} />} onClick={() => setShowCreate(true)}>Novo documento</Button>} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard icon={<FileText size={18} />} label="Documentos" value={records.length} tone="blue" />
        <SummaryCard icon={<Clock3 size={18} />} label="Aguardando assinatura" value={pending} tone="amber" />
        <SummaryCard icon={<FileCheck2 size={18} />} label="Concluídos" value={signed} tone="green" />
        <SummaryCard icon={<ShieldCheck size={18} />} label="Trilha de auditoria" value="Ativa" tone="navy" />
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="flex flex-col gap-4 border-b border-slate-100 p-4 dark:border-slate-800 md:flex-row md:items-center md:justify-between">
          <div><h2 className="text-base font-bold text-slate-800 dark:text-white">Documentos jurídicos</h2><p className="mt-1 text-xs text-slate-500">Modelos, contratos, procurações e termos</p></div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar documento ou cliente" className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-blue-400 sm:w-64 dark:border-slate-700 dark:bg-slate-800 dark:text-white" /></label>
            <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"><option value="todos">Todos os status</option>{Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
          </div>
        </div>
        {contractsQuery.isLoading ? <div className="space-y-3 p-5">{[0, 1, 2].map((i) => <div key={i} className="h-[68px] animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />)}</div> : contractsQuery.isError ? <div className="m-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">O serviço de contratos ainda não está disponível. Tente novamente em instantes.</div> : filtered.length === 0 ? <div className="px-5 py-16 text-center"><div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300"><FileSignature size={22} /></div><p className="font-semibold text-slate-700 dark:text-slate-200">Nenhum documento encontrado</p><p className="mt-1 text-sm text-slate-500">Crie um documento para iniciar o fluxo de assinatura.</p><button onClick={() => setShowCreate(true)} className="mt-4 text-sm font-semibold text-blue-600 hover:text-blue-700">Criar documento <ArrowUpRight size={14} className="ml-1 inline" /></button></div> : <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.map((row) => <ContractRow key={row.id} row={{ ...row, client_name: clients.find((client) => client.id === row.client_id)?.nome ?? row.client_name }} onSend={() => send.mutate(row.id)} sending={send.isPending && send.variables === row.id} />)}
        </div>}
      </section>
      <div className="flex items-center gap-2 px-1 text-xs text-slate-500"><ShieldCheck size={14} className="text-emerald-600" /> Eventos de assinatura e integridade do documento são registrados por organização.</div>
    </div>

    {showCreate && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowCreate(false) }}><div role="dialog" aria-modal="true" aria-labelledby="contract-modal-title" className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl dark:bg-slate-900"><div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800"><div><h2 id="contract-modal-title" className="font-bold text-slate-900 dark:text-white">Novo documento</h2><p className="mt-1 text-xs text-slate-500">Um rascunho versionado para revisar antes do envio.</p></div><button onClick={() => setShowCreate(false)} aria-label="Fechar" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><X size={18} /></button></div><form className="space-y-4 p-6" onSubmit={(event) => { event.preventDefault(); create.mutate({ data: draft, key: crypto.randomUUID() }) }}>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Título"><input required maxLength={180} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="Ex.: Contrato de honorários — Silva" className={inputClass} /></Field><Field label="Tipo de documento"><select value={draft.kind} onChange={(event) => setDraft({ ...draft, kind: event.target.value as ContractKind })} className={inputClass}>{Object.entries(kindLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></Field></div>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Cliente"><select required value={draft.client_id} onChange={(event) => { const client = clients.find((item) => item.id === event.target.value); setDraft({ ...draft, client_id: event.target.value, signers: draft.signers.map((signer, index) => index === 0 ? { ...signer, name: client?.nome ?? signer.name, email: client?.email ?? signer.email } : signer) }) }} className={inputClass}><option value="">Selecione um cliente</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.nome}{client.email ? ` · ${client.email}` : ''}</option>)}</select></Field><Field label="Prazo para assinatura"><select value={draft.expiration_days} onChange={(event) => setDraft({ ...draft, expiration_days: Number(event.target.value) })} className={inputClass}><option value={7}>7 dias</option><option value={15}>15 dias</option><option value={30}>30 dias</option></select></Field></div>
      <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"><div className="mb-3 flex items-center justify-between"><p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Signatários</p><button type="button" onClick={() => setDraft({ ...draft, signers: [...draft.signers, { name: '', email: '', role: 'TESTEMUNHA', order_index: draft.signers.length + 1 }] })} className="text-xs font-semibold text-blue-600">Adicionar signatário</button></div><div className="space-y-3">{draft.signers.map((signer, index) => <div key={index} className="grid gap-3 sm:grid-cols-3"><input aria-label="Nome do signatário" required placeholder="Nome completo" value={signer.name} onChange={(event) => setDraft({ ...draft, signers: draft.signers.map((item, i) => i === index ? { ...item, name: event.target.value } : item) })} className={inputClass} /><input aria-label="E-mail do signatário" required type="email" placeholder="E-mail" value={signer.email} onChange={(event) => setDraft({ ...draft, signers: draft.signers.map((item, i) => i === index ? { ...item, email: event.target.value } : item) })} className={inputClass} /><div className="flex gap-2"><select aria-label="Papel do signatário" value={signer.role} onChange={(event) => setDraft({ ...draft, signers: draft.signers.map((item, i) => i === index ? { ...item, role: event.target.value as typeof item.role } : item) })} className={inputClass}><option value="OUTORGANTE_CLIENTE">Cliente / outorgante</option><option value="ADVOGADO">Advogado</option><option value="TESTEMUNHA">Testemunha</option><option value="REPRESENTANTE_LEGAL">Representante legal</option></select>{draft.signers.length > 1 && <button type="button" aria-label="Remover signatário" onClick={() => setDraft({ ...draft, signers: draft.signers.filter((_, i) => i !== index).map((item, i) => ({ ...item, order_index: i + 1 })) })} className="px-2 text-slate-400 hover:text-rose-600"><X size={16} /></button>}</div></div>)}</div></div>
      <Field label="Conteúdo do documento"><textarea required minLength={10} rows={8} value={draft.content} onChange={(event) => setDraft({ ...draft, content: event.target.value })} placeholder="Redija o documento ou use variáveis como {{cliente.nome}} e {{contrato.valor}}." className={`${inputClass} resize-y`} /><span className="text-xs text-slate-500">O conteúdo ficará bloqueado para edição depois do primeiro envio para assinatura.</span></Field>
      <div className="flex flex-col-reverse justify-end gap-2 border-t border-slate-100 pt-4 sm:flex-row dark:border-slate-800"><button type="button" onClick={() => setShowCreate(false)} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">Cancelar</button><Button type="submit" disabled={create.isPending}>{create.isPending ? 'Salvando…' : 'Salvar rascunho'}</Button></div>
    </form></div></div>}
  </div>
}

const inputClass = 'mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-blue-950'
function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">{label}{children}</label> }
function SummaryCard({ icon, label, value, tone }: { icon: ReactNode; label: string; value: string | number; tone: string }) { const styles: Record<string, string> = { blue: 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300', amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300', green: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300', navy: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' }; return <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900"><div className="flex items-center gap-3"><span className={`grid h-10 w-10 place-items-center rounded-xl ${styles[tone]}`}>{icon}</span><div><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-0.5 text-xl font-bold text-slate-800 dark:text-white">{value}</p></div></div></div> }
function ContractRow({ row, onSend, sending }: { row: ContractRecord; onSend: () => void; sending: boolean }) { const signers = row.signers ?? []; return <article className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-slate-800/40"><div className="flex min-w-0 items-start gap-3"><div className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300"><FileText size={18} /></div><div className="min-w-0"><p className="truncate font-semibold text-slate-800 dark:text-white">{row.title}</p><p className="mt-1 text-xs text-slate-500">{kindLabels[row.kind]} <span className="mx-1.5">·</span> {row.client_name} <span className="mx-1.5">·</span> v{row.version}</p><div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500"><Users size={13} /> {signers.length ? `${signers.filter((s) => s.status === 'signed').length} de ${signers.length} assinaturas` : 'Signatários não definidos'}</div></div></div><div className="flex items-center gap-3 pl-[52px] sm:pl-0"><span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusStyles[row.status] ?? statusStyles.rascunho}`}>{statusLabels[row.status] ?? row.status}</span>{row.status === 'rascunho' && <button disabled={sending} onClick={onSend} className="whitespace-nowrap rounded-lg border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-50 disabled:opacity-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950">{sending ? 'Enviando…' : 'Enviar para assinatura'}</button>}</div></article> }
