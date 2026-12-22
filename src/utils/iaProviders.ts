import type { IaProvider } from '../api/configuracoes'

export const PROVIDERS: { id: IaProvider; label: string; prefix: string; models: string[] }[] = [
  { id: 'openai', label: 'OpenAI', prefix: 'sk-', models: ['gpt-5.5', 'gpt-5.4', 'gpt-5.4-mini', 'gpt-5.4-nano'] },
  { id: 'claude', label: 'Anthropic', prefix: 'sk-ant-', models: ['claude-sonnet-5', 'claude-opus-5', 'claude-sonnet-4-6'] },
  { id: 'google', label: 'Google (Gemini)', prefix: 'AIza', models: ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.5-flash'] },
  { id: 'groq', label: 'Groq', prefix: 'gsk_', models: ['llama-3.3-70b-versatile', 'llama-3.1-70b-versatile', 'llama-3.1-8b-instant'] },
  { id: 'cerebras', label: 'Cerebras', prefix: 'csk-', models: ['llama-3.3-70b', 'llama-3.1-70b', 'llama-3.1-8b'] },
  { id: 'deepseek', label: 'DeepSeek', prefix: 'sk-', models: ['deepseek-chat', 'deepseek-reasoner'] },
]

export const providerLabel = (id: IaProvider) => PROVIDERS.find((provider) => provider.id === id)?.label ?? id
