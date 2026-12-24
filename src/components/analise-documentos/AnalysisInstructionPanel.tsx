import { RotateCcw } from 'lucide-react'
import { Button } from '../UI'
import { ANALYSIS_QUESTION_MAX_CHARS, QUICK_ACTIONS } from './constants'

interface Props {
  instruction: string
  onInstructionChange: (value: string) => void
  activeAction: string | null
  onQuickAction: (action: { label: string; prompt: string }) => void
  selectedCount: number
  canAnalyze: boolean
  analyzing: boolean
  hint: string | null
  showReset: boolean
  onAnalyze: () => void
  onReset: () => void
}

export function AnalysisInstructionPanel({
  instruction, onInstructionChange, activeAction, onQuickAction, selectedCount, canAnalyze, analyzing, hint, showReset, onAnalyze, onReset,
}: Props) {
  return (
    <section aria-labelledby="instruction-heading" className="shrink-0 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="instruction-heading" className="mr-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Instruções prontas</h2>
        {QUICK_ACTIONS.map((action) => {
          const selected = activeAction === action.label
          return (
            <button
              key={action.label}
              type="button"
              aria-pressed={selected}
              onClick={() => onQuickAction(action)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${selected ? 'border-[#087E96]/50 bg-[#087E96]/10 text-[#087E96]' : 'border-slate-200 bg-white text-slate-600 hover:border-[#087E96]/40 hover:text-[#087E96] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}
            >
              {action.label}
            </button>
          )
        })}
      </div>

      <div className="mt-3 flex flex-col gap-3 md:flex-row md:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
          Instrução para a análise
          <textarea
            rows={2}
            value={instruction}
            maxLength={ANALYSIS_QUESTION_MAX_CHARS}
            aria-describedby="instruction-counter"
            onChange={(event) => onInstructionChange(event.target.value)}
            className="w-full resize-y rounded-xl border border-slate-200 bg-white p-3 text-sm font-normal text-slate-800 outline-none focus:border-[#087E96] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <span id="instruction-counter" className={`text-right text-[11px] font-normal ${instruction.length >= ANALYSIS_QUESTION_MAX_CHARS ? 'text-amber-700 dark:text-amber-300' : 'text-slate-500 dark:text-slate-400'}`}>
            {instruction.length.toLocaleString('pt-BR')} / {ANALYSIS_QUESTION_MAX_CHARS.toLocaleString('pt-BR')} caracteres
          </span>
        </label>
        <div className="flex shrink-0 flex-col items-stretch gap-1 md:items-end">
          <Button onClick={onAnalyze} disabled={!canAnalyze} loading={analyzing}>
            {analyzing ? 'Analisando…' : `Analisar ${selectedCount} →`}
          </Button>
          {showReset && !analyzing && (
            <button type="button" onClick={onReset} className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#087E96]">
              <RotateCcw size={13} /> Nova análise
            </button>
          )}
        </div>
      </div>
      {hint && <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>}
    </section>
  )
}
