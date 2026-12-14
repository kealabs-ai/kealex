import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { AlertCircle, Loader2, Lock, Plus, RefreshCw, Trash2, UploadCloud, X } from 'lucide-react'
import type { LocalDocumentMeta } from '../../services/localDocuments/localDocumentStore'
import { DOCUMENT_ACCEPT_ATTRIBUTE, formatDocumentType } from '../../services/localDocuments/documentTextExtractor'
import { TYPE_BADGE_CLASSES, errorMessage, formatBytes } from './constants'

interface Props {
  documents: LocalDocumentMeta[]
  loading: boolean
  error: unknown
  selectedIds: Set<string>
  textById: Map<string, UseQueryResult<string, Error>>
  maxSelection: number
  savingFiles: boolean
  uploadErrors: string[]
  onDismissErrors: () => void
  onFiles: (files: File[]) => void
  onToggle: (id: string) => void
  onToggleAll: () => void
  onRemove: (id: string) => void
  onClearAll: () => void
}

export function DocumentListPanel({
  documents, loading, error, selectedIds, textById, maxSelection, savingFiles, uploadErrors,
  onDismissErrors, onFiles, onToggle, onToggleAll, onRemove, onClearAll,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const selectAllRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const selectedCount = documents.filter((document) => selectedIds.has(document.id)).length
  const allSelected = documents.length > 0 && selectedCount === documents.length
  const someSelected = selectedCount > 0 && !allSelected
  const selectionLimitReached = selectedCount >= maxSelection

  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = someSelected
  }, [someSelected])

  function handleDragOver(event: DragEvent<HTMLElement>) {
    event.preventDefault()
    setDragging(true)
  }

  function handleDragLeave(event: DragEvent<HTMLElement>) {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    setDragging(false)
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault()
    setDragging(false)
    const files = Array.from(event.dataTransfer.files ?? [])
    if (files.length > 0) onFiles(files)
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (files.length > 0) onFiles(files)
  }

  return (
    <aside
      aria-labelledby="documents-heading"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex min-h-0 min-w-0 flex-col gap-3 rounded-2xl border bg-white p-4 dark:bg-slate-900 lg:w-[360px] ${dragging ? 'border-[#087E96] ring-2 ring-[#087E96]/20' : 'border-slate-200 dark:border-slate-800'}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="documents-heading" className="text-sm font-bold text-[#102B46] dark:text-white">Documentos · {documents.length}</h2>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={savingFiles}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#087E96]/40 hover:text-[#087E96] disabled:opacity-50 dark:border-slate-700 dark:text-slate-200"
        >
          {savingFiles ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
          {savingFiles ? 'Salvando…' : 'Adicionar'}
        </button>
        <input ref={fileInputRef} type="file" multiple accept={DOCUMENT_ACCEPT_ATTRIBUTE} className="hidden" onChange={handleInputChange} />
      </div>

      <div className={`flex h-[60px] shrink-0 items-center gap-3 rounded-xl border border-dashed px-3 transition ${dragging ? 'border-[#087E96] bg-[#087E96]/5' : 'border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-900/60'}`}>
        <UploadCloud size={20} className="shrink-0 text-[#087E96]" aria-hidden="true" />
        <div className="min-w-0 text-xs leading-4 text-slate-700 dark:text-slate-200">
          <p>
            Arraste arquivos ou{' '}
            <button type="button" onClick={() => fileInputRef.current?.click()} className="font-semibold text-[#087E96] underline-offset-2 hover:underline">selecione</button>
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">PDF, DOCX, TXT, MD · até 10 MB cada</p>
        </div>
      </div>

      {uploadErrors.length > 0 && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          <ul className="flex-1 space-y-1">{uploadErrors.map((message) => <li key={message}>{message}</li>)}</ul>
          <button type="button" onClick={onDismissErrors} className="shrink-0 rounded p-0.5 hover:bg-rose-100 dark:hover:bg-rose-900/40" aria-label="Fechar mensagens de erro"><X size={14} /></button>
        </div>
      )}

      {documents.length > 0 && (
        <div className="flex items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
            <input ref={selectAllRef} type="checkbox" checked={allSelected} onChange={onToggleAll} className="h-4 w-4 accent-[#087E96]" />
            Selecionar todos
          </label>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">{selectedCount} de {documents.length} selecionados</span>
        </div>
      )}

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
        {loading && <p className="py-6 text-center text-xs text-slate-500">Carregando documentos…</p>}
        {error ? <p role="alert" className="py-6 text-center text-xs text-rose-600">{errorMessage(error)}</p> : null}
        {!loading && !error && documents.length === 0 && (
          <p className="py-8 text-center text-xs leading-5 text-slate-500 dark:text-slate-400">Nenhum documento enviado. Use a área acima ou arraste arquivos para esta coluna.</p>
        )}
        {documents.map((document) => {
          const checked = selectedIds.has(document.id)
          const disabled = !checked && selectionLimitReached
          const extension = document.extension.toLowerCase()
          const textQuery = checked ? textById.get(document.id) : undefined
          const extracting = Boolean(textQuery?.isPending)
          const failed = Boolean(textQuery?.isError)
          const status = textQuery
            ? extracting
              ? <span className="text-amber-600 dark:text-amber-400">Extraindo texto…</span>
              : failed
                ? <span className="text-rose-600 dark:text-rose-400">Prévia indisponível</span>
                : <span className="text-emerald-700 dark:text-emerald-400">texto extraído</span>
            : null

          return (
            <div key={document.id} className="group flex items-start gap-1">
              <label
                className={`flex min-w-0 flex-1 cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${checked ? 'border-[#087E96]/40 bg-[#087E96]/10' : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/60'} ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
              >
                <input type="checkbox" checked={checked} disabled={disabled} onChange={() => onToggle(document.id)} className="mt-1 h-4 w-4 shrink-0 accent-[#087E96]" />
                <span className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${TYPE_BADGE_CLASSES[extension] ?? TYPE_BADGE_CLASSES.txt}`}>{formatDocumentType(document.extension).toUpperCase()}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-800 dark:text-slate-100" title={document.name}>{document.name}</span>
                  <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                    {formatBytes(document.size)}{status && <> · {status}</>}
                  </span>
                </span>
              </label>
              {failed && textQuery && (
                <button type="button" onClick={() => void textQuery.refetch()} className="mt-2 shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#087E96] dark:hover:bg-slate-800" aria-label={`Tentar extrair o texto de ${document.name} novamente`} title="Tentar de novo">
                  <RefreshCw size={14} />
                </button>
              )}
              <button
                type="button"
                onClick={() => onRemove(document.id)}
                className="mt-2 shrink-0 rounded-lg p-1.5 text-slate-400 opacity-0 hover:bg-rose-50 hover:text-rose-600 focus:opacity-100 group-hover:opacity-100 dark:hover:bg-rose-950/30"
                aria-label={`Remover ${document.name}`}
              >
                <Trash2 size={15} />
              </button>
            </div>
          )
        })}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        <p className="flex min-w-0 items-center gap-1.5 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
          <Lock size={12} className="shrink-0" aria-hidden="true" />
          Armazenados só neste navegador (provisório, para testes).
        </p>
        {documents.length > 0 && (
          <button type="button" onClick={onClearAll} className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30">Limpar</button>
        )}
      </div>
    </aside>
  )
}
