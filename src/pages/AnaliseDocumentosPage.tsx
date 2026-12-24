import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Bot, History, ShieldCheck } from 'lucide-react'
import { TopBar } from '../components/TopBar'
import { Button } from '../components/UI'
import { useToast } from '../components/Toast'
import { AnalysisInstructionPanel } from '../components/analise-documentos/AnalysisInstructionPanel'
import { AnalysisResultPanel, type AnalysisRun, type ResultTab } from '../components/analise-documentos/AnalysisResultPanel'
import { DocumentListPanel } from '../components/analise-documentos/DocumentListPanel'
import { ANALYSIS_QUESTION_MAX_CHARS, PROVIDER_LABELS, QUICK_ACTIONS, errorMessage } from '../components/analise-documentos/constants'
import { useChatModelSelection } from '../hooks/useChatModelSelection'
import { useDocumentTexts, EXTRACTED_TEXT_QUERY_KEY } from '../hooks/useDocumentTexts'
import { LOCAL_DOCUMENTS_QUERY_KEY, useLocalDocuments } from '../hooks/useLocalDocuments'
import {
  clearLocalDocuments,
  getLocalDocumentFile,
  removeLocalDocument,
  saveLocalDocument,
  type LocalDocumentMeta,
} from '../services/localDocuments/localDocumentStore'
import { validateDocumentFile } from '../services/localDocuments/documentTextExtractor'
import {
  analyzeDocumentsWithAdminLlm,
  analysisErrorMessage,
  MAX_DOCUMENTS_PER_ANALYSIS,
  type AnalysisDocumentInput,
} from '../services/localDocuments/documentAnalysis'
import { gerarDocumentoWord } from '../utils/documentGenerator'

