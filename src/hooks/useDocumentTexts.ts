import { useQueries } from '@tanstack/react-query'
import { getLocalDocumentFile, type LocalDocumentMeta } from '../services/localDocuments/localDocumentStore'
import { extractDocumentText } from '../services/localDocuments/documentTextExtractor'

export const EXTRACTED_TEXT_QUERY_KEY = ['analise-documentos', 'texto-extraido'] as const

/**
 * Extrai o texto dos documentos informados (uso: documentos selecionados), com cache por documento.
 * Usa a mesma extração da análise; a análise continua extraindo o texto por conta própria.
 */
export function useDocumentTexts(documents: LocalDocumentMeta[]) {
  return useQueries({
    queries: documents.map((document) => ({
      queryKey: [...EXTRACTED_TEXT_QUERY_KEY, document.id],
      queryFn: async (): Promise<string> => {
        const file = await getLocalDocumentFile(document.id)
        if (!file) throw new Error(`${document.name}: arquivo não encontrado no armazenamento local.`)
        return extractDocumentText(file)
      },
      staleTime: Infinity,
      retry: false,
    })),
  })
}
