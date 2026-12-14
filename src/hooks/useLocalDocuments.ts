import { useQuery } from '@tanstack/react-query'
import { listLocalDocuments } from '../services/localDocuments/localDocumentStore'

export const LOCAL_DOCUMENTS_QUERY_KEY = ['analise-documentos', 'documentos-locais'] as const

/** Lista os documentos armazenados localmente no navegador (somente metadados). */
export function useLocalDocuments() {
  return useQuery({
    queryKey: LOCAL_DOCUMENTS_QUERY_KEY,
    queryFn: listLocalDocuments,
  })
}
