import { memo, useMemo } from 'react'
import DOMPurify from 'dompurify'
import { MARKDOWN_SANITIZE_OPTIONS } from '../utils/markdownSanitizePolicy'
import { markdownToHtml } from '../utils/markdownToHtml'

interface Props { content: string }

// memo + useMemo: digitar no campo de mensagem nao refaz o Markdown de todas as respostas.
export const MarkdownRenderer = memo(function MarkdownRenderer({ content }: Props) {
  const html = useMemo(() => DOMPurify.sanitize(markdownToHtml(content), MARKDOWN_SANITIZE_OPTIONS), [content])
  return <div className="md-root" dangerouslySetInnerHTML={{ __html: html }} />
})
