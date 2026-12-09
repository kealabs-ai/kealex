import { useEffect, useMemo, useState, type FormEvent, type CSSProperties, type DragEvent as ReactDragEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, CalendarDays, Check, ClipboardList, Clock3, GripVertical, Loader2, Pencil, Plus, Trash2, Search, SlidersHorizontal, X, LayoutGrid, List, Paperclip, FileText } from 'lucide-react'
import { useActivities, useActivityColumns, useCreateActivity, useCreateActivityColumn, useDeleteActivity, useDeleteActivityColumn, useUpdateActivity, useUpdateActivityColumn, ACTIVITY_COLUMNS_KEY } from '../hooks/useActivities'
import type { ActivityColumnPayload, ActivityPayload } from '../api/activities'
import { PageBanner } from '../components/PageBanner'
import { TopBar } from '../components/TopBar'
import { Button } from '../components/UI'
import { Input } from '@/components/ui/input'
import { Modal } from '../components/Modal'
import { useToast } from '../components/Toast'
import type { Activity, ActivityColumn, ActivityPriority, ActivityStatus } from '../types'
import { useAuth } from '../context/useAuth'
import { safeApiErrorMessage } from '../utils/safeApiErrorMessage'
import { analyzeAttachments } from '../utils/aiAttachments'
import { motion, useReducedMotion } from 'framer-motion'
import './ActivitiesPage.css'

type ActivitiesView = 'kanban' | 'list'
type ActivityMetric = 'all' | 'pending' | 'inProgress' | 'done' | 'overdue' | 'dueSoon'

const DEFAULT_COLUMNS: ActivityColumn[] = [
  { id: 'todo', title: 'A Fazer', color: '#087E96', position: 0, createdAt: '', updatedAt: '' },
  { id: 'in_progress', title: 'Em Andamento', color: '#D97706', position: 1, createdAt: '', updatedAt: '' },
  { id: 'done', title: 'Concluído', color: '#16834F', position: 2, createdAt: '', updatedAt: '' },
]
const COLUMN_COLORS = ['#087E96', '#075DE8', '#7C3AED', '#D97706', '#E11D48', '#16834F', '#475569', '#B45309']

const PRIORITIES: { id: ActivityPriority; label: string }[] = [
  { id: 'baixa', label: 'Baixa' },
  { id: 'media', label: 'Média' },
  { id: 'alta', label: 'Alta' },
]

const EMPTY_FORM: ActivityPayload = {
  title: '',
  description: '',
  status: 'todo',
  priority: 'media',
  dueDate: null,
}

function dateLabel(value: string | null) {
  if (!value) return 'Sem prazo'
  const [year, month, day] = value.slice(0, 10).split('-')
  return `${day}/${month}/${year}`
}

function columnDurationLabel(statusEnteredAt: string | null | undefined, now: number) {
  if (!statusEnteredAt) return 'Tempo não registrado'
  const enteredAt = new Date(statusEnteredAt)
  if (Number.isNaN(enteredAt.getTime())) return 'Tempo não registrado'
  const days = Math.floor(Math.max(0, now - enteredAt.getTime()) / 86_400_000)
  if (days === 0) return 'Menos de 1 dia na coluna'
  return `${days} ${days === 1 ? 'dia' : 'dias'} na coluna`
}

function columnEntryDateLabel(statusEnteredAt: string | null | undefined) {
  if (!statusEnteredAt) return 'O tempo nesta coluna será registrado após a próxima movimentação.'
  const enteredAt = new Date(statusEnteredAt)
  return Number.isNaN(enteredAt.getTime()) ? 'Data de entrada na coluna inválida.' : `Entrou na coluna em ${enteredAt.toLocaleString()}`
}

function isOverdue(activity: Activity) {
  if (!activity.dueDate || activity.status === 'done') return false
  const today = new Date()
  const localToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  return activity.dueDate.slice(0, 10) < localToday
}

function resolveColumnId(status: string, columns: ActivityColumn[]) {
  const exactMatch = columns.find((column) => column.id === status)
  if (exactMatch) return exactMatch.id

  // Recover IDs truncated by older databases where activities.status was VARCHAR(20).
  return columns.find((column) => column.id.length > status.length && column.id.startsWith(status))?.id ?? status
}

function reorderColumnList(columns: ActivityColumn[], draggedId: string, targetId: string) {
  const fromIndex = columns.findIndex((column) => column.id === draggedId)
  const toIndex = columns.findIndex((column) => column.id === targetId)
  if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return columns
  const reordered = [...columns]
  const [draggedColumn] = reordered.splice(fromIndex, 1)
  reordered.splice(toIndex, 0, draggedColumn)
  return reordered
}

