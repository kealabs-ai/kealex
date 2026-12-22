import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, CalendarDays, Camera, ChevronLeft, ChevronRight, CreditCard, History, KeyRound, LoaderCircle, Mail, Pencil, Plus, Save, Search, ShieldCheck, Trash2, UserRound } from 'lucide-react'
import { motion } from 'framer-motion'
import { TopBar } from '../components/TopBar'
import { AssinaturaModal } from '../components/AssinaturaModal'
import { Modal } from '../components/Modal'
import { assinaturaApi, PLANOS_CONFIG, type BillingProfile } from '../api/assinatura'
import { usuariosApi, type ChavePublicaIntegracao } from '../api/usuarios'
import { useAuth } from '../context/useAuth'
import { useToast } from '../components/Toast'
import { PROFILE_AVATARS, ProfileAvatar } from '../components/ProfileAvatar'
import { safeApiErrorMessage } from '../utils/safeApiErrorMessage'
import { configuracoesApi, type UserIaApiKey } from '../api/configuracoes'
import { providerLabel } from '../utils/iaProviders'
import { IaCredentialForm } from '../components/MinhaIAKeysSection'
import { useAIPolicy } from '../hooks/useAIPolicy'
import { canManagePersonalAiKeys } from '../utils/roleAccess'

type KeyRow = { kind: 'integracao'; item: ChavePublicaIntegracao } | { kind: 'ia'; item: UserIaApiKey }

function keyRowSearchText(row: KeyRow): string {
  if (row.kind === 'integracao') return `${row.item.orgao} ${row.item.chavePublica}`
  return `${providerLabel(row.item.provider)} ${row.item.tipo === 'modelo' ? row.item.model : ''} ${row.item.api_key_masked} credencial de IA`
}

