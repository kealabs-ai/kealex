import { Document, Footer, Header, ImageRun, Packer, PageNumber, Paragraph, HeadingLevel, AlignmentType, BorderStyle, Table, TableCell, TableRow, TextRun, WidthType } from 'docx'
import { saveAs } from 'file-saver'

// Dados do escritório exibidos no cabeçalho (papel timbrado). Todos opcionais.
export interface DadosEscritorioDocumento {
  nome?: string
  oab?: string
  cnpj?: string
  endereco?: string
  telefone?: string
  email?: string
}

interface DocumentoConfig {
  titulo: string
  conteudo: string
  autor?: string
  data?: Date
  // Logotipo do escritório (data URL PNG/JPEG).
  logoDataUrl?: string
  // Informações do escritório e da OAB do advogado responsável.
  escritorio?: DadosEscritorioDocumento
}

interface LogoDocumento {
  data: Uint8Array
  type: 'png' | 'jpg'
  width: number
  height: number
}

const LOGO_MAX_LARGURA_PX = 200
const LOGO_MAX_ALTURA_PX = 70
const COR_PRIMARIA = '087E96'
const COR_TEXTO_SUAVE = '5B6470'

function dataUrlParaBytes(dataUrl: string): Uint8Array {
  const binario = atob(dataUrl.split(',')[1] ?? '')
  const bytes = new Uint8Array(binario.length)
  for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i)
  return bytes
}

function medirImagem(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight })
    img.onerror = () => reject(new Error('Logotipo inválido'))
    img.src = dataUrl
  })
}

// Se a logo não puder ser lida, o documento é gerado sem ela em vez de falhar.
async function prepararLogo(dataUrl: string): Promise<LogoDocumento | null> {
  if (!/^data:image\/(png|jpeg);base64,/.test(dataUrl)) return null
  try {
    const { width, height } = await medirImagem(dataUrl)
    if (!width || !height) return null
    const escala = Math.min(LOGO_MAX_LARGURA_PX / width, LOGO_MAX_ALTURA_PX / height, 1)
    return {
      data: dataUrlParaBytes(dataUrl),
      type: dataUrl.startsWith('data:image/png') ? 'png' : 'jpg',
      width: Math.round(width * escala),
      height: Math.round(height * escala),
    }
  } catch {
    return null
  }
}

// Cada texto aparece uma única vez: o docx grava `text` e `children` juntos, por isso usamos só `children`.
function paragrafoDoMarkdown(linha: string): Paragraph {
  if (linha.startsWith('### ')) {
    return new Paragraph({
      heading: HeadingLevel.HEADING_3,
      spacing: { before: 200, after: 100 },
      children: [new TextRun({ text: linha.slice(4), bold: true, color: COR_PRIMARIA })],
    })
  }
  if (linha.startsWith('## ')) {
    return new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 280, after: 120 },
      border: { bottom: { color: 'D9E2E7', space: 3, style: BorderStyle.SINGLE, size: 4 } },
      children: [new TextRun({ text: linha.slice(3), bold: true, size: 24, color: COR_PRIMARIA })],
    })
  }
  if (linha.startsWith('# ')) {
    return new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 320, after: 160 },
      children: [new TextRun({ text: linha.slice(2), bold: true, size: 28 })],
    })
  }
  if (linha.startsWith('- ') || linha.startsWith('* ')) {
    return new Paragraph({
      bullet: { level: 0 },
      spacing: { after: 80 },
      children: [new TextRun({ text: linha.slice(2) })],
    })
  }
  if (linha.trim() === '') {
    return new Paragraph({ spacing: { after: 60 }, children: [] })
  }
  return new Paragraph({
    spacing: { after: 100 },
    alignment: AlignmentType.JUSTIFIED,
    children: [new TextRun({ text: linha })],
  })
}

const SEM_BORDA = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }

// Papel timbrado: logo à esquerda; nome, OAB, endereço e contatos à direita.
function cabecalhoEscritorio(logo: LogoDocumento | null, escritorio: DadosEscritorioDocumento | undefined): Array<Paragraph | Table> {
  const linhaInfo = (texto: string, opcoes: { bold?: boolean; size?: number; color?: string } = {}) =>
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { after: 40 },
      children: [new TextRun({ text: texto, bold: opcoes.bold, size: opcoes.size ?? 17, color: opcoes.color ?? COR_TEXTO_SUAVE })],
    })

  const info: Paragraph[] = []
  if (escritorio?.nome) info.push(linhaInfo(escritorio.nome, { bold: true, size: 26, color: COR_PRIMARIA }))
  if (escritorio?.oab) info.push(linhaInfo(`OAB: ${escritorio.oab}`))
  if (escritorio?.cnpj) info.push(linhaInfo(`CNPJ: ${escritorio.cnpj}`))
  if (escritorio?.endereco) info.push(linhaInfo(escritorio.endereco))
  const contatos = [escritorio?.telefone && `Tel.: ${escritorio.telefone}`, escritorio?.email && `E-mail: ${escritorio.email}`].filter(Boolean).join('  ·  ')
  if (contatos) info.push(linhaInfo(contatos))
  if (info.length === 0) info.push(new Paragraph({ children: [] }))

  const logoParagrafo = new Paragraph({
    children: logo ? [new ImageRun({
      type: logo.type,
      data: logo.data,
      transformation: { width: logo.width, height: logo.height },
      altText: { name: 'Logotipo do escritório', description: 'Logotipo do escritório', title: 'Logotipo' },
    })] : [],
  })

  const bordas = { top: SEM_BORDA, bottom: SEM_BORDA, left: SEM_BORDA, right: SEM_BORDA, insideHorizontal: SEM_BORDA, insideVertical: SEM_BORDA }
  return [
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: bordas,
      rows: [new TableRow({
        children: [
          new TableCell({ width: { size: 40, type: WidthType.PERCENTAGE }, verticalAlign: 'center', children: [logoParagrafo] }),
          new TableCell({ width: { size: 60, type: WidthType.PERCENTAGE }, verticalAlign: 'center', children: info }),
        ],
      })],
    }),
    new Paragraph({
      border: { bottom: { color: COR_PRIMARIA, space: 4, style: BorderStyle.SINGLE, size: 12 } },
      spacing: { after: 200 },
      children: [],
    }),
  ]
}

function temInfoEscritorio(escritorio?: DadosEscritorioDocumento) {
  return Boolean(escritorio && (escritorio.nome || escritorio.oab || escritorio.cnpj || escritorio.endereco || escritorio.telefone || escritorio.email))
}

export async function gerarDocumentoWord(config: DocumentoConfig) {
  const { titulo, conteudo, autor = 'Kealex AI', data = new Date() } = config
  const logo = config.logoDataUrl ? await prepararLogo(config.logoDataUrl) : null
  const comCabecalho = Boolean(logo || temInfoEscritorio(config.escritorio))
  const dataFormatada = `${data.toLocaleDateString('pt-BR')} às ${data.toLocaleTimeString('pt-BR')}`

  const paragrafos = conteudo.split('\n').map(paragrafoDoMarkdown)

  const cabecalhoComTimbrado = comCabecalho ? {
    properties: { page: { margin: { top: 2000, bottom: 1300, left: 1300, right: 1300 } } },
    headers: {
      default: new Header({ children: cabecalhoEscritorio(logo, config.escritorio) }),
    },
    footers: {
      default: new Footer({
        children: [
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ children: ['Página ', PageNumber.CURRENT, ' de ', PageNumber.TOTAL_PAGES], size: 16, color: COR_TEXTO_SUAVE })],
          }),
        ],
      }),
    },
  } : {}

  const doc = new Document({
    sections: [
      {
        ...cabecalhoComTimbrado,
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER,
            spacing: { after: 80 },
            children: [new TextRun({ text: titulo, bold: true, size: 30, color: COR_PRIMARIA })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 280 },
            children: [new TextRun({ text: `Gerado por ${autor} em ${dataFormatada}`, size: 18, color: COR_TEXTO_SUAVE })],
          }),

          ...paragrafos,

          new Paragraph({
            border: { top: { color: 'CCCCCC', space: 6, style: BorderStyle.SINGLE, size: 6 } },
            spacing: { before: 360, after: 80 },
            children: [],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: 'Documento gerado pelo Kealex. Este material é apenas referência: confira os dados com o responsável técnico antes de usá-lo.', size: 16, color: COR_TEXTO_SUAVE, italics: true })],
          }),
        ],
      },
    ],
  })

  const blob = await Packer.toBlob(doc)
  const nomeArquivo = `${titulo.replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '')}_${new Date().getTime()}.docx`
  saveAs(blob, nomeArquivo)
}

export async function gerarDocumentoWordDoChat(
  titulo: string,
  mensagens: Array<{ role: string; content: string }>,
  autor?: string
) {
  // Extrair apenas respostas da IA
  const conteudoIA = mensagens
    .filter((m) => m.role === 'assistant')
    .map((m) => m.content)
    .join('\n\n---\n\n')

  await gerarDocumentoWord({
    titulo,
    conteudo: conteudoIA,
    autor,
    data: new Date(),
  })
}