function ActivityCard({
  activity,
  onEdit,
  onDelete,
  onStatusChange,
  columns,
  color,
  now,
}: {
  activity: Activity
  onEdit: (activity: Activity) => void
  onDelete: (activity: Activity) => void
  onStatusChange: (activity: Activity, status: ActivityStatus) => void
  columns: ActivityColumn[]
  color: string
  now: number
}) {
  const overdue = isOverdue(activity)
  const reduceMotion = useReducedMotion()
  const priorityClasses: Record<ActivityPriority, string> = {
    baixa: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200',
    media: 'border-amber-300 bg-amber-200 text-amber-950 dark:border-amber-700 dark:bg-amber-900/70 dark:text-amber-100',
    alta: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200',
  }
  return (
    <motion.article
      layout={!reduceMotion}
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={reduceMotion ? undefined : { y: -2 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="group rounded-xl border border-slate-200 border-l-4 bg-white p-4 shadow-sm transition-shadow hover:shadow-md dark:border-slate-700 dark:bg-slate-900"
      style={{ borderLeftColor: color }}
      draggable
      onDragStart={(event) => {
        const dragEvent = event as unknown as ReactDragEvent<HTMLElement>
        dragEvent.dataTransfer.setData('text/activity-id', activity.id)
        dragEvent.dataTransfer.effectAllowed = 'move'
      }}
      aria-label={`Atividade: ${activity.title}`}
    >
      <div className="flex items-start gap-2">
          <GripVertical size={16} className="mt-0.5 shrink-0 cursor-grab text-indigo-400 opacity-70 group-hover:opacity-100 active:cursor-grabbing dark:text-indigo-300" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${priorityClasses[activity.priority]}`}>{PRIORITIES.find((priority) => priority.id === activity.priority)?.label}</span>
            {overdue && <span className="inline-flex items-center gap-1 rounded-full border border-rose-800 bg-rose-700 px-2 py-0.5 text-[11px] font-semibold text-white dark:border-rose-400 dark:bg-rose-300 dark:text-rose-950"><Clock3 size={11}/>Atrasada</span>}
          </div>
          <h3 className="mt-2 break-words text-sm font-semibold leading-5 text-slate-900 dark:text-white">{activity.title}</h3>
        </div>
      </div>
      {activity.description && <p className="mt-3 line-clamp-3 whitespace-pre-wrap break-words text-xs leading-5 text-slate-600 dark:text-slate-300">{activity.description}</p>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className={`inline-flex items-center gap-1.5 ${overdue ? 'font-medium text-rose-700 dark:text-rose-300' : 'text-slate-500 dark:text-slate-400'}`}>
          <CalendarDays size={14} className={overdue ? 'text-rose-600 dark:text-rose-300' : 'text-indigo-600 dark:text-indigo-300'} aria-hidden="true" />{dateLabel(activity.dueDate)}
        </span>
        <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400" title={columnEntryDateLabel(activity.statusEnteredAt)}>
          <Clock3 size={14} className="text-amber-600 dark:text-amber-300" aria-hidden="true" />{columnDurationLabel(activity.statusEnteredAt, now)}
        </span>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        <label className="sr-only" htmlFor={`activity-status-${activity.id}`}>Mover {activity.title} para outra coluna</label>
        <select
          id={`activity-status-${activity.id}`}
          className="min-h-9 max-w-40 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-medium text-slate-700 outline-none focus-visible:ring-2 focus-visible:ring-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          value={resolveColumnId(activity.status, columns)}
          onChange={(event) => onStatusChange(activity, event.target.value as ActivityStatus)}
        >
          {columns.map((column) => <option key={column.id} value={column.id}>{column.title}</option>)}
        </select>
        <div className="flex items-center gap-1">
          <button type="button" className="kea-activity-icon-button" onClick={() => onEdit(activity)} aria-label={`Editar ${activity.title}`} title="Editar"><Pencil size={15} className="text-blue-600 dark:text-blue-300"/></button>
          <button type="button" className="kea-activity-icon-button is-delete" onClick={() => onDelete(activity)} aria-label={`Excluir ${activity.title}`} title="Excluir"><Trash2 size={15} className="text-rose-600 dark:text-rose-300"/></button>
        </div>
      </div>
    </motion.article>
  )
}

export function ActivitiesPage() {
  const { data, isLoading, isError, error: loadError, refetch } = useActivities()
  const { data: columnData, isLoading: columnsLoading, isError: columnsError, refetch: refetchColumns } = useActivityColumns()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const createActivity = useCreateActivity()
  const createColumn = useCreateActivityColumn()
  const updateActivity = useUpdateActivity()
  const updateColumn = useUpdateActivityColumn()
  const deleteActivity = useDeleteActivity()
  const deleteColumn = useDeleteActivityColumn()
  const { success, error: toastError } = useToast()
  const columnOrderStorageKey = `kealex-activity-column-order-${user?.id ?? 'default'}`
  const [formOpen, setFormOpen] = useState(false)
  const [columnFormOpen, setColumnFormOpen] = useState(false)
  const [editingColumn, setEditingColumn] = useState<ActivityColumn | null>(null)
  const [columnOrder, setColumnOrder] = useState<ActivityColumn[]>([])
  const [draggedColumnId, setDraggedColumnId] = useState<string | null>(null)
  const [columnDeleteTarget, setColumnDeleteTarget] = useState<ActivityColumn | null>(null)
  const [columnForm, setColumnForm] = useState<ActivityColumnPayload>({ title: '', color: COLUMN_COLORS[0] })
  const [editing, setEditing] = useState<Activity | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Activity | null>(null)
  const [form, setForm] = useState<ActivityPayload>(EMPTY_FORM)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [analyzingFiles, setAnalyzingFiles] = useState(false)
  const [dragOver, setDragOver] = useState<ActivityStatus | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [view, setView] = useState<ActivitiesView>('kanban')
  const [search, setSearch] = useState('')
  const [priorityFilter, setPriorityFilter] = useState<ActivityPriority | ''>('')
  const [statusFilter, setStatusFilter] = useState<ActivityStatus | ''>('')
  const [metricFilter, setMetricFilter] = useState<ActivityMetric>('all')
  const [filtersOpen, setFiltersOpen] = useState(false)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  const activities = useMemo(() => Array.isArray(data) ? data : [], [data])
  const columns = useMemo(() => {
    const serverColumns = Array.isArray(columnData) && columnData.length > 0
      ? [...columnData].sort((left, right) => left.position - right.position)
      : DEFAULT_COLUMNS
    try {
      const savedOrder = localStorage.getItem(columnOrderStorageKey)
      if (!savedOrder) return serverColumns
      const savedIds: unknown = JSON.parse(savedOrder)
      if (!Array.isArray(savedIds) || !savedIds.every((id): id is string => typeof id === 'string')) return serverColumns
      const columnsById = new Map(serverColumns.map((column) => [column.id, column]))
      const orderedIds = [...new Set(savedIds)].filter((id) => columnsById.has(id))
      orderedIds.push(...serverColumns.map((column) => column.id).filter((id) => !orderedIds.includes(id)))
      return orderedIds.map((id, position) => ({ ...columnsById.get(id)!, position }))
    } catch {
      return serverColumns
    }
  }, [columnData, columnOrderStorageKey])
  const isDone = (activity: Activity) => {
    const column = columns.find((item) => item.id === resolveColumnId(activity.status, columns))
    return /^(done|conclu[ií]d[oa])$/i.test(activity.status) || /conclu[ií]d[oa]/i.test(column?.title ?? '')
  }
  const isInProgress = (activity: Activity) => {
    const column = columns.find((item) => item.id === resolveColumnId(activity.status, columns))
    return /andamento|progress/i.test(`${activity.status} ${column?.title ?? ''}`)
  }
  const metrics = useMemo(() => {
    const soon = new Date()
    soon.setDate(soon.getDate() + 7)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    soon.setHours(23, 59, 59, 999)
    return {
      total: activities.length,
      pending: activities.filter((activity) => !isDone(activity) && !isInProgress(activity)).length,
      inProgress: activities.filter(isInProgress).length,
      done: activities.filter(isDone).length,
      overdue: activities.filter(isOverdue).length,
      dueSoon: activities.filter((activity) => {
        if (!activity.dueDate || isDone(activity)) return false
        const due = new Date(`${activity.dueDate.slice(0, 10)}T00:00:00`)
        return due >= today && due <= soon
      }).length,
    }
  // The predicates depend only on the current column metadata.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activities, columns])
  const visibleActivities = useMemo(() => activities.filter((activity) => {
    const normalizedQuery = search.trim().toLocaleLowerCase('pt-BR')
    const matchesSearch = !normalizedQuery || `${activity.title} ${activity.description ?? ''}`.toLocaleLowerCase('pt-BR').includes(normalizedQuery)
    const matchesPriority = !priorityFilter || activity.priority === priorityFilter
    const matchesStatus = !statusFilter || resolveColumnId(activity.status, columns) === statusFilter
    const matchesMetric = metricFilter === 'all' ||
      (metricFilter === 'pending' && !isDone(activity) && !isInProgress(activity)) ||
      (metricFilter === 'inProgress' && isInProgress(activity)) ||
      (metricFilter === 'done' && isDone(activity)) ||
      (metricFilter === 'overdue' && isOverdue(activity)) ||
      (metricFilter === 'dueSoon' && metrics.dueSoon > 0 && Boolean(activity.dueDate) && !isDone(activity) && (() => {
        const due = new Date(`${activity.dueDate!.slice(0, 10)}T00:00:00`)
        const today = new Date(); today.setHours(0, 0, 0, 0)
        const soon = new Date(today); soon.setDate(soon.getDate() + 7)
        return due >= today && due <= soon
      })())
    return matchesSearch && matchesPriority && matchesStatus && matchesMetric
  // The helpers close over columns; the memo recalculates when those change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [activities, columns, search, priorityFilter, statusFilter, metricFilter, metrics.dueSoon])
  const grouped = useMemo(() => Object.fromEntries(
    columns.map((column) => [column.id, visibleActivities.filter((activity) => resolveColumnId(activity.status, columns) === column.id)])
  ) as Record<ActivityStatus, Activity[]>, [visibleActivities, columns])
  const canSaveColumnOrder = Boolean(columnData?.length) && columnOrder.some((column, index) => columns[index]?.id !== column.id)

  const openCreate = (status: ActivityStatus = columns[0]?.id ?? 'todo') => {
    setEditing(null)
    setForm({ ...EMPTY_FORM, status })
    setSelectedFiles([])
    setFormOpen(true)
  }

  const openColumnForm = (column?: ActivityColumn) => {
    setEditingColumn(column ?? null)
    setColumnOrder(columns)
    setColumnForm(column ? { title: column.title, color: column.color } : { title: '', color: COLUMN_COLORS[0] })
    setColumnFormOpen(true)
  }

  const closeColumnForm = () => {
    if (createColumn.isPending || updateColumn.isPending) return
    setColumnFormOpen(false)
    setEditingColumn(null)
  }

  const moveColumn = (columnId: string, offset: number) => {
    setColumnOrder((current) => {
      const currentIndex = current.findIndex((column) => column.id === columnId)
      const targetIndex = currentIndex + offset
      if (currentIndex < 0 || targetIndex < 0 || targetIndex >= current.length) return current
      return reorderColumnList(current, columnId, current[targetIndex].id)
    })
  }

  const saveColumnOrder = () => {
    const hasChanged = columnOrder.some((column, index) => columns[index]?.id !== column.id)
    if (!hasChanged) return
    try {
      localStorage.setItem(columnOrderStorageKey, JSON.stringify(columnOrder.map((column) => column.id)))
      queryClient.setQueryData<ActivityColumn[]>(ACTIVITY_COLUMNS_KEY, (current) => {
        if (!current) return current
        const positions = new Map(columnOrder.map((column, position) => [column.id, position]))
        return current.map((column) => ({ ...column, position: positions.get(column.id) ?? column.position }))
      })
      success('Ordem das colunas atualizada.')
    } catch {
      toastError('Não foi possível salvar a ordem das colunas neste navegador.')
    }
  }

  const submitColumn = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const payload = { ...columnForm, title: columnForm.title.trim() }
    const options = {
      onSuccess: () => {
        setColumnFormOpen(false)
        setEditingColumn(null)
        success(editingColumn ? 'Coluna atualizada.' : 'Coluna criada.')
      },
      onError: (error: unknown) => toastError(safeApiErrorMessage(error, 'Não foi possível salvar a coluna.')),
    }
    if (editingColumn) updateColumn.mutate({ id: editingColumn.id, data: payload }, options)
    else createColumn.mutate(payload, options)
  }

  const confirmDeleteColumn = () => {
    if (!columnDeleteTarget) return
    deleteColumn.mutate(columnDeleteTarget.id, {
      onSuccess: () => success('Coluna excluída.'),
      onError: (error) => toastError(safeApiErrorMessage(error, 'Não foi possível excluir a coluna.')),
      onSettled: () => setColumnDeleteTarget(null),
    })
  }

  const openEdit = (activity: Activity) => {
    setEditing(activity)
    setSelectedFiles([])
    setForm({
      title: activity.title,
      description: activity.description ?? '',
      status: activity.status,
      priority: activity.priority,
      dueDate: activity.dueDate?.slice(0, 10) ?? null,
    })
    setFormOpen(true)
  }

  const closeForm = () => {
    if (createActivity.isPending || updateActivity.isPending || analyzingFiles) return
    setFormOpen(false)
    setEditing(null)
    setSelectedFiles([])
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (analyzingFiles || createActivity.isPending || updateActivity.isPending) return
    let payload: ActivityPayload = {
      ...form,
      title: form.title.trim(),
      description: form.description.trim(),
      dueDate: form.dueDate || null,
    }
    if (!editing && selectedFiles.length) {
      setAnalyzingFiles(true)
      try {
        const summary = await analyzeAttachments(
          selectedFiles,
          `Analise os arquivos anexados para esta atividade.\nTítulo: ${payload.title}\nDescrição da solicitação: ${payload.description || 'Não informada'}\n\nProduza um resumo objetivo dos fatos e informações relevantes, sinalize pontos que precisam de conferência profissional e limite a resposta a 2.500 caracteres.`,
        )
        const prefix = payload.description ? `${payload.description}\n\n` : ''
        const summaryHeader = 'Resumo dos anexos analisados pelo Kealex AI:\n'
        const maxSummaryLength = Math.max(0, 5000 - prefix.length - summaryHeader.length)
        payload = { ...payload, description: `${prefix}${summaryHeader}${summary.slice(0, maxSummaryLength)}` }
      } catch (error: unknown) {
        toastError(safeApiErrorMessage(error, 'NÃ£o foi possÃ­vel analisar os arquivos.'))
        setAnalyzingFiles(false)
        return
      }
    }
    const options = {
      onSuccess: () => {
        // React Query still reports the mutation as pending while running this callback.
        // Avoid closeForm's pending guard here so successful saves dismiss the modal.
        setFormOpen(false)
        setEditing(null)
        setSelectedFiles([])
        success(editing ? 'Atividade atualizada.' : 'Atividade criada.')
      },
      onError: (error: unknown) => toastError(safeApiErrorMessage(error, 'Não foi possível salvar a atividade.')),
      onSettled: () => setAnalyzingFiles(false),
    }
    if (editing) updateActivity.mutate({ id: editing.id, data: payload }, options)
    else createActivity.mutate(payload, options)
  }

  const moveActivity = (activity: Activity, status: ActivityStatus) => {
    if (activity.status === status) return
    updateActivity.mutate({ id: activity.id, data: { status } }, {
      onError: (error) => toastError(safeApiErrorMessage(error, 'Não foi possível mover a atividade.')),
    })
  }

  const confirmDelete = () => {
    if (!deleteTarget) return
    deleteActivity.mutate(deleteTarget.id, {
      onSuccess: () => {
        success('Atividade excluída.')
        setDeleteTarget(null)
      },
      onError: (error) => toastError(safeApiErrorMessage(error, 'Não foi possível excluir a atividade.')),
    })
  }

  const clearActivityFilters = () => {
    setSearch('')
    setPriorityFilter('')
    setStatusFilter('')
    setMetricFilter('all')
  }

  const selectMetric = (filter: ActivityMetric) => {
    setMetricFilter((current) => current === filter ? 'all' : filter)
    setStatusFilter('')
  }

  return (
    <div className="kea-process-page kea-activities-page">
      <TopBar title="" hideModuleBar />
      <div className="kea-process-content">
        <PageBanner
          section="Meu Espaço"
          title="Atividades"
          description="Organize e acompanhe suas atividades jurídicas."
          action={<div className="flex flex-wrap gap-2"><Button type="button" variant="secondary" className="kea-new-column-button" icon={<Plus size={16} className="text-teal-600 dark:text-teal-300"/>} onClick={() => openColumnForm()} disabled={columnsLoading || columnsError}>Nova coluna</Button><Button type="button" icon={<Plus size={16}/>} onClick={() => openCreate()}>Nova atividade</Button></div>}
        />

        <section aria-label="Indicadores de atividades" aria-busy={isLoading} className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {([
            { key: 'all', label: 'Total', value: metrics.total, icon: ClipboardList, iconColor: 'text-blue-600 dark:text-blue-300', detail: 'Atividades carregadas' },
            { key: 'pending', label: 'Pendentes', value: metrics.pending, icon: Clock3, iconColor: 'text-amber-600 dark:text-amber-300', detail: 'Aguardando início' },
            { key: 'inProgress', label: 'Em andamento', value: metrics.inProgress, icon: LayoutGrid, iconColor: 'text-indigo-600 dark:text-indigo-300', detail: 'Em execução' },
            { key: 'done', label: 'Concluídas', value: metrics.done, icon: Check, iconColor: 'text-emerald-600 dark:text-emerald-300', detail: 'Finalizadas' },
            { key: 'overdue', label: 'Atrasadas', value: metrics.overdue, icon: Clock3, iconColor: 'text-rose-600 dark:text-rose-300', detail: 'Prazo já vencido' },
            { key: 'dueSoon', label: 'Vencem em 7 dias', value: metrics.dueSoon, icon: CalendarDays, iconColor: 'text-violet-600 dark:text-violet-300', detail: 'Prazo próximo' },
          ] as const).map(({ key, label, value, icon: Icon, iconColor, detail }) => <button
            key={key}
            type="button"
            onClick={() => selectMetric(key)}
            aria-pressed={metricFilter === key}
            title={`${detail}. Selecione para filtrar a lista.`}
            className={`rounded-xl border bg-white p-4 text-left shadow-sm transition hover:border-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 dark:bg-slate-900 ${metricFilter === key ? 'border-teal-600 ring-1 ring-teal-600' : 'border-slate-200 dark:border-slate-700'}`}
          >
            <span className="flex items-center justify-between text-slate-500 dark:text-slate-400"><span className="text-xs font-medium">{label}</span><Icon size={17} className={iconColor}/></span>
            <span className="mt-2 block text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{isLoading || isError ? '—' : value}</span>
            <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{detail}</span>
          </button>)}
        </section>

        <section aria-label="Visão e filtros" className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <label className="relative block min-w-0 flex-1">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-teal-600 dark:text-teal-300" aria-hidden="true" />
              <Input type="search" aria-label="Buscar atividades" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por título ou descrição" className="pl-10" />
            </label>
            <div role="tablist" aria-label="Visualização das atividades" className="flex rounded-lg border border-slate-200 p-1 dark:border-slate-700">
              {([{ id: 'kanban', label: 'Quadro', icon: LayoutGrid }, { id: 'list', label: 'Lista', icon: List }] as const).map(({ id, label, icon: Icon }) => <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)} className={`inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 text-sm ${view === id ? 'bg-slate-100 font-semibold text-slate-900 dark:bg-slate-800 dark:text-white' : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'}`}><Icon size={15} className={id === 'kanban' ? 'text-indigo-600 dark:text-indigo-300' : 'text-teal-600 dark:text-teal-300'}/>{label}</button>)}
            </div>
            <Button type="button" variant="secondary" icon={<SlidersHorizontal size={15} className="text-amber-600 dark:text-amber-300"/>} aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}>Filtros</Button>
          </div>
          {filtersOpen && <div className="grid gap-3 border-t border-slate-100 pt-3 dark:border-slate-800 sm:grid-cols-3">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Status<select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setMetricFilter('all') }} className="mt-1 block min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"><option value="">Todos</option>{columns.map((column) => <option key={column.id} value={column.id}>{column.title}</option>)}</select></label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Prioridade<select value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value as ActivityPriority | '')} className="mt-1 block min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"><option value="">Todas</option>{PRIORITIES.map((priority) => <option key={priority.id} value={priority.id}>{priority.label}</option>)}</select></label>
            <div className="flex items-end"><button type="button" onClick={clearActivityFilters} className="inline-flex min-h-10 items-center gap-1 rounded-lg px-3 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"><X size={15}/>Limpar filtros</button></div>
          </div>}
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
            <ClipboardList size={17} className="text-[#087E96] dark:text-[#20B987]" aria-hidden="true" />
            <span>{visibleActivities.length} de {activities.length} {activities.length === 1 ? 'atividade' : 'atividades'}</span>
            <span className="text-slate-400">·</span>
            <span>Arraste um cartão para mudar de coluna</span>
          </div>
          {updateActivity.isPending && <span className="inline-flex items-center gap-2 text-xs text-slate-500"><Loader2 size={14} className="animate-spin text-teal-600 dark:text-teal-300"/>Salvando alteração…</span>}
        </div>

        {columnsError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200" role="alert">
            <p>Não foi possível carregar as colunas do quadro.</p>
            <button type="button" className="mt-3 font-semibold underline" onClick={() => void refetchColumns()}>Tentar novamente</button>
          </div>
        ) : isError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200" role="alert">
            <p>{safeApiErrorMessage(loadError, 'Não foi possível carregar suas atividades.')}</p>
            <button type="button" className="mt-3 font-semibold underline" onClick={() => void refetch()}>Tentar novamente</button>
          </div>
        ) : view === 'kanban' ? (
          <div className="kea-activity-board items-stretch gap-4 pb-3">
            {columnsLoading && !columnData ? <div className="text-sm text-slate-500">Carregando colunas…</div> : columns.map((column) => (
              <section
                key={column.id}
                className={`flex min-h-[25rem] w-[min(21rem,85vw)] shrink-0 snap-start flex-col rounded-2xl border bg-slate-50 p-3 transition-colors dark:bg-slate-950/50 ${dragOver === column.id ? 'border-teal-500 ring-2 ring-teal-500/20' : 'border-slate-200 dark:border-slate-800'}`}
                style={{ borderTopWidth: 3, borderTopColor: column.color } as CSSProperties}
                aria-labelledby={`activity-column-${column.id}`}
                onDragOver={(event) => { event.preventDefault(); setDragOver(column.id) }}
                onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOver(null) }}
                onDrop={(event) => {
                  event.preventDefault()
                  const activityId = event.dataTransfer.getData('text/activity-id')
                  const activity = activities.find((item) => item.id === activityId)
                  if (activity) moveActivity(activity, column.id)
                  setDragOver(null)
                }}
              >
                <header className="mb-3 flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: column.color }} aria-hidden="true" />
                  <div className="min-w-0 flex-1"><h2 id={`activity-column-${column.id}`} className="truncate text-sm font-semibold text-slate-900 dark:text-white">{column.title}</h2><p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{grouped[column.id]?.length ?? 0} {(grouped[column.id]?.length ?? 0) === 1 ? 'atividade' : 'atividades'}</p></div>
                  <div className="flex items-center gap-1">
                    <button type="button" className="kea-activity-icon-button" onClick={() => openColumnForm(column)} aria-label={`Editar coluna ${column.title}`} title="Editar coluna"><Pencil size={14} className="text-blue-600 dark:text-blue-300"/></button>
                    <button type="button" className="kea-activity-icon-button is-delete" onClick={() => setColumnDeleteTarget(column)} disabled={deleteColumn.isPending} aria-label={`Excluir coluna ${column.title}`} title="Excluir coluna"><Trash2 size={14} className="text-rose-600 dark:text-rose-300"/></button>
                  </div>
                </header>
                <div className="flex flex-1 flex-col gap-3">
                  {isLoading ? (
                    <div className="space-y-3" aria-label="Carregando atividades" aria-busy="true">{[0, 1].map((item) => <div key={item} className="h-36 rounded-xl border border-slate-200 bg-white animate-pulse dark:border-slate-800 dark:bg-slate-900" />)}</div>
                  ) : grouped[column.id]?.length ? (
                    grouped[column.id].map((activity) => <ActivityCard key={activity.id} activity={activity} onEdit={openEdit} onDelete={setDeleteTarget} onStatusChange={moveActivity} columns={columns} color={column.color} now={now}/>)
                  ) : (
                    <div className="grid min-h-36 flex-1 place-items-center rounded-xl border border-dashed border-slate-300 bg-slate-100 px-4 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"><p><Check size={18} className="mx-auto mb-2 text-teal-600"/><span>Nenhuma atividade nesta coluna</span></p></div>
                  )}
                  <button type="button" onClick={() => openCreate(column.id)} className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 text-sm font-medium text-slate-600 transition hover:border-teal-600 hover:bg-white hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-teal-300"><Plus size={15} className="text-teal-600 dark:text-teal-300"/>Adicionar atividade</button>
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300"><tr><th className="px-4 py-3">Atividade</th><th className="px-4 py-3">Prioridade</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Criada em</th><th className="px-4 py-3">Prazo</th><th className="px-4 py-3">Ações</th></tr></thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {isLoading ? <tr><td className="px-4 py-8 text-center text-slate-500" colSpan={6}>Carregando atividades…</td></tr> : visibleActivities.map((activity) => <tr key={activity.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                  <td className="max-w-sm px-4 py-3"><p className="font-medium text-slate-900 dark:text-white">{activity.title}</p>{activity.description && <p className="mt-1 truncate text-xs text-slate-500">{activity.description}</p>}</td>
                  <td className="px-4 py-3">{PRIORITIES.find((item) => item.id === activity.priority)?.label ?? activity.priority}</td>
                  <td className="px-4 py-3"><select aria-label={`Status de ${activity.title}`} value={resolveColumnId(activity.status, columns)} onChange={(event) => moveActivity(activity, event.target.value)} className="min-h-9 rounded-md border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-800">{columns.map((column) => <option key={column.id} value={column.id}>{column.title}</option>)}</select></td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-300">{activity.createdAt ? new Date(activity.createdAt).toLocaleDateString('pt-BR') : '—'}</td>
                  <td className={`whitespace-nowrap px-4 py-3 ${isOverdue(activity) ? 'font-medium text-red-700 dark:text-red-300' : 'text-slate-600 dark:text-slate-300'}`}>{dateLabel(activity.dueDate)}</td>
                  <td className="whitespace-nowrap px-4 py-3"><button type="button" className="kea-activity-icon-button" onClick={() => openEdit(activity)} aria-label={`Editar ${activity.title}`}><Pencil size={15} className="text-blue-600 dark:text-blue-300"/></button><button type="button" className="kea-activity-icon-button is-delete ml-1" onClick={() => setDeleteTarget(activity)} aria-label={`Excluir ${activity.title}`}><Trash2 size={15} className="text-rose-600 dark:text-rose-300"/></button></td>
                </tr>)}
                {!isLoading && visibleActivities.length === 0 && <tr><td className="px-4 py-10 text-center text-sm text-slate-500" colSpan={6}>Nenhuma atividade corresponde aos filtros.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {formOpen && <Modal title={editing ? 'Editar atividade' : 'Nova atividade'} subtitle="Defina os detalhes e acompanhe pelo quadro." onClose={closeForm} size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Título *
            <input className="kea-ui-input mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-[#087E96] focus:ring-2 focus:ring-[#087E96]/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white" value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} maxLength={180} required autoFocus />
          </label>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Descrição
            <textarea rows={5} aria-describedby="activity-description-hint" className="kea-ui-textarea mt-1.5 min-h-32 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-[#087E96] focus:ring-2 focus:ring-[#087E96]/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white" value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} maxLength={5000} />
            <span id="activity-description-hint" className="mt-1 block text-[11px] font-normal normal-case tracking-normal text-slate-500 dark:text-slate-400">Descrição longa de até 5.000 caracteres.</span>
          </label>
          {!editing && <div>
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Arquivos para análise</span>
            <p className="mt-1 text-xs font-normal normal-case tracking-normal text-slate-500 dark:text-slate-400">O Kealex AI analisa os anexos ao salvar e inclui um resumo nesta descrição. Imagens JPG e PNG são convertidas em PDF no navegador.</p>
            <input type="file" multiple accept=".pdf,.doc,.docx,.txt,.md,.jpg,.jpeg,.png,image/jpeg,image/png" className="sr-only" id="activity-files" onChange={(event) => { if (event.target.files) setSelectedFiles((current) => [...current, ...Array.from(event.target.files ?? [])]); event.target.value = '' }} />
            <label htmlFor="activity-files" className="mt-2 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-within:ring-2 focus-within:ring-[#087E96] dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"><Paperclip size={15}/>Adicionar arquivos ou imagens</label>
            {selectedFiles.length > 0 && <ul className="mt-2 flex flex-wrap gap-2" aria-label="Arquivos selecionados para análise">{selectedFiles.map((file, index) => <li key={`${file.name}-${file.size}-${index}`} className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"><FileText size={13} className="shrink-0 text-[#087E96]"/><span className="max-w-48 truncate">{file.name}</span><button type="button" onClick={() => setSelectedFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="rounded p-0.5 text-slate-400 hover:text-rose-600" aria-label={`Remover ${file.name}`}><X size={13}/></button></li>)}</ul>}
          </div>}
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Coluna
              <select className="kea-ui-select mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white" value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}>{columns.map((column) => <option key={column.id} value={column.id}>{column.title}</option>)}</select>
            </label>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Prioridade
              <select className="kea-ui-select mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white" value={form.priority} onChange={(event) => setForm((current) => ({ ...current, priority: event.target.value as ActivityPriority }))}>{PRIORITIES.map((priority) => <option key={priority.id} value={priority.id}>{priority.label}</option>)}</select>
            </label>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Prazo
              <input type="date" className="kea-ui-input mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white" value={form.dueDate ?? ''} onChange={(event) => setForm((current) => ({ ...current, dueDate: event.target.value || null }))}/>
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-700">
            <Button type="button" variant="secondary" onClick={closeForm} disabled={analyzingFiles || createActivity.isPending || updateActivity.isPending}>Cancelar</Button>
            <Button type="submit" loading={analyzingFiles || createActivity.isPending || updateActivity.isPending} disabled={!form.title.trim() || analyzingFiles || createActivity.isPending || updateActivity.isPending}>{analyzingFiles ? 'Analisando anexos…' : editing ? 'Salvar alterações' : 'Criar atividade'}</Button>
          </div>
        </form>
      </Modal>}

      {columnFormOpen && <Modal title={editingColumn ? 'Editar coluna' : 'Nova coluna'} subtitle="Personalize o nome e a cor exibidos no quadro." onClose={closeColumnForm} size="md">
        <form onSubmit={submitColumn} className="space-y-4">
          {!editingColumn && <section aria-label="Ordenar colunas" className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Colunas existentes</h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Arraste para alterar a ordem no quadro. A preferência fica salva neste navegador.</p>
              </div>
              <Button type="button" variant="secondary" onClick={saveColumnOrder} disabled={!canSaveColumnOrder}>Salvar ordem</Button>
            </div>
            <ol className="mt-3 space-y-2">
              {columnOrder.map((column, index) => (
                <li
                  key={column.id}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData('text/activity-column-id', column.id)
                    event.dataTransfer.effectAllowed = 'move'
                    setDraggedColumnId(column.id)
                  }}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault()
                    const draggedId = event.dataTransfer.getData('text/activity-column-id') || draggedColumnId
                    if (draggedId) setColumnOrder((current) => reorderColumnList(current, draggedId, column.id))
                    setDraggedColumnId(null)
                  }}
                  onDragEnd={() => setDraggedColumnId(null)}
                  className={`flex items-center gap-2 rounded-lg border px-2 py-2 ${draggedColumnId === column.id ? 'border-[#087E96] bg-[#087E96]/5 opacity-60' : 'border-slate-200 dark:border-slate-700'}`}
                >
                  <GripVertical size={17} className="shrink-0 cursor-grab text-indigo-500 active:cursor-grabbing dark:text-indigo-300" aria-hidden="true" />
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: column.color }} aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800 dark:text-slate-100">{column.title}</span>
                  <span className="text-xs text-slate-400" aria-label={`Posição ${index + 1}`}>{index + 1}</span>
                  <button type="button" className="rounded p-1 text-indigo-600 hover:bg-slate-100 disabled:opacity-40 dark:text-indigo-300 dark:hover:bg-slate-700" onClick={() => moveColumn(column.id, -1)} disabled={index === 0} aria-label={`Mover ${column.title} para cima`}><ArrowUp size={14}/></button>
                  <button type="button" className="rounded p-1 text-indigo-600 hover:bg-slate-100 disabled:opacity-40 dark:text-indigo-300 dark:hover:bg-slate-700" onClick={() => moveColumn(column.id, 1)} disabled={index === columnOrder.length - 1} aria-label={`Mover ${column.title} para baixo`}><ArrowDown size={14}/></button>
                </li>
              ))}
            </ol>
          </section>}
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Nome da coluna
            <input className="kea-ui-input mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white" value={columnForm.title} onChange={(event) => setColumnForm((current) => ({ ...current, title: event.target.value }))} maxLength={80} required autoFocus />
          </label>
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Cor dos cards e cabeçalho</span>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {COLUMN_COLORS.map((color) => <button key={color} type="button" className={`h-8 w-8 rounded-full border-2 transition-transform hover:scale-110 ${columnForm.color.toUpperCase() === color ? 'border-slate-900 ring-2 ring-slate-300 dark:border-white dark:ring-slate-600' : 'border-white shadow dark:border-slate-700'}`} style={{ backgroundColor: color }} onClick={() => setColumnForm((current) => ({ ...current, color }))} aria-label={`Selecionar cor ${color}`} aria-pressed={columnForm.color.toUpperCase() === color} />)}
              <input type="color" className="h-9 w-10 cursor-pointer rounded border-0 bg-transparent p-0" value={columnForm.color} onChange={(event) => setColumnForm((current) => ({ ...current, color: event.target.value }))} aria-label="Escolher outra cor" />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-700">
            <Button type="button" variant="secondary" onClick={closeColumnForm}>Cancelar</Button>
            <Button type="submit" loading={createColumn.isPending || updateColumn.isPending} disabled={!columnForm.title.trim() || createColumn.isPending || updateColumn.isPending}>{editingColumn ? 'Salvar coluna' : 'Criar coluna'}</Button>
          </div>
        </form>
      </Modal>}

      {columnDeleteTarget && <Modal title="Excluir coluna?" subtitle="Esta ação não pode ser desfeita." onClose={() => { if (!deleteColumn.isPending) setColumnDeleteTarget(null) }} size="sm">
        <p className="text-sm text-slate-600 dark:text-slate-300">A coluna <strong className="text-slate-900 dark:text-white">{columnDeleteTarget.title}</strong> será removida do seu quadro.</p>
        {(grouped[columnDeleteTarget.id]?.length ?? 0) > 0 && <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">Mova as atividades desta coluna antes de excluí-la.</p>}
        {columns.length <= 1 && <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">O quadro precisa manter pelo menos uma coluna.</p>}
        <div className="mt-5 flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setColumnDeleteTarget(null)} disabled={deleteColumn.isPending}>Cancelar</Button><Button type="button" variant="danger" icon={<Trash2 size={15}/>} onClick={confirmDeleteColumn} loading={deleteColumn.isPending} disabled={(grouped[columnDeleteTarget.id]?.length ?? 0) > 0 || columns.length <= 1 || deleteColumn.isPending}>Excluir coluna</Button></div>
      </Modal>}

      {deleteTarget && <Modal title="Excluir atividade?" subtitle="Esta ação não pode ser desfeita." onClose={() => { if (!deleteActivity.isPending) setDeleteTarget(null) }} size="sm">
        <p className="text-sm text-slate-600 dark:text-slate-300">A atividade <strong className="text-slate-900 dark:text-white">{deleteTarget.title}</strong> será removida.</p>
        <div className="mt-5 flex justify-end gap-2"><Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleteActivity.isPending}>Cancelar</Button><Button variant="danger" icon={<Trash2 size={15}/>} onClick={confirmDelete} loading={deleteActivity.isPending}>Excluir</Button></div>
      </Modal>}
    </div>
  )
}