export function AnaliseDocumentosPage() {
  const queryClient = useQueryClient()
  const { success } = useToast()
  const { data: documents = [], isLoading: documentsLoading, error: documentsError } = useLocalDocuments()
  // Modelo da análise: agente escolhido ou credenciais da configuração salva (perfil advogado).
  const { agentesDisponiveis, agenteId, setAgenteId, origem, provider, modelo, pronto: llmReady, carregando: llmLoading } = useChatModelSelection()
  const providerLabel = PROVIDER_LABELS[provider] ?? 'provedor de IA'
  const agenteSelecionado = agentesDisponiveis.find((agente) => agente.id === agenteId) ?? null
  const origemLabel = origem === 'agente' ? (agenteSelecionado?.nome ?? 'Agente') : origem === 'chave-pessoal' ? 'Minha chave' : 'Configuração salva'

  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set())
  const [uploadErrors, setUploadErrors] = useState<string[]>([])
  const [savingFiles, setSavingFiles] = useState(false)
  const [instruction, setInstruction] = useState(QUICK_ACTIONS[0].prompt)
  const [activeAction, setActiveAction] = useState<string | null>(QUICK_ACTIONS[0].label)
  const [copied, setCopied] = useState(false)
  const [activeTab, setActiveTab] = useState<ResultTab>('resultado')
  const [lastRun, setLastRun] = useState<AnalysisRun | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)

  const selectedDocuments = documents.filter((document) => selectedIds.has(document.id))
  const textQueries = useDocumentTexts(selectedDocuments)
  const textById = new Map(selectedDocuments.map((document, index) => [document.id, textQueries[index]]))
  const extractingCount = textQueries.filter((query) => query.isPending).length
  const failedExtractionCount = textQueries.filter((query) => query.isError).length

  const analysisMutation = useMutation({
    mutationFn: async ({ docs, prompt, agenteId: agente }: { docs: LocalDocumentMeta[]; prompt: string; label: string; agenteId: string }) => {
      const inputs: AnalysisDocumentInput[] = []
      const failures: string[] = []
      for (const meta of docs) {
        try {
          const file = await getLocalDocumentFile(meta.id)
          if (!file) {
            failures.push(`${meta.name}: arquivo não encontrado no armazenamento local.`)
            continue
          }
          inputs.push({ name: meta.name, file })
        } catch (error) {
          failures.push(errorMessage(error))
        }
      }
      if (failures.length > 0) throw new Error(failures.join('\n'))
      try {
        return await analyzeDocumentsWithAdminLlm(inputs, prompt, agente || undefined)
      } catch (error) {
        throw new Error(analysisErrorMessage(error, providerLabel), { cause: error })
      }
    },
    onSuccess: (_result, variables) => {
      setLastRun({ label: variables.label, count: variables.docs.length, at: new Date() })
      setActiveTab('resultado')
    },
  })

  const result = analysisMutation.data
  const resultStatus = analysisMutation.isPending ? 'pending' : analysisMutation.isError ? 'error' : result ? 'success' : 'idle'
  // A extração local serve apenas para pré-visualização e citações: o backend extrai o texto
  // (inclusive com OCR) de forma independente, portanto ela não bloqueia a análise.
  const canAnalyze = selectedDocuments.length > 0 && llmReady && instruction.trim().length > 0 && instruction.length <= ANALYSIS_QUESTION_MAX_CHARS
    && !analysisMutation.isPending

  const analysisHint = selectedDocuments.length === 0
    ? 'Selecione ao menos um documento na lista.'
    : !llmLoading && !llmReady
      ? origem === 'agente'
        ? 'O agente selecionado não tem chave configurada. Escolha outro modelo.'
        : 'Nenhuma chave de IA ativa. Cadastre uma chave em Minhas chaves de IA no seu perfil ou solicite ao administrador a configuração do provedor.'
      : extractingCount > 0
        ? 'Gerando a pré-visualização do texto. A análise já pode ser enviada.'
        : failedExtractionCount > 0
          ? 'A pré-visualização falhou em algum documento; o servidor tentará extrair o texto durante a análise.'
          : null

  async function refreshDocuments() {
    await queryClient.invalidateQueries({ queryKey: LOCAL_DOCUMENTS_QUERY_KEY })
  }

  async function handleFiles(files: File[]) {
    if (files.length === 0) return

    const errors: string[] = []
    const valid: File[] = []
    for (const file of files) {
      const error = validateDocumentFile(file)
      if (error) errors.push(error)
      else valid.push(file)
    }
    setUploadErrors(errors)
    if (valid.length === 0) return

    setSavingFiles(true)
    let saved = 0
    try {
      for (const file of valid) {
        await saveLocalDocument(file)
        saved++
      }
    } catch (error) {
      setUploadErrors((current) => [...current, errorMessage(error)])
    } finally {
      setSavingFiles(false)
      await refreshDocuments()
      if (saved > 0) success(saved === 1 ? 'Documento salvo neste navegador.' : `${saved} documentos salvos neste navegador.`)
    }
  }

  async function handleRemove(id: string) {
    try {
      await removeLocalDocument(id)
      queryClient.removeQueries({ queryKey: [...EXTRACTED_TEXT_QUERY_KEY, id] })
      setSelectedIds((current) => {
        const next = new Set(current)
        next.delete(id)
        return next
      })
      await refreshDocuments()
    } catch (error) {
      setUploadErrors([errorMessage(error)])
    }
  }

  async function handleClearAll() {
    if (!window.confirm('Remover todos os documentos armazenados neste navegador?')) return
    try {
      await clearLocalDocuments()
      queryClient.removeQueries({ queryKey: EXTRACTED_TEXT_QUERY_KEY })
      setSelectedIds(new Set())
      analysisMutation.reset()
      setLastRun(null)
      await refreshDocuments()
    } catch (error) {
      setUploadErrors([errorMessage(error)])
    }
  }

  function toggleSelected(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else if (next.size < MAX_DOCUMENTS_PER_ANALYSIS) next.add(id)
      return next
    })
  }

  function toggleSelectAll() {
    const allSelected = documents.length > 0 && selectedDocuments.length === documents.length
    setSelectedIds(allSelected ? new Set() : new Set(documents.slice(0, MAX_DOCUMENTS_PER_ANALYSIS).map((document) => document.id)))
  }

  function runAnalysis() {
    if (!canAnalyze) return
    analysisMutation.mutate({ docs: selectedDocuments, prompt: instruction, label: activeAction ?? 'Instrução personalizada', agenteId })
  }

  function handleQuickAction(action: { label: string; prompt: string }) {
    setInstruction(action.prompt)
    setActiveAction(action.label)
  }

  async function copyResult(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setUploadErrors(['Não foi possível copiar a resposta.'])
    }
  }

  async function exportResult() {
    if (!result) return
    setExportError(null)
    try {
      await gerarDocumentoWord({ titulo: 'Análise de Documentos', conteudo: result.answer })
    } catch {
      setExportError('Não foi possível exportar o DOCX. Tente novamente.')
    }
  }

  return (
    <div className="kea-process-page kea-ai-page kea-document-analysis-page">
      <TopBar title="" hideModuleBar />
      <div className="kea-process-content kea-document-analysis-content flex min-h-0 flex-col overflow-y-auto lg:overflow-hidden">
        <header className="kea-ai-page-heading flex-wrap px-4 pt-4 sm:px-6">
          <div className="min-w-0">
            <h1>Análise de Documentos</h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Selecione documentos à esquerda, escolha uma instrução e leia o resultado no centro.</p>
          </div>
          <div className="kea-ai-heading-actions flex-wrap">
            {agentesDisponiveis.length > 0 && (
              <label className="kea-ai-agent-select">
                <Bot size={15} />
                <select value={agenteId} onChange={(event) => setAgenteId(event.target.value)} aria-label="Selecionar modelo para análise" disabled={analysisMutation.isPending}>
                  <option value="">Padrão (minha chave ou configuração)</option>
                  {agentesDisponiveis.map((agente) => <option key={agente.id} value={agente.id}>{agente.nome} · {agente.modelo}</option>)}
                </select>
              </label>
            )}
            <span className="kea-ai-model-chip" title={llmReady ? `${origemLabel} · ${providerLabel} · ${modelo}` : undefined}>
              <ShieldCheck size={14} className="shrink-0" aria-hidden="true" />
              {llmLoading
                ? 'Verificando configuração de IA…'
                : llmReady
                  ? <>{origemLabel} · {modelo}</>
                  : 'Nenhuma configuração de IA ativa'}
            </span>
            {/* TODO: histórico de análises ainda não existe no projeto; habilitar quando houver fonte de dados. */}
            <Button variant="secondary" size="sm" icon={<History size={14} />} disabled title="Em breve">Histórico de análises</Button>
          </div>
        </header>

        <div className="grid min-h-0 flex-1 gap-4 p-4 sm:p-6 lg:grid-cols-[360px_minmax(0,1fr)]">
          <DocumentListPanel
            documents={documents}
            loading={documentsLoading}
            error={documentsError}
            selectedIds={selectedIds}
            textById={textById}
            maxSelection={MAX_DOCUMENTS_PER_ANALYSIS}
            savingFiles={savingFiles}
            uploadErrors={uploadErrors}
            onDismissErrors={() => setUploadErrors([])}
            onFiles={(files) => void handleFiles(files)}
            onToggle={toggleSelected}
            onToggleAll={toggleSelectAll}
            onRemove={(id) => void handleRemove(id)}
            onClearAll={() => void handleClearAll()}
          />

          <div className="flex min-h-0 min-w-0 flex-col gap-4">
            <AnalysisResultPanel
              status={resultStatus}
              error={analysisMutation.error}
              result={result}
              lastRun={lastRun}
              selectedDocuments={selectedDocuments}
              textById={textById}
              copied={copied}
              exportError={exportError}
              onCopy={() => result && void copyResult(result.answer)}
              onExport={() => void exportResult()}
              activeTab={activeTab}
              onTabChange={setActiveTab}
            />
            <AnalysisInstructionPanel
              instruction={instruction}
              onInstructionChange={(value) => { setInstruction(value); setActiveAction(null) }}
              activeAction={activeAction}
              onQuickAction={handleQuickAction}
              selectedCount={selectedDocuments.length}
              canAnalyze={canAnalyze}
              analyzing={analysisMutation.isPending}
              hint={analysisHint}
              showReset={Boolean(result || analysisMutation.isError)}
              onAnalyze={runAnalysis}
              onReset={() => { analysisMutation.reset(); setLastRun(null) }}
            />
          </div>
        </div>

        <p className="flex shrink-0 items-center justify-center gap-1.5 px-4 pb-3 text-center text-[10px] leading-4 text-slate-400">
          <ShieldCheck size={12} />A análise é um apoio ao trabalho jurídico e considera apenas o texto extraído dos arquivos selecionados.
        </p>
      </div>
    </div>
  )
}
