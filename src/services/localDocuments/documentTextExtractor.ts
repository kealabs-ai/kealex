// Validação e extração de texto dos documentos locais. Sem dependências externas:
// - TXT/MD: leitura direta.
// - DOCX: leitura do ZIP com DecompressionStream e do XML word/document.xml.
// - PDF: extração best-effort de operadores de texto (Tj/TJ) de streams FlateDecode.
//   PDFs digitalizados (imagem), fontes CID sem ToUnicode ou PDFs protegidos não são suportados.

export const ALLOWED_DOCUMENT_EXTENSIONS = ['pdf', 'docx', 'txt', 'md'] as const
export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024
export const DOCUMENT_ACCEPT_ATTRIBUTE =
  '.pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown'

export function getFileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.')
  return dot >= 0 ? fileName.slice(dot + 1).toLowerCase() : ''
}

export function formatDocumentType(extension: string): string {
  return extension.toUpperCase()
}

/** Retorna a mensagem de erro para um arquivo inválido, ou null se ele for aceito. */
export function validateDocumentFile(file: File): string | null {
  const extension = getFileExtension(file.name)
  if (extension === 'doc') return `${file.name}: arquivos .doc (Word antigo) não são suportados. Salve o documento como .docx.`
  if (!(ALLOWED_DOCUMENT_EXTENSIONS as readonly string[]).includes(extension)) {
    return `${file.name}: formato não suportado. Use PDF, DOCX, TXT ou MD.`
  }
  if (file.size <= 0) return `${file.name}: o arquivo está vazio.`
  if (file.size > MAX_DOCUMENT_SIZE_BYTES) return `${file.name}: o arquivo deve ter até 10 MB.`
  return null
}

async function inflate(data: Uint8Array<ArrayBuffer>, format: 'deflate' | 'deflate-raw'): Promise<Uint8Array<ArrayBuffer>> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Este navegador não suporta a leitura de arquivos compactados.')
  }
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream(format))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

// ---------- DOCX ----------

type ZipEntry = { name: string; method: number; compressedSize: number; localOffset: number }

function readZipEntries(bytes: Uint8Array<ArrayBuffer>): { view: DataView; entries: ZipEntry[] } {
  const view = new DataView(bytes.buffer)
  let eocd = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new Error('Arquivo DOCX inválido ou corrompido.')

  const count = view.getUint16(eocd + 10, true)
  let offset = view.getUint32(eocd + 16, true)
  const entries: ZipEntry[] = []
  for (let n = 0; n < count; n++) {
    if (view.getUint32(offset, true) !== 0x02014b50) break
    const method = view.getUint16(offset + 10, true)
    const compressedSize = view.getUint32(offset + 20, true)
    const nameLength = view.getUint16(offset + 28, true)
    const extraLength = view.getUint16(offset + 30, true)
    const commentLength = view.getUint16(offset + 32, true)
    const localOffset = view.getUint32(offset + 42, true)
    const name = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + nameLength))
    entries.push({ name, method, compressedSize, localOffset })
    offset += 46 + nameLength + extraLength + commentLength
  }
  return { view, entries }
}

async function extractDocxText(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const { view, entries } = readZipEntries(bytes)
  const entry = entries.find((item) => item.name === 'word/document.xml')
  if (!entry) throw new Error('Arquivo DOCX sem conteúdo de texto (word/document.xml).')

  const nameLength = view.getUint16(entry.localOffset + 26, true)
  const extraLength = view.getUint16(entry.localOffset + 28, true)
  const dataStart = entry.localOffset + 30 + nameLength + extraLength
  const raw = bytes.subarray(dataStart, dataStart + entry.compressedSize)
  const xmlBytes = entry.method === 8 ? await inflate(raw, 'deflate-raw') : raw

  const xml = new DOMParser().parseFromString(new TextDecoder().decode(xmlBytes), 'application/xml')
  if (xml.getElementsByTagName('parsererror').length > 0) throw new Error('Não foi possível ler o conteúdo do DOCX.')

  return Array.from(xml.getElementsByTagName('w:p'))
    .map((paragraph) => Array.from(paragraph.getElementsByTagName('w:t')).map((node) => node.textContent ?? '').join(''))
    .join('\n')
}

// ---------- PDF (best-effort) ----------

function decodeHex(hex: string): string {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '')
  const padded = clean.length % 2 ? `${clean}0` : clean
  let out = ''
  for (let i = 0; i < padded.length; i += 2) out += String.fromCharCode(parseInt(padded.slice(i, i + 2), 16))
  return out
}

function readLiteralString(content: string, start: number): { value: string; end: number } {
  // start aponta para '('
  let depth = 0
  let value = ''
  let i = start
  for (; i < content.length; i++) {
    const ch = content[i]
    if (ch === '\\') {
      const next = content[i + 1] ?? ''
      if (/[0-7]/.test(next)) {
        const octal = content.slice(i + 1, i + 4).match(/^[0-7]{1,3}/)?.[0] ?? next
        value += String.fromCharCode(parseInt(octal, 8))
        i += octal.length
      } else {
        const escapes: Record<string, string> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' }
        value += escapes[next] ?? next
        i++
      }
      continue
    }
    if (ch === '(') {
      depth++
      if (depth > 1) value += ch
      continue
    }
    if (ch === ')') {
      depth--
      if (depth === 0) return { value, end: i + 1 }
      value += ch
      continue
    }
    value += ch
  }
  return { value, end: i }
}

