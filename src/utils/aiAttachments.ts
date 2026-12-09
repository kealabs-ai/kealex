import { jsPDF } from 'jspdf'
import { analiseDocumentosApi } from '../api/analiseDocumentos'

const MAX_FILE_SIZE = 10 * 1024 * 1024
const DOCUMENT_EXTENSIONS = new Set(['pdf', 'doc', 'docx', 'txt', 'md'])
const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png'])

function extensionOf(name: string) {
  return name.split('.').pop()?.toLocaleLowerCase('pt-BR') ?? ''
}

async function imageAsPdf(file: File) {
  const image = await createImageBitmap(file)
  try {
    const scale = Math.min(1, 2400 / Math.max(image.width, image.height))
    const width = Math.max(1, Math.round(image.width * scale))
    const height = Math.max(1, Math.round(image.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Não foi possível preparar a imagem para análise.')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, width, height)
    context.drawImage(image, 0, 0, width, height)

    const pdf = new jsPDF({ orientation: width > height ? 'landscape' : 'portrait', unit: 'pt', format: [width, height], compress: true })
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.88), 'JPEG', 0, 0, width, height, undefined, 'FAST')
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'imagem'
    return new File([pdf.output('blob')], `${baseName}.pdf`, { type: 'application/pdf' })
  } finally {
    image.close()
  }
}

export async function prepareAnalysisFiles(files: File[]) {
  if (!files.length) throw new Error('Selecione pelo menos um arquivo para analisar.')

  const prepared: File[] = []
  for (const file of files) {
    if (!file.size || file.size > MAX_FILE_SIZE) {
      throw new Error(`${file.name}: cada arquivo deve ter até 10 MB.`)
    }
    const extension = extensionOf(file.name)
    if (DOCUMENT_EXTENSIONS.has(extension)) {
      prepared.push(file)
      continue
    }
    if (IMAGE_EXTENSIONS.has(extension) && file.type.startsWith('image/')) {
      const pdf = await imageAsPdf(file)
      if (pdf.size > MAX_FILE_SIZE) throw new Error(`${file.name}: a imagem convertida excede o limite de 10 MB.`)
      prepared.push(pdf)
      continue
    }
    throw new Error(`${file.name}: formato não suportado. Use PDF, DOC, DOCX, TXT, Markdown, JPG ou PNG.`)
  }
  return prepared
}

export async function analyzeAttachments(files: File[], prompt: string, agentId?: string) {
  const preparedFiles = await prepareAnalysisFiles(files)
  const conversation = await analiseDocumentosApi.create()
  try {
    for (const file of preparedFiles) await analiseDocumentosApi.upload(conversation.id, file)
    const response = await analiseDocumentosApi.send(conversation.id, prompt, agentId)
    return response.content
  } catch (error) {
    try { await analiseDocumentosApi.remove(conversation.id) } catch { /* Preserve the original analysis error. */ }
    throw error
  }
}
