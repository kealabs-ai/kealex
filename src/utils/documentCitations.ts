// Referências documentais no texto da resposta, no formato "[Nome do documento, p. 2]".
// A extração é heurística: só reconhece o padrão acima. Nenhuma instrução é enviada à IA por causa disto.

export interface DocumentCitation {
  document: string
  locator: string
}

const CITATION_PATTERN = /\[([^[\]\n]{2,120}?),\s*((?:cláusula|clausula|seção|secao|págs|pág|pag|cl|art|p)\.?\s*[\w.\-§º]+)\]/gi

export function extractCitations(markdown: string): DocumentCitation[] {
  const seen = new Set<string>()
  const citations: DocumentCitation[] = []
  for (const match of markdown.matchAll(CITATION_PATTERN)) {
    const document = match[1].trim()
    const locator = match[2].trim()
    const key = `${document}|${locator}`
    if (seen.has(key)) continue
    seen.add(key)
    citations.push({ document, locator })
  }
  return citations
}

export function groupCitationsByDocument(citations: DocumentCitation[]): Array<{ document: string; locators: string[] }> {
  const groups = new Map<string, string[]>()
  for (const citation of citations) {
    const locators = groups.get(citation.document) ?? []
    locators.push(citation.locator)
    groups.set(citation.document, locators)
  }
  return Array.from(groups, ([document, locators]) => ({ document, locators }))
}

/** Envolve cada referência em código inline, para que o renderizador Markdown a destaque como chip. */
export function highlightCitations(markdown: string): string {
  return markdown.replace(CITATION_PATTERN, (_match, document: string, locator: string) => `\`[${document.trim()}, ${locator.trim()}]\``)
}
