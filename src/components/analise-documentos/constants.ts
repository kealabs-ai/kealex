// Mesmo limite validado no backend (svc-documentos: MAX_QUESTION_CHARS).
export const ANALYSIS_QUESTION_MAX_CHARS = 12000

export const QUICK_ACTIONS = [
  { label: 'Resumir documento', prompt: 'Faça um resumo estruturado do documento, destacando objetivo, partes, pontos principais e conclusão. Cite as referências documentais que conseguir localizar.' },
  { label: 'Identificar riscos', prompt: 'Analise os documentos anexados e destaque possíveis riscos, ambiguidades e pontos que merecem revisão. Separe fatos do documento de interpretações e cite as referências disponíveis.' },
  { label: 'Extrair prazos', prompt: 'Liste as datas, prazos, vigências e condições temporais encontrados nos documentos. Informe a referência documental de cada item e sinalize quando não houver prazo expresso.' },
  { label: 'Analisar obrigações', prompt: 'Organize os direitos, deveres e responsabilidades de cada parte conforme os documentos. Cite cláusulas, páginas ou seções quando disponíveis.' },
  { label: 'Cláusulas críticas', prompt: 'Identifique cláusulas sobre multa, rescisão, garantias e limitação de responsabilidade. Explique os pontos de atenção sem apresentar conclusões jurídicas definitivas.' },
  { label: 'Comparar documentos', prompt: 'Compare os documentos anexados e apresente diferenças, divergências e informações incompatíveis, citando a origem de cada apontamento.' },
]

export const PROVIDER_LABELS: Record<string, string> = {
  cerebras: 'Cerebras',
  groq: 'Groq',
  openai: 'OpenAI (GPT)',
  google: 'Google (Gemini)',
  claude: 'Claude',
  deepseek: 'DeepSeek',
}

export const TYPE_BADGE_CLASSES: Record<string, string> = {
  pdf: 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
  docx: 'bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300',
  txt: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  md: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
}

export function errorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Não foi possível concluir a operação. Tente novamente.'
}

export function formatBytes(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
}

export function formatRelativeTime(date: Date) {
  const minutes = Math.round((Date.now() - date.getTime()) / 60_000)
  if (minutes < 1) return 'agora'
  if (minutes < 60) return `há ${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `há ${hours} h`
  return date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}
