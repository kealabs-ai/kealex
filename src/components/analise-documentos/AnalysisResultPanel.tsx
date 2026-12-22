import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { AlertCircle, Check, Copy, FileDown, LoaderCircle } from 'lucide-react'
import { MarkdownRenderer } from '../MarkdownRenderer'
import type { LocalDocumentMeta } from '../../services/localDocuments/localDocumentStore'
import type { DocumentAnalysisResult } from '../../services/localDocuments/documentAnalysis'
import { extractCitations, groupCitationsByDocument, highlightCitations } from '../../utils/documentCitations'
import { errorMessage, formatRelativeTime } from './constants'

export type ResultTab = 'resultado' | 'fontes' | 'texto'

export interface AnalysisRun {
  label: string
  count: number
  at: Date
}

interface Props {
  status: 'idle' | 'pending' | 'error' | 'success'
  error: unknown
  result?: DocumentAnalysisResult
  lastRun: AnalysisRun | null
  selectedDocuments: LocalDocumentMeta[]
  textById: Map<string, UseQueryResult<string, Error>>
  copied: boolean
  exportError: string | null
  onCopy: () => void
  onExport: () => void
  activeTab: ResultTab
  onTabChange: (tab: ResultTab) => void
}

const TABS: ResultTab[] = ['resultado', 'fontes', 'texto']
const TAB_LABELS: Record<ResultTab, string> = { resultado: 'Resultado', fontes: 'Fontes citadas', texto: 'Texto extraído' }

export function AnalysisResultPanel({
  status, error, result, lastRun, selectedDocuments, textById, copied, exportError, onCopy, onExport, activeTab, onTabChange,
}: Props) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const citations = useMemo(() => (result ? extractCitations(result.answer) : []), [result])
  const citationGroups = useMemo(() => groupCitationsByDocument(citations), [citations])

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number | null = null
    if (event.key === 'ArrowRight') next = (index + 1) % TABS.length
    if (event.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length
    if (event.key === 'Home') next = 0
    if (event.key === 'End') next = TABS.length - 1
    if (next === null) return
    event.preventDefault()
    onTabChange(TABS[next])
    tabRefs.current[next]?.focus()
  }

  return (
    <section aria-labelledby="analysis-heading" className="flex min-h-0 min-w-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <h2 id="analysis-heading" className="sr-only">Resultado da análise</h2>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 dark:border-slate-700">
        <div role="tablist" aria-label="Seções do resultado" className="flex flex-wrap gap-1">
          {TABS.map((tab, index) => {
            const selected = activeTab === tab
            return (
              <button
                key={tab}
                ref={(element) => { tabRefs.current[index] = element }}
                type="button"
                role="tab"
                id={`analysis-tab-${tab}`}
                aria-selected={selected}
                aria-controls={`analysis-panel-${tab}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => onTabChange(tab)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={`min-h-9 rounded-lg px-3 text-sm ${selected ? 'bg-[#087E96]/10 font-semibold text-[#087E96]' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}
              >
                {TAB_LABELS[tab]}{tab === 'fontes' && result ? ` (${citations.length})` : ''}
              </button>
            )
          })}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onCopy} disabled={!result} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800">
            {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}{copied ? 'Copiado' : 'Copiar'}
          </button>
          <button type="button" onClick={onExport} disabled={!result} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#087E96]/40 hover:text-[#087E96] disabled:opacity-40 dark:border-slate-700 dark:text-slate-200">
            <FileDown size={14} />Exportar DOCX
          </button>
        </div>
      </div>
      {exportError && <p role="alert" className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">{exportError}</p>}

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div role="tabpanel" id="analysis-panel-resultado" aria-labelledby="analysis-tab-resultado" hidden={activeTab !== 'resultado'}>
          {status === 'pending' && (
            <div className="flex items-center gap-2 text-sm text-slate-500" role="status">
              <LoaderCircle size={16} className="animate-spin text-[#087E96]" /> Extraindo o texto e consultando a IA…
            </div>
          )}
          {status === 'error' && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertCircle size={17} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span className="whitespace-pre-line">{errorMessage(error)}</span>
            </div>
          )}
          {status === 'idle' && <p className="py-12 text-center text-xs text-slate-400">O resultado da análise aparecerá aqui.</p>}
          {result && status === 'success' && (
            <>
              {lastRun && (
                <p className="mb-3 text-[11px] text-slate-500 dark:text-slate-400">
                  {lastRun.label} · {lastRun.count} {lastRun.count === 1 ? 'documento' : 'documentos'} · {formatRelativeTime(lastRun.at)}
                </p>
              )}
              {result.truncated && <p role="status" className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">A análise pode estar incompleta: parte do texto dos documentos ficou fora do limite de contexto ou a resposta atingiu o limite de tamanho do modelo. Refine a instrução ou analise menos documentos.</p>}
              <div className="min-w-0 break-words text-sm leading-6">
                <MarkdownRenderer content={highlightCitations(result.answer)} />
              </div>
            </>
          )}
        </div>

        <div role="tabpanel" id="analysis-panel-fontes" aria-labelledby="analysis-tab-fontes" hidden={activeTab !== 'fontes'}>
          {citationGroups.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-400">Nenhuma referência no formato [Documento, p. N] foi identificada na resposta.</p>
          ) : (
            <div className="space-y-4">
              {citationGroups.map((group) => (
                <div key={group.document}>
                  <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{group.document}</h3>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {group.locators.map((locator) => (
                      <li key={locator} className="rounded-full bg-[#087E96]/10 px-2.5 py-1 text-xs font-medium text-[#087E96]">{locator}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>

        <div role="tabpanel" id="analysis-panel-texto" aria-labelledby="analysis-tab-texto" hidden={activeTab !== 'texto'}>
          <ExtractedTextView selectedDocuments={selectedDocuments} textById={textById} />
        </div>
      </div>
    </section>
  )
}

function ExtractedTextView({ selectedDocuments, textById }: { selectedDocuments: LocalDocumentMeta[]; textById: Props['textById'] }) {
  const [chosenId, setChosenId] = useState<string | null>(null)
  if (selectedDocuments.length === 0) {
    return <p className="py-12 text-center text-xs text-slate-400">Selecione documentos na lista para ver o texto extraído.</p>
  }
  const current = selectedDocuments.find((document) => document.id === chosenId) ?? selectedDocuments[0]
  const query = textById.get(current.id)

  return (
    <div className="space-y-3">
      <label className="flex max-w-sm flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
        Documento
        <select value={current.id} onChange={(event) => setChosenId(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
          {selectedDocuments.map((document) => <option key={document.id} value={document.id}>{document.name}</option>)}
        </select>
      </label>
      {query?.isPending && <p className="flex items-center gap-2 text-sm text-slate-500"><LoaderCircle size={15} className="animate-spin text-[#087E96]" /> Extraindo texto…</p>}
      {query?.isError && (
        <div role="alert" className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
          <span>{errorMessage(query.error)}</span>
          <button type="button" onClick={() => void query.refetch()} className="shrink-0 font-semibold underline-offset-2 hover:underline">Tentar de novo</button>
        </div>
      )}
      {query?.isSuccess && <pre className="max-h-[50vh] overflow-y-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-700 dark:bg-slate-950 dark:text-slate-300">{query.data}</pre>}
    </div>
  )
}
