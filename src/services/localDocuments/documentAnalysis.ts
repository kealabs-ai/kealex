import { analiseDocumentosApi } from '../../api/analiseDocumentos'

// A análise usa o endpoint /k1/lex/analise-documentos: o backend extrai o texto, seleciona os trechos
// relevantes para a instrução, aplica a configuração de LLM do administrador e devolve a resposta.
export const MAX_DOCUMENTS_PER_ANALYSIS = 10

export interface AnalysisDocumentInput {
  name: string
  file: File
}

export interface DocumentAnalysisResult {
  answer: string
  documentNames: string[]
  // True quando o backend omitiu trechos dos documentos ou a resposta foi cortada pelo limite do modelo.
  truncated: boolean
}

/** Mensagem de detalhe devolvida pelo backend (ex.: 422 de extração), quando existir. */
export function backendErrorDetail(error: unknown): string | null {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail
  return typeof detail === 'string' && detail.trim() ? detail : null
}

/** Erro de uma etapa específica do fluxo de análise, para que a mensagem indique onde falhou. */
export class AnalysisStepError extends Error {
  readonly step: string
  readonly cause: unknown

  constructor(step: string, cause: unknown) {
    super(`Falha ao ${step}.`)
    this.name = 'AnalysisStepError'
    this.step = step
    this.cause = cause
  }
}

async function runStep<T>(step: string, action: () => Promise<T>): Promise<T> {
  try {
    return await action()
  } catch (error) {
    throw new AnalysisStepError(step, error)
  }
}

function httpStatus(error: unknown): number | undefined {
  const status = (error as { response?: { status?: unknown } })?.response?.status
  return typeof status === 'number' ? status : undefined
}

/**
 * Converte qualquer erro do fluxo de análise em mensagem para o usuário.
 * Prioriza o detalhe do backend; em 404 informa a etapa e a rota ausente, sem sugerir problema de configuração de IA.
 */
export function analysisErrorMessage(error: unknown, providerLabel: string): string {
  const cause = error instanceof AnalysisStepError ? error.cause : error
  const detail = backendErrorDetail(cause)
  if (detail) return detail

  const step = error instanceof AnalysisStepError ? error.step : 'concluir a análise'
  const status = httpStatus(cause)
  if (status === 404) {
    return `Não foi possível ${step}: a rota de análise de documentos não existe no servidor (404). Avise o administrador para verificar o backend.`
  }
  if (status === 401) return `Chave da API ${providerLabel} inválida. Verifique as configurações.`
  if (status === 502 || status === 503 || status === 504) {
    return `O servidor não conseguiu concluir a análise (erro ${status}). Tente novamente em instantes ou avise o administrador.`
  }
  if (error instanceof AnalysisStepError) {
    return `Não foi possível ${step}. Tente novamente ou avise o administrador.`
  }
  return error instanceof Error && error.message ? error.message : 'Erro ao analisar os documentos. Tente novamente.'
}

/**
 * Analisa os documentos com o modelo escolhido na tela (agente, chave pessoal ou padrão do administrador).
 * Sem agenteId, o backend segue a mesma prioridade do chat.
 */
export async function analyzeDocumentsWithAdminLlm(
  documents: AnalysisDocumentInput[],
  instruction: string,
  agenteId?: string,
): Promise<DocumentAnalysisResult> {
  if (documents.length === 0) throw new Error('Selecione ao menos um documento para análise.')
  if (documents.length > MAX_DOCUMENTS_PER_ANALYSIS) {
    throw new Error(`Selecione no máximo ${MAX_DOCUMENTS_PER_ANALYSIS} documentos por análise.`)
  }

  const conversa = await runStep('criar a conversa de análise', () => analiseDocumentosApi.create())
  try {
    for (const document of documents) {
      await runStep(`enviar o documento "${document.name}"`, () => analiseDocumentosApi.upload(conversa.id, document.file))
    }
    // A instrução é enviada sem prefixo: o backend lê a pergunta e monta o contexto dos documentos.
    const mensagem = await runStep('obter a resposta da análise', () => analiseDocumentosApi.send(conversa.id, instruction.trim(), agenteId))
    return {
      answer: mensagem.content || '',
      documentNames: documents.map((document) => document.name),
      truncated: mensagem.truncated === true,
    }
  } finally {
    // A tela não mantém histórico de análises: a conversa temporária é removida ao final.
    await analiseDocumentosApi.remove(conversa.id).catch(() => undefined)
  }
}
