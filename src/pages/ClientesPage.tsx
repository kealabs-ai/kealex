import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Pencil, Trash2, UserCheck, Search, Phone, Mail, AlertTriangle, Fingerprint, MapPin, Eye } from 'lucide-react'
import { useClientes, useCreateCliente, useUpdateCliente, useDeleteCliente } from '../hooks/useClientes'
import { Modal } from '../components/Modal'
import { SkeletonRow, EmptyState } from '../components/Cards'
import { Button } from '../components/UI'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ClienteFormModal, type ClienteFormData } from '../components/ClienteFormModal'
import { ClienteDetailsModal } from '../components/ClienteDetailsModal'
import { TopBar } from '../components/TopBar'
import { PageBanner } from '../components/PageBanner'
import { useToast } from '../components/Toast'
import type { Cliente } from '../types'
import { safeApiErrorMessage } from '../utils/safeApiErrorMessage'
import './ClientesPage.css'

export function ClientesPage() {
  const { data: clientes, isLoading, error } = useClientes()
  const create = useCreateCliente()
  const update = useUpdateCliente()
  const remove = useDeleteCliente()
  const { error: showError } = useToast()
  const [editing, setEditing] = useState<Cliente | null>(null)
  const [viewing, setViewing] = useState<Cliente | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Cliente | null>(null)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')

  if (error) console.error('Erro ao carregar clientes')

  // Garantir que seja array
  const clientesList = Array.isArray(clientes) ? clientes : []

  const openCreate = () => { setEditing(null); setOpen(true) }
  const openEdit = (c: Cliente) => { setEditing(c); setOpen(true) }
  const close = () => setOpen(false)
  const onSubmit = (data: ClienteFormData) => {
    const clean = (value: string | null | undefined) => (value ?? '').trim()
    const clientData: ClienteFormData = {
      nome: clean(data.nome), email: clean(data.email), telefone: clean(data.telefone),
      cpfCnpj: clean(data.cpfCnpj), cep: clean(data.cep), endereco: clean(data.endereco),
      cidade: clean(data.cidade), estado: clean(data.estado).toUpperCase(),
      observacoes: clean(data.observacoes), rg: clean(data.rg), orgaoExpedidor: clean(data.orgaoExpedidor),
      nacionalidade: clean(data.nacionalidade), estadoCivil: clean(data.estadoCivil), profissao: clean(data.profissao),
      dataNascimento: clean(data.dataNascimento), razaoSocial: clean(data.razaoSocial), nomeFantasia: clean(data.nomeFantasia),
      inscricaoEstadual: clean(data.inscricaoEstadual), inscricaoMunicipal: clean(data.inscricaoMunicipal),
      representanteLegal: clean(data.representanteLegal), whatsapp: clean(data.whatsapp),
    }
    const options = { onSuccess: close, onError: (error: unknown) => {
      showError(safeApiErrorMessage(error, 'Não foi possível salvar as informações do cliente.'))
    } }
    if (editing) update.mutate({ id: editing.id, data: clientData }, options)
    else create.mutate(clientData, options)
  }

  const filtered = clientesList.filter((c) =>
    (c?.nome && c.nome.toLowerCase().includes(search.toLowerCase())) ||
    (c?.email && c.email.toLowerCase().includes(search.toLowerCase()))
  )

  const stats = [
    { label: 'Total de clientes', value: clientesList.length, icon: UserCheck, tone: 'text-indigo-600 dark:text-indigo-300' },
    { label: 'Com telefone', value: clientesList.filter((c) => c?.telefone).length, icon: Phone, tone: 'text-teal-700 dark:text-teal-300' },
    { label: 'Com CPF/CNPJ', value: clientesList.filter((c) => c?.cpfCnpj).length, icon: Fingerprint, tone: 'text-amber-700 dark:text-amber-300' },
    { label: 'Com endereço', value: clientesList.filter((c) => c?.endereco).length, icon: MapPin, tone: 'text-blue-700 dark:text-blue-300' },
  ]

  return (
    <div className="kea-process-page kea-clients-page">
      <TopBar title="" hideModuleBar />
      <div className="kea-process-content">
        <PageBanner
          title="Clientes"
          description="Gerencie sua carteira de clientes e mantenha os dados organizados."
          action={<Button icon={<Plus size={15} />} onClick={openCreate}>Novo Cliente</Button>}
        />
        <section aria-label="Indicadores de clientes" aria-busy={isLoading} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map(({ label, value, icon: Icon, tone }) => <Card key={label} className="min-h-[88px] p-3.5 sm:min-h-[96px] sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0"><CardTitle className="text-xs font-medium text-slate-600 dark:text-slate-300">{label}</CardTitle><p className="mt-1 text-xl font-semibold tabular-nums text-slate-900 dark:text-white sm:text-2xl">{isLoading || error ? '—' : value}</p></div>
              <Icon size={19} className={`mr-1 shrink-0 ${tone}`} aria-hidden="true"/>
            </div>
          </Card>)}
        </section>

        <Card className="overflow-hidden">
          <CardHeader className="flex-row items-center gap-3 border-b border-slate-200 p-4 dark:border-slate-700">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-teal-600 dark:text-teal-300" aria-hidden="true" />
              <Input
                type="search"
                aria-label="Buscar clientes por nome ou email"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nome ou e-mail..."
                className="pl-10"
              />
            </div>
          </CardHeader>
          <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
                <tr className="border-b border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50">
                {['Cliente', 'E-mail', 'Telefone', 'CPF/CNPJ', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                [...Array(4)].map((_, i) => <SkeletonRow key={i} />)
              ) : filtered.length === 0 ? (
                <tr><td colSpan={5}><EmptyState message="Nenhum cliente encontrado" icon={<UserCheck size={28} className="text-gray-300" />} /></td></tr>
              ) : (
                <AnimatePresence>
                  {filtered.map((c, i) => {
                    const initials = c.nome.split(' ').map((n) => n[0]).slice(0, 2).join('')
                    return (
                      <motion.tr
                        key={c.id}
                        className="group border-b border-slate-200 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/60"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.04 }}
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-xs font-bold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200">
                              {initials}
                            </div>
                            <span className="font-semibold text-gray-800 dark:text-white">{c.nome}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                            <Mail size={13} className="text-blue-600 dark:text-blue-300" />{c.email}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          {c.telefone
                            ? <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300"><Phone size={13} className="text-teal-700 dark:text-teal-300" />{c.telefone}</div>
                            : <span className="text-gray-300 dark:text-slate-600">—</span>}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300">{c.cpfCnpj ?? <span className="text-slate-400">—</span>}</td>
                        <td className="px-4 py-3.5">
                          <div className="flex gap-1.5 justify-end">
                            <button type="button" onClick={() => setViewing(c)} aria-label={`Ver detalhes de ${c.nome}`} className="grid size-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800" title="Ver detalhes"><Eye size={15} aria-hidden="true" /></button>
                            <button type="button" onClick={() => openEdit(c)} aria-label={`Editar ${c.nome}`} className="grid size-9 place-items-center rounded-lg border border-slate-200 bg-white text-blue-600 transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-300 dark:hover:bg-blue-950/50" title="Editar"><Pencil size={15} /></button>
                            <button type="button" onClick={() => setConfirmDelete(c)} aria-label={`Excluir ${c.nome}`} className="grid size-9 place-items-center rounded-lg border border-slate-200 bg-white text-rose-600 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-rose-500 dark:border-slate-700 dark:bg-slate-900 dark:text-rose-300 dark:hover:bg-rose-950/50" title="Excluir"><Trash2 size={15} /></button>
                          </div>
                        </td>
                      </motion.tr>
                    )
                  })}
                </AnimatePresence>
              )}
            </tbody>
          </table>
          </div>
        </Card>
      </div>

      {confirmDelete && (
        <Modal title="Confirmar Exclusão" onClose={() => setConfirmDelete(null)} size="sm">
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-4 bg-red-50 rounded-xl">
              <AlertTriangle size={20} className="text-red-500 shrink-0" />
              <p className="text-sm text-red-700">Tem certeza que deseja excluir <strong>{confirmDelete.nome}</strong>? Esta ação não pode ser desfeita.</p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirmDelete(null)}>Cancelar</Button>
              <Button variant="danger" icon={<Trash2 size={14} />} loading={remove.isPending} onClick={() => remove.mutate(confirmDelete.id, { onSuccess: () => setConfirmDelete(null) })}>Excluir</Button>
            </div>
          </div>
        </Modal>
      )}

      {open && <ClienteFormModal
        title={editing ? 'Editar Cliente' : 'Novo Cliente'}
        subtitle={editing ? `Editando: ${editing.nome}` : 'Cadastre um novo cliente'}
        initialData={editing ?? undefined}
        onClose={close}
        onSubmit={onSubmit}
        loading={create.isPending || update.isPending}
      />}
      {viewing && <ClienteDetailsModal cliente={viewing} onClose={() => setViewing(null)} />}
    </div>
  )
}