function extractTextOperators(content: string): string {
  let out = ''
  let operands: Array<string | number | Array<string | number>> = []
  let openArray: Array<string | number> | null = null
  // Regex sticky (flag y): evita copiar o restante do stream a cada token.
  const numberToken = /[-+]?\d*\.?\d+/y
  const operatorToken = /[A-Za-z'"*]+/y

  const pushOperand = (value: string | number) => {
    if (openArray) openArray.push(value)
    else operands.push(value)
  }
  const lastString = (): string => {
    const last = operands[operands.length - 1]
    return typeof last === 'string' ? last : ''
  }

  let i = 0
  while (i < content.length) {
    const ch = content[i]
    if (ch === '(') {
      const { value, end } = readLiteralString(content, i)
      pushOperand(value)
      i = end
      continue
    }
    if (ch === '<' && content[i + 1] === '<') { i += 2; continue }
    if (ch === '>' && content[i + 1] === '>') { i += 2; continue }
    if (ch === '<') {
      const end = content.indexOf('>', i)
      if (end < 0) break
      pushOperand(decodeHex(content.slice(i + 1, end)))
      i = end + 1
      continue
    }
    if (ch === '[') {
      openArray = []
      i++
      continue
    }
    if (ch === ']') {
      if (openArray) operands.push(openArray)
      openArray = null
      i++
      continue
    }
    if (ch === '/') {
      // Nome (fonte, etc.): ignorado, mas consome o token.
      i++
      while (i < content.length && !/[\s/()<>[\]{}]/.test(content[i])) i++
      continue
    }
    if (/[-+.\d]/.test(ch)) {
      numberToken.lastIndex = i
      const match = numberToken.exec(content)
      if (match) {
        pushOperand(parseFloat(match[0]))
        i += match[0].length
        continue
      }
    }
    if (/[A-Za-z'"*]/.test(ch)) {
      operatorToken.lastIndex = i
      const match = operatorToken.exec(content)
      const operator = match ? match[0] : ch
      i += operator.length
      switch (operator) {
        case 'Tj':
          out += lastString()
          break
        case 'TJ': {
          const last = operands[operands.length - 1]
          if (Array.isArray(last)) {
            for (const item of last) {
              if (typeof item === 'string') out += item
              else if (item < -200) out += ' '
            }
          }
          break
        }
        case "'":
        case '"':
          out += '\n' + lastString()
          break
        case 'Td':
        case 'TD':
        case 'T*':
        case 'Tm':
        case 'ET':
          out += '\n'
          break
        default:
          break
      }
      operands = []
      continue
    }
    i++
  }
  return out
}

async function extractPdfText(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  // Decodifica 1:1 (um char por byte) para localizar palavras-chave; os streams são lidos dos bytes originais.
  const latin = new TextDecoder('latin1').decode(bytes)
  const pages: string[] = []
  let searchFrom = 0
  while (true) {
    const keyword = latin.indexOf('stream', searchFrom)
    if (keyword < 0) break
    searchFrom = keyword + 6
    if (latin.slice(keyword - 3, keyword) === 'end') continue

    const objStart = latin.lastIndexOf('obj', keyword)
    const header = latin.slice(Math.max(0, objStart), keyword)
    let dataStart = keyword + 6
    if (latin[dataStart] === '\r') dataStart++
    if (latin[dataStart] === '\n') dataStart++
    const dataEnd = latin.indexOf('endstream', dataStart)
    if (dataEnd < 0) break
    const raw = bytes.subarray(dataStart, dataEnd)

    let decoded: Uint8Array<ArrayBuffer> | null = null
    try {
      if (header.includes('/FlateDecode')) decoded = await inflate(raw, 'deflate')
      else if (!header.includes('/Filter')) decoded = raw
    } catch {
      decoded = null
    }
    if (!decoded) continue

    const content = new TextDecoder('latin1').decode(decoded)
    if (!/\bBT\b/.test(content) || !/\bT[jJ]\b|'/.test(content)) continue
    pages.push(extractTextOperators(content))
  }
  return pages.join('\n\n')
}

// ---------- Entrada pública ----------

/** Extrai o texto do arquivo. Lança erro com mensagem clara quando não há texto utilizável. */
export async function extractDocumentText(file: File): Promise<string> {
  const extension = getFileExtension(file.name)
  let text: string
  if (extension === 'txt' || extension === 'md') {
    text = await file.text()
  } else if (extension === 'docx') {
    text = await extractDocxText(new Uint8Array(await file.arrayBuffer()))
  } else if (extension === 'pdf') {
    text = await extractPdfText(new Uint8Array(await file.arrayBuffer()))
    if (!/[A-Za-zÀ-ÿ]{3,}/.test(text)) {
      throw new Error(`${file.name}: não foi possível extrair texto deste PDF (pode ser digitalizado ou usar codificação não suportada). Tente enviar uma versão DOCX ou TXT.`)
    }
  } else {
    throw new Error(`${file.name}: formato não suportado.`)
  }

  const normalized = text.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  if (!normalized) throw new Error(`${file.name}: não foi possível extrair texto do arquivo.`)
  return normalized
}
