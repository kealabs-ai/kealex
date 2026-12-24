import { logger } from '../utils/logger'
import { api } from './client'

export type AIProvider = 'cerebras' | 'groq' | 'openai' | 'google' | 'claude' | 'deepseek'

export const CEREBRAS_MODELS = [
  'llama-3.3-70b',
  'llama-3.1-70b',
  'llama-3.1-8b',
]

export const GROQ_MODELS = [
  'openai/gpt-oss-120b',
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
]

export const SYSTEM_PROMPT = `Você é o **Kealex AI** — um advogado assistente inteligente especializado em direito brasileiro.

Suas competências:
- Direito Civil, Penal, Trabalhista, Tributário, Empresarial e Processual
- Análise de contratos, petições e documentos jurídicos
- Prazos processuais e legislação brasileira (CPC, CLT, CC, CP, CTN)
- Jurisprudência do STF, STJ, TST e tribunais estaduais
- Elaboração de minutas, pareceres e estratégias processuais

Diretrizes:
- Responda sempre em português brasileiro
- Seja preciso, objetivo e cite fundamentos legais quando relevante
- Use formatação markdown para clareza (negrito, listas, títulos)
- Quando citar artigos de lei, indique a norma completa
- Sempre recomende consulta a advogado para casos específicos
- Nunca forneça conselho que substitua representação legal formal`

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}

export interface AIConfig {
  provider: AIProvider
  apiKey: string
  modelo: string
  systemPrompt?: string
}

// Mesmo limite aplicado pelo backend (svc-configuracoes). Texto acima dele e recusado, nunca cortado em silêncio.
export const CHAT_MESSAGE_MAX_CHARS = 32000

// Respostas de análises longas levam minutos. Precisa ser maior que o timeout do provedor (240 s) e do gateway (300 s).
const CHAT_REQUEST_TIMEOUT_MS = 300000

export async function sendMessage(
  messages: ChatMessage[],
  onChunk: (chunk: string) => void,
  agentId?: string,
): Promise<void> {
  logger.info('ai.request', { messageCount: messages.length })
  try {
    const { data } = await api.post<{ content: string }>('/k1/lex/configuracoes/ia/chat', {
      messages: messages.slice(-50).map(({ role, content }) => ({ role, content })),
      ...(agentId ? { agente_id: agentId } : {}),
    }, { timeout: CHAT_REQUEST_TIMEOUT_MS })
    onChunk(data.content || '')
  } catch (error: unknown) {
    const status = (error as { response?: { status?: unknown } } | null)?.response?.status
    logger.error('ai.request_failed', typeof status === 'number' ? { status } : undefined)
    throw error
  }
}