export function PerfilPage() {
  const { user, updateUser } = useAuth()
  const queryClient = useQueryClient()
  const { success: toastSuccess, error: toastError } = useToast()
  const [nome, setNome] = useState(user?.nome ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [orgao, setOrgao] = useState('Tribunais Superiores')
  const [chavePublica, setChavePublica] = useState('')
  const [publicKeySearch, setPublicKeySearch] = useState('')
  const [publicKeyPage, setPublicKeyPage] = useState(1)
  const [editingPublicKeyId, setEditingPublicKeyId] = useState<string | null>(null)
  const [publicKeyModalOpen, setPublicKeyModalOpen] = useState(false)
  const [publicKeyKind, setPublicKeyKind] = useState<'integracao' | 'ia'>('integracao')
  const [editingIaKey, setEditingIaKey] = useState<UserIaApiKey | null>(null)
  const { data: aiPolicy } = useAIPolicy()
  const aiAllowed = canManagePersonalAiKeys(user?.role, aiPolicy?.allowed_menus)
  const [tenantForm, setTenantForm] = useState<BillingProfile | null>(null)
  const [planModalOpen, setPlanModalOpen] = useState(false)
  const [releaseNotesOpen, setReleaseNotesOpen] = useState(false)
  const photoInputRef = useRef<HTMLInputElement>(null)

  const { data: billingStatus, isLoading: loadingBilling } = useQuery({
    queryKey: ['billing-status'],
    queryFn: () => assinaturaApi.billingStatus(user?.accessToken),
    enabled: Boolean(user),
  })
  const { data: tenantProfile, isLoading: loadingTenantProfile, isError: tenantProfileError } = useQuery({
    queryKey: ['billing-profile', user?.tenantId],
    queryFn: assinaturaApi.billingProfile,
    enabled: Boolean(user),
    staleTime: 5 * 60 * 1000,
  })
  const { data: publicKeys = [], isLoading: loadingPublicKeys } = useQuery({
    queryKey: ['public-keys', user?.id],
    queryFn: usuariosApi.listarChavesPublicas,
    enabled: Boolean(user),
  })
  const { data: minhasChavesIa = [], isLoading: loadingIaKeys } = useQuery({
    queryKey: ['minhas-chaves-ia'],
    queryFn: configuracoesApi.getMyIaKeys,
    enabled: Boolean(user) && aiAllowed,
  })
  useEffect(() => {
    setNome(user?.nome ?? '')
    setEmail(user?.email ?? '')
  }, [user?.nome, user?.email])

  useEffect(() => {
    if (tenantProfile) setTenantForm(tenantProfile)
  }, [tenantProfile])

  const profileMutation = useMutation({
    mutationFn: () => usuariosApi.update(user!.id, { nome: nome.trim(), email: email.trim() }),
    onSuccess: (updated) => {
      updateUser({ nome: updated.nome, email: updated.email })
      queryClient.invalidateQueries({ queryKey: ['usuarios'] })
      toastSuccess('Dados do perfil atualizados.')
    },
    onError: (err: unknown) => {
      toastError(safeApiErrorMessage(err, 'Não foi possível atualizar os dados do perfil.'))
    },
  })

  const tenantMutation = useMutation({
    mutationFn: () => assinaturaApi.updateBillingProfile(tenantForm!),
    onSuccess: (updated) => {
      queryClient.setQueryData(['billing-profile', user?.tenantId], updated)
      setTenantForm(updated)
      toastSuccess('Dados do tenant atualizados.')
    },
    onError: (err: unknown) => {
      toastError(safeApiErrorMessage(err, 'Não foi possível atualizar os dados do tenant.'))
    },
  })

  const publicKeyMutation = useMutation({
    mutationFn: () => {
      const data = { orgao, chavePublica: chavePublica.trim() }
      return editingPublicKeyId
        ? usuariosApi.atualizarChavePublica(editingPublicKeyId, data)
        : usuariosApi.salvarChavePublica(data)
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['public-keys', user?.id] })
      setPublicKeyModalOpen(false)
      setChavePublica('')
      setEditingPublicKeyId(null)
      toastSuccess(`Chave pública de ${saved.orgao} ${editingPublicKeyId ? 'atualizada' : 'adicionada'}.`)
    },
    onError: (err: unknown) => {
      toastError(safeApiErrorMessage(err, 'Não foi possível salvar a chave pública.'))
    },
  })

  const removePublicKeyMutation = useMutation({
    mutationFn: usuariosApi.removerChavePublica,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['public-keys', user?.id] })
      toastSuccess('Chave pública removida.')
    },
    onError: (err: unknown) => {
      toastError(safeApiErrorMessage(err, 'Não foi possível remover a chave pública.'))
    },
  })

  const removeIaKeyMutation = useMutation({
    mutationFn: (id: string) => configuracoesApi.deleteMyIaKey(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['minhas-chaves-ia'] })
      toastSuccess('Credencial de IA removida.')
    },
    onError: (err: unknown) => {
      toastError(safeApiErrorMessage(err, 'Não foi possível remover a credencial de IA.'))
    },
  })

  function openPublicKeyModal(item?: ChavePublicaIntegracao) {
    setEditingIaKey(null)
    setEditingPublicKeyId(item?.id ?? null)
    setOrgao(item?.orgao ?? 'Tribunais Superiores')
    setChavePublica(item?.chavePublica ?? '')
    setPublicKeyKind('integracao')
    setPublicKeyModalOpen(true)
  }

  function openIaKeyModal(item: UserIaApiKey) {
    setEditingIaKey(item)
    setPublicKeyKind('ia')
    setPublicKeyModalOpen(true)
  }

  function closeKeyModal() {
    setEditingIaKey(null)
    setPublicKeyModalOpen(false)
    setEditingPublicKeyId(null)
    setChavePublica('')
    setPublicKeyKind('integracao')
  }

  function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!nome.trim() || !email.trim()) {
      toastError('Informe seu nome e e-mail.')
      return
    }
    profileMutation.mutate()
  }

  function handleTenantSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!tenantForm) return
    tenantMutation.mutate()
  }

  function updateTenantField(field: keyof BillingProfile, value: string) {
    setTenantForm((current) => current ? { ...current, [field]: value } : current)
  }

  async function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toastError('Selecione um arquivo de imagem.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toastError('A foto deve ter no máximo 5 MB.')
      return
    }

    try {
      const avatarUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'))
        reader.onload = () => {
          const image = new Image()
          image.onerror = () => reject(new Error('O arquivo selecionado não é uma imagem válida.'))
          image.onload = () => {
            const size = 256
            const side = Math.min(image.naturalWidth, image.naturalHeight)
            const canvas = document.createElement('canvas')
            canvas.width = size
            canvas.height = size
            const context = canvas.getContext('2d')
            if (!context) {
              reject(new Error('Não foi possível processar a imagem.'))
              return
            }
            context.drawImage(
              image,
              (image.naturalWidth - side) / 2,
              (image.naturalHeight - side) / 2,
              side,
              side,
              0,
              0,
              size,
              size,
            )
            resolve(canvas.toDataURL('image/jpeg', 0.82))
          }
          image.src = String(reader.result)
        }
        reader.readAsDataURL(file)
      })
      updateUser({ avatarUrl, avatarId: undefined })
      toastSuccess('Foto do perfil atualizada neste dispositivo.')
    } catch (error) {
      toastError(safeApiErrorMessage(error, 'Não foi possível atualizar a foto do perfil.'))
    }
  }

  function selectAvatar(avatarId?: string) {
    updateUser({ avatarUrl: undefined, avatarId })
    toastSuccess('Avatar do perfil atualizado.')
  }

  const currentPlan = billingStatus?.plano
    ? PLANOS_CONFIG.find((plan) => plan.id === billingStatus.plano)
    : undefined
  const nextDueDate = billingStatus?.nextDueDate
  const formattedDueDate = nextDueDate
    ? (() => {
        const [year, month, day] = nextDueDate.slice(0, 10).split('-').map(Number)
        return Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day)
          ? new Date(year, month - 1, day).toLocaleDateString('pt-BR')
          : null
      })()
    : null
  const keyRows: KeyRow[] = [
    ...publicKeys.map((item) => ({ kind: 'integracao' as const, item })),
    ...minhasChavesIa.map((item) => ({ kind: 'ia' as const, item })),
  ]
  const loadingKeys = loadingPublicKeys || loadingIaKeys
  const normalizedPublicKeySearch = publicKeySearch.trim().toLocaleLowerCase('pt-BR')
  const filteredKeyRows = keyRows.filter((row) => keyRowSearchText(row).toLocaleLowerCase('pt-BR').includes(normalizedPublicKeySearch))
  const publicKeysPerPage = 5
  const publicKeyPageCount = Math.max(1, Math.ceil(filteredKeyRows.length / publicKeysPerPage))
  const currentPublicKeyPage = Math.min(publicKeyPage, publicKeyPageCount)
  const visibleKeyRows = filteredKeyRows.slice(
    (currentPublicKeyPage - 1) * publicKeysPerPage,
    currentPublicKeyPage * publicKeysPerPage,
  )

  const keyKindOptions = [
    { value: 'integracao' as const, label: 'Chave pública de integração', description: 'Chave pública de um órgão, usada nas consultas de integração.' },
    { value: 'ia' as const, label: 'Credencial de IA', description: 'Chave de provedor (ex.: Gemini, Groq) ou chave de modelo usada no chat.' },
  ].filter((option) => option.value === 'integracao' || aiAllowed)

  return (
    <div className="profile-page flex min-h-screen flex-col bg-[var(--kealex-background)] text-[var(--kealex-text)]">
      <TopBar icon={UserRound} title="Edição do perfil" subtitle="Gerencie seus dados e sua assinatura" />
      <div className="flex-1 overflow-y-auto p-5 sm:p-8">
        <div className="mx-auto max-w-4xl space-y-6">
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-[var(--kealex-border)] bg-[var(--kealex-surface)] p-6 shadow-[var(--kealex-shadow-card)] sm:p-8"
          >
            <div className="-mx-6 -mt-6 mb-16 h-28 rounded-t-2xl bg-gradient-to-r from-[#102B46] via-[#0B5468] to-[#087E96] sm:-mx-8 sm:-mt-8 sm:mb-14" aria-hidden="true" />
            <div className="-mt-20 flex flex-col gap-6 sm:-mt-16 sm:flex-row sm:items-end">
              <ProfileAvatar user={user} className="h-24 w-24 rounded-2xl text-2xl shadow-lg ring-4 ring-[var(--kealex-surface)]" iconSize={36} />
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold tracking-tight text-[var(--kealex-navy)] dark:text-white">Foto do perfil</h2>
                <p className="mt-1 text-sm text-[var(--kealex-text-muted)]">Envie uma foto ou escolha um avatar jurídico.</p>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                  aria-label="Selecionar foto do perfil"
                />
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="mt-3 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#102B46] to-[#087E96] px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#087E96]/30 transition-all hover:shadow-[#087E96]/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#087E96]/25"
                >
                  <Camera size={16} /> Enviar foto
                </button>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3" role="group" aria-label="Escolher avatar jurídico">
              <button
                type="button"
                onClick={() => selectAvatar()}
                aria-label="Usar iniciais do nome"
                aria-pressed={!user?.avatarUrl && !user?.avatarId}
                className={`flex h-12 w-12 items-center justify-center rounded-xl bg-[#087E96] text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#087E96]/25 ${!user?.avatarUrl && !user?.avatarId ? 'ring-2 ring-[#087E96] ring-offset-2 dark:ring-offset-slate-800' : 'opacity-70 hover:opacity-100'}`}
              >
                {user?.nome?.split(' ').map((part) => part[0]).slice(0, 2).join('') ?? '?'}
              </button>
              {PROFILE_AVATARS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => selectAvatar(id)}
                  aria-label={`Usar avatar: ${label}`}
                  aria-pressed={!user?.avatarUrl && user?.avatarId === id}
                  className={`flex h-12 w-12 items-center justify-center rounded-xl bg-[#087E96] text-white transition-opacity focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#087E96]/25 ${!user?.avatarUrl && user?.avatarId === id ? 'ring-2 ring-[#087E96] ring-offset-2 dark:ring-offset-slate-800' : 'opacity-70 hover:opacity-100'}`}
                >
                  <Icon size={21} />
                </button>
              ))}
            </div>
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.03 }}
            className="rounded-2xl border border-[var(--kealex-border)] bg-[var(--kealex-surface)] p-6 shadow-[var(--kealex-shadow-card)] sm:p-8"
          >
            <div className="mb-6 flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#087E96]/10 text-[#087E96] dark:bg-[#087E96]/15 dark:text-[#4fc3d6]">
                <KeyRound size={19} />
              </div>
              <div>
                <h2 className="text-lg font-bold tracking-tight text-[var(--kealex-navy)] dark:text-white">Chaves públicas de integração</h2>
                <p className="mt-1 text-sm text-[var(--kealex-text-muted)]">Cadastre a chave pública de cada órgão para integração, ou uma credencial de IA para o chat.</p>
              </div>
            </div>
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <label className="relative block w-full sm:max-w-md">
                <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--kealex-text-muted)]" />
                <input
                  type="search"
                  value={publicKeySearch}
                  onChange={(event) => { setPublicKeySearch(event.target.value); setPublicKeyPage(1) }}
                  placeholder="Buscar por órgão, provedor ou chave"
                  aria-label="Buscar chaves e credenciais por órgão, provedor ou chave"
                  className="w-full rounded-xl border border-[var(--kealex-border)] bg-white py-2.5 pl-10 pr-4 text-sm text-slate-800 outline-none transition focus:border-[#087E96]/40 focus:ring-2 focus:ring-[#087E96]/10 dark:border-[rgba(190,210,235,.13)] dark:bg-[#0b1e33] dark:text-[#d2e2f4]"
                />
              </label>
              <button type="button" onClick={() => openPublicKeyModal()} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#102B46] to-[#087E96] px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#087E96]/30 transition-all hover:shadow-[#087E96]/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#087E96]/25">
                <Plus size={16} /> Adicionar chave
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] dark:border-white/10">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-[#F5F8FC] text-xs uppercase tracking-wide text-[var(--kealex-text-muted)] dark:bg-[#0b1e33] dark:text-slate-400">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Órgão ou provedor</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Chave</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10">
                  {loadingKeys ? (
                    <tr><td colSpan={3} className="px-4 py-8 text-center text-[var(--kealex-text-muted)] dark:text-slate-400">Carregando chaves cadastradas…</td></tr>
                  ) : keyRows.length === 0 ? (
                    <tr><td colSpan={3} className="px-4 py-8 text-center text-[var(--kealex-text-muted)] dark:text-slate-400">Nenhuma chave ou credencial cadastrada.</td></tr>
                  ) : filteredKeyRows.length === 0 ? (
                    <tr><td colSpan={3} className="px-4 py-8 text-center text-[var(--kealex-text-muted)] dark:text-slate-400">Nenhuma chave corresponde à busca.</td></tr>
                  ) : visibleKeyRows.map((row) => {
                    const isIa = row.kind === 'ia'
                    const name = row.kind === 'ia'
                      ? `${providerLabel(row.item.provider)} · ${row.item.tipo === 'modelo' ? row.item.model : 'Chave de provedor'}`
                      : row.item.orgao
                    return (
                    <tr key={`${row.kind}-${row.item.id}`} className="bg-white dark:bg-[#102238]">
                      <td className="px-4 py-3">
                        <span className="block font-semibold text-[var(--kealex-text)] dark:text-[#d2e2f4]">{name}</span>
                        {row.kind === 'ia' && (
                          <span className="mt-1 block text-xs text-[var(--kealex-text-muted)]">Credencial de IA · {row.item.is_active ? 'Ativa' : 'Inativa'}</span>
                        )}
                      </td>
                      <td className="max-w-xl break-all px-4 py-3 font-mono text-xs text-[var(--kealex-text-muted)]">{row.kind === 'ia' ? row.item.api_key_masked : row.item.chavePublica}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => { if (row.kind === 'ia') openIaKeyModal(row.item); else openPublicKeyModal(row.item) }} aria-label={`Editar ${isIa ? 'credencial' : 'chave'} de ${name}`} className="rounded-lg p-2 text-[#087E96] transition-colors hover:bg-[#087E96]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087E96]/40 dark:text-[#4fc3d6] dark:hover:bg-[#087E96]/15">
                            <Pencil size={16} />
                          </button>
                          <button type="button" onClick={() => {
                            if (!window.confirm(isIa ? `Remover a credencial de ${name}?` : `Remover a chave pública de ${name}?`)) return
                            if (row.kind === 'ia') removeIaKeyMutation.mutate(row.item.id)
                            else removePublicKeyMutation.mutate(row.item.id)
                          }} disabled={removePublicKeyMutation.isPending || removeIaKeyMutation.isPending} aria-label={`Remover ${isIa ? 'credencial' : 'chave'} de ${name}`} className="rounded-lg p-2 text-[#DC3545] transition-colors hover:bg-[#DC3545]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC3545]/40 disabled:opacity-50 dark:hover:bg-[#DC3545]/15">
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {!loadingKeys && filteredKeyRows.length > 0 && (
              <div className="mt-4 flex flex-col gap-3 text-sm text-[var(--kealex-text-muted)] sm:flex-row sm:items-center sm:justify-between">
                <p aria-live="polite">
                  Exibindo {(currentPublicKeyPage - 1) * publicKeysPerPage + 1}–{Math.min(currentPublicKeyPage * publicKeysPerPage, filteredKeyRows.length)} de {filteredKeyRows.length} {filteredKeyRows.length === 1 ? 'chave' : 'chaves'}
                </p>
                <nav aria-label="Paginação das chaves públicas" className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPublicKeyPage((page) => Math.max(1, page - 1))}
                    disabled={currentPublicKeyPage === 1}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-3 py-2 font-medium text-[var(--kealex-text)] transition hover:bg-[var(--kealex-background)] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:text-[#d2e2f4] dark:hover:bg-slate-800"
                  >
                    <ChevronLeft size={16} /> Anterior
                  </button>
                  <span className="min-w-20 text-center" aria-current="page">{currentPublicKeyPage} / {publicKeyPageCount}</span>
                  <button
                    type="button"
                    onClick={() => setPublicKeyPage((page) => Math.min(publicKeyPageCount, page + 1))}
                    disabled={currentPublicKeyPage >= publicKeyPageCount}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-3 py-2 font-medium text-[var(--kealex-text)] transition hover:bg-[var(--kealex-background)] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:text-[#d2e2f4] dark:hover:bg-slate-800"
                  >
                    Próxima <ChevronRight size={16} />
                  </button>
                </nav>
              </div>
            )}
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-[var(--kealex-border)] bg-[var(--kealex-surface)] p-6 shadow-[var(--kealex-shadow-card)] sm:p-8"
          >
            <div className="mb-6 flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#087E96]/10 text-[#087E96] dark:bg-[#087E96]/15 dark:text-[#4fc3d6]">
                <UserRound size={19} />
              </div>
              <div>
                <h2 className="text-lg font-bold tracking-tight text-[var(--kealex-text)]">Dados pessoais</h2>
                <p className="mt-1 text-sm text-[var(--kealex-text-muted)]">Atualize as informações da sua conta.</p>
              </div>
            </div>

            <form onSubmit={handleProfileSubmit} className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-[var(--kealex-text)]">Nome</span>
                  <div className="flex items-center gap-3 rounded-xl border border-[var(--kealex-input-border)] bg-[var(--kealex-input-bg)] px-4 py-3 transition-colors focus-within:border-[#087E96] focus-within:ring-2 focus-within:ring-[#087E96]/25">
                    <UserRound size={16} className="shrink-0 text-[var(--kealex-text-muted)]" />
                    <input
                      value={nome}
                      onChange={(event) => setNome(event.target.value)}
                      autoComplete="name"
                      required
                      className="min-w-0 flex-1 bg-transparent text-sm font-medium text-[var(--kealex-text)] outline-none placeholder:text-[var(--kealex-text-muted)]"
                    />
                  </div>
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-[var(--kealex-text)]">E-mail</span>
                  <div className="flex items-center gap-3 rounded-xl border border-[var(--kealex-input-border)] bg-[var(--kealex-input-bg)] px-4 py-3 transition-colors focus-within:border-[#087E96] focus-within:ring-2 focus-within:ring-[#087E96]/25">
                    <Mail size={16} className="shrink-0 text-[var(--kealex-text-muted)]" />
                    <input
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      autoComplete="email"
                      required
                      className="min-w-0 flex-1 bg-transparent text-sm font-medium text-[var(--kealex-text)] outline-none placeholder:text-[var(--kealex-text-muted)]"
                    />
                  </div>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-5 dark:border-white/10">
                <div className="flex items-center gap-2 text-xs text-[var(--kealex-text-muted)]">
                  <ShieldCheck size={15} className="text-[#087E96] dark:text-[#4fc3d6]" />
                  Alterações salvas na sua conta
                </div>
                <button
                  type="submit"
                  disabled={profileMutation.isPending || (nome === user?.nome && email === user?.email)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#102B46] to-[#087E96] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#087E96]/30 transition-all hover:shadow-[#087E96]/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#087E96]/25 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {profileMutation.isPending ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />}
                  Salvar alterações
                </button>
              </div>
            </form>
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.04 }}
            className="rounded-2xl border border-[var(--kealex-border)] bg-[var(--kealex-surface)] p-6 shadow-[var(--kealex-shadow-card)] sm:p-8"
          >
            <div className="mb-6 flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#087E96]/10 text-[#087E96] dark:bg-[#087E96]/15 dark:text-[#4fc3d6]">
                <Building2 size={19} />
              </div>
              <div>
                <h2 className="text-lg font-bold tracking-tight text-[var(--kealex-text)]">Dados do tenant</h2>
                <p className="mt-1 text-sm text-[var(--kealex-text-muted)]">Informações cadastrais vinculadas à conta e à cobrança.</p>
              </div>
            </div>

            {loadingTenantProfile ? (
              <div className="flex items-center gap-2 py-2 text-sm text-[var(--kealex-text-muted)]" role="status">
                <LoaderCircle size={16} className="animate-spin" /> Carregando dados do tenant…</div>
            ) : tenantProfileError ? (
              <p className="text-sm text-[var(--kealex-text-muted)]" role="alert">Não foi possível carregar os dados cadastrais do tenant.</p>
            ) : tenantForm ? (
              <form onSubmit={handleTenantSubmit} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <TenantField label="Titular / organização" value={tenantForm.name} onChange={(value) => updateTenantField('name', value)} />
                  <TenantField label="E-mail de cobrança" type="email" value={tenantForm.email} onChange={(value) => updateTenantField('email', value)} />
                  <TenantField
                    label="CPF / CNPJ"
                    value={tenantForm.billing_cpf_cnpj || tenantForm.cpfCnpj}
                    onChange={(value) => setTenantForm((current) => current ? { ...current, cpfCnpj: value, billing_cpf_cnpj: value } : current)}
                  />
                  <TenantField
                    label="Telefone"
                    value={tenantForm.mobilePhone || tenantForm.phone}
                    onChange={(value) => setTenantForm((current) => current ? { ...current, phone: value, mobilePhone: value } : current)}
                  />
                  <TenantField label="CEP" value={tenantForm.postalCode} onChange={(value) => updateTenantField('postalCode', value)} />
                  <TenantField label="Endereço" value={tenantForm.address} onChange={(value) => updateTenantField('address', value)} />
                  <TenantField label="Número" value={tenantForm.addressNumber} onChange={(value) => updateTenantField('addressNumber', value)} />
                  <TenantField label="Complemento" value={tenantForm.addressComplement} onChange={(value) => updateTenantField('addressComplement', value)} />
                  <TenantField label="Bairro" value={tenantForm.neighborhood} onChange={(value) => updateTenantField('neighborhood', value)} />
                  <TenantField label="Cidade" value={tenantForm.city} onChange={(value) => updateTenantField('city', value)} />
                  <TenantField label="Estado" value={tenantForm.state} onChange={(value) => updateTenantField('state', value)} />
                  <div>
                    <span className="mb-2 block text-sm font-semibold text-[var(--kealex-text)]">ID do tenant</span>
                    <p className="rounded-xl border border-[var(--kealex-input-border)] bg-[var(--kealex-input-bg)] px-4 py-3 text-sm text-[var(--kealex-text-muted)]" aria-readonly="true">{user?.tenantId ?? '—'}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-5 dark:border-white/10">
                  <div className="flex items-center gap-2 text-xs text-[var(--kealex-text-muted)]">
                    <ShieldCheck size={15} className="text-[#087E96] dark:text-[#4fc3d6]" />
                    O ID do tenant não pode ser alterado
                  </div>
                  <button
                    type="submit"
                    disabled={tenantMutation.isPending}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#102B46] to-[#087E96] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#087E96]/30 transition-all hover:shadow-[#087E96]/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#087E96]/25 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {tenantMutation.isPending ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />}
                    Salvar dados do tenant
                  </button>
                </div>
              </form>
            ) : (
              <p className="text-sm text-[var(--kealex-text-muted)]">Ainda não há dados cadastrais de cobrança para este tenant.</p>
            )}
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
            className="rounded-2xl border border-[var(--kealex-border)] bg-[var(--kealex-surface)] p-6 shadow-[var(--kealex-shadow-card)] sm:p-8"
          >
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#087E96]/10 text-[#087E96] dark:bg-[#087E96]/15 dark:text-[#4fc3d6]">
                  <CreditCard size={19} />
                </div>
                <div>
                  <h2 className="text-lg font-bold tracking-tight text-[var(--kealex-navy)] dark:text-white">Plano e assinatura</h2>
                  {loadingBilling ? (
                    <p className="mt-1 text-sm text-[var(--kealex-text-muted)]">Carregando informações da assinatura…</p>
                  ) : (
                    <div className="mt-2 space-y-1 text-sm text-[var(--kealex-text-muted)]">
                      <p>Plano atual: <strong className="font-semibold text-[var(--kealex-text)] dark:text-[#d2e2f4]">{currentPlan?.nome ?? (billingStatus?.status === 'trial' ? 'Período de teste' : billingStatus?.plano ?? 'Sem plano ativo')}</strong></p>
                      {formattedDueDate && (
                        <p className="flex items-center gap-1.5">
                          <CalendarDays size={14} /> Próxima renovação: {formattedDueDate}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPlanModalOpen(true)}
                className="shrink-0 rounded-xl border border-[#087E96]/40 px-4 py-2.5 text-sm font-semibold text-[#087E96] transition-colors hover:bg-[#087E96]/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#087E96]/25 dark:border-[#087E96]/40/30 dark:text-[#4fc3d6] dark:hover:bg-[#087E96]/100/10"
              >
                Ajustar plano
              </button>
            </div>
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 }}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--kealex-border)] bg-white p-6 shadow-sm dark:border-[rgba(190,210,235,.13)] dark:bg-[#102238] sm:flex-row sm:items-center sm:p-8"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#087E96]/10 text-[#087E96] dark:bg-[#087E96]/15 dark:text-[#4fc3d6]">
                <History size={19} />
              </div>
              <div>
                <h2 className="text-lg font-bold tracking-tight text-[var(--kealex-navy)] dark:text-white">Versão do Kealex</h2>
                <p className="mt-1 text-sm text-[var(--kealex-text-muted)]">Versão atual: V. 1.3.0</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReleaseNotesOpen(true)}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#087E96]/40 px-4 py-2.5 text-sm font-semibold text-[#087E96] transition-colors hover:bg-[#087E96]/10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#087E96]/25 dark:border-[#087E96]/40/30 dark:text-[#4fc3d6] dark:hover:bg-[#087E96]/100/10"
            >
              <History size={16} /> Notas da versão
            </button>
          </motion.section>
        </div>
      </div>
      {publicKeyModalOpen && (
        <Modal
          title={editingIaKey ? 'Editar credencial de IA' : editingPublicKeyId ? 'Editar chave pública' : 'Adicionar chave'}
          subtitle={editingIaKey ? 'Altere o modelo ou informe uma nova chave. Sem nova chave, a atual é mantida.' : editingPublicKeyId ? 'Informe o órgão e a chave usada na integração.' : 'Escolha o tipo de chave antes de preencher os dados.'}
          onClose={closeKeyModal}
          size="lg"
        >
          {!editingPublicKeyId && !editingIaKey && (
            <fieldset className="px-5 pt-5">
              <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--kealex-text-muted)]">Tipo de chave</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {keyKindOptions.map((option) => (
                  <label key={option.value} className={`flex cursor-pointer flex-col gap-1 rounded-xl border p-3 transition-colors ${publicKeyKind === option.value ? 'border-[#087E96] bg-[#087E96]/5 ring-2 ring-[#087E96]/15' : 'border-[var(--kealex-border)] hover:border-[#087E96]/50'}`}>
                    <span className="flex items-center gap-2">
                      <input type="radio" name="tipo-chave-perfil" value={option.value} checked={publicKeyKind === option.value} onChange={() => setPublicKeyKind(option.value)} className="accent-[#087E96]" />
                      <span className="text-sm font-semibold text-[var(--kealex-text)]">{option.label}</span>
                    </span>
                    <span className="text-xs text-[var(--kealex-text-muted)]">{option.description}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {publicKeyKind === 'ia' ? (
            <div className="p-5">
              <IaCredentialForm editing={editingIaKey} onDone={closeKeyModal} />
            </div>
          ) : (
          <form onSubmit={(event) => {
            event.preventDefault()
            if (publicKeys.some((item) => item.orgao === orgao && item.id !== editingPublicKeyId)) {
              toastError('Já existe uma chave cadastrada para este órgão.')
              return
            }
            if (chavePublica.trim()) publicKeyMutation.mutate()
          }} className="space-y-4 p-5">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-[var(--kealex-text)]">Órgão</span>
              <select value={orgao} onChange={(event) => setOrgao(event.target.value)} required className="w-full rounded-xl bg-slate-100 px-4 py-3 text-sm font-medium text-slate-800 outline-none focus:ring-2 focus:ring-[#087E96]/10 dark:bg-[#0b1e33] dark:text-[#d2e2f4]">
                {['Tribunais Superiores', 'Justiça Federal', 'Justiça Estadual', 'Justiça do Trabalho', 'Justiça Eleitoral', 'Justiça Militar'].map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-[var(--kealex-text)]">Chave Pública</span>
              <textarea value={chavePublica} onChange={(event) => setChavePublica(event.target.value)} rows={5} required maxLength={10000} placeholder="Cole a chave pública do órgão" className="w-full resize-y rounded-xl bg-slate-100 px-4 py-3 font-mono text-sm text-slate-800 outline-none placeholder:font-sans placeholder:text-slate-500 focus:ring-2 focus:ring-[#087E96]/10 dark:bg-[#0b1e33] dark:text-[#d2e2f4] dark:placeholder:text-slate-400" />
            </label>
            <div className="flex justify-end gap-3 border-t border-[#E2E8F0] pt-4 dark:border-white/10">
              <button type="button" onClick={closeKeyModal} className="rounded-xl border border-[#CBD5E1] px-4 py-2.5 text-sm font-semibold text-[#475569] hover:bg-[var(--kealex-background)] dark:border-slate-600 dark:text-[#d2e2f4] dark:hover:bg-slate-700">Cancelar</button>
              <button type="submit" disabled={!chavePublica.trim() || publicKeyMutation.isPending} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#102B46] to-[#087E96] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#087E96]/30 transition-all hover:shadow-[#087E96]/40 disabled:cursor-not-allowed disabled:opacity-50">
                {publicKeyMutation.isPending ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />}
                {editingPublicKeyId ? 'Salvar edição' : 'Adicionar chave'}
              </button>
            </div>
          </form>
          )}
        </Modal>
      )}
      <AssinaturaModal open={planModalOpen} onClose={() => setPlanModalOpen(false)} />
      {releaseNotesOpen && (
        <Modal
          title="Notas da versão"
          subtitle="Kealex — V. 1.3.0 · 29/10/2026"
          onClose={() => setReleaseNotesOpen(false)}
          size="md"
        >
          <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-white">Novos recursos de IA e melhorias no chat.</p>
            <ul className="list-disc space-y-2 pl-5">
              <li>Usuários podem cadastrar e gerenciar chaves pessoais de IA, separadas por provedor e modelo; os segredos ficam criptografados no backend.</li>
              <li>Agentes aceitam modelos de OpenAI, Anthropic, Google, Groq, Cerebras e DeepSeek, com validação de compatibilidade e atualização da lista pela chave informada.</li>
              <li>O chat usa o modelo configurado no agente e apresenta uma mensagem específica quando o acesso ao Groq é bloqueado pelo Cloudflare.</li>
              <li>Áreas de processos, clientes, documentos, prazos e atividades.</li>
              <li>Gestão financeira, cobranças, usuários, audiências e intimações.</li>
              <li>Administração, perfil do usuário e recursos de inteligência artificial.</li>
              <li>Timeline processual integrada à seção “Fase atual”, com avanço de fase conforme as permissões do usuário.</li>
              <li>Páginas públicas de apresentação, assinatura, termos de uso e privacidade.</li>
            </ul>
          </div>
        </Modal>
      )}
    </div>
  )
}

function TenantField({
  label,
  value,
  onChange,
  type = 'text',
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-[var(--kealex-text)]">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-[var(--kealex-input-border)] bg-[var(--kealex-input-bg)] px-4 py-3 text-sm font-medium text-[var(--kealex-text)] outline-none transition-colors placeholder:text-[var(--kealex-text-muted)] focus:border-[#087E96] focus:ring-2 focus:ring-[#087E96]/25"
      />
    </label>
  )
}
