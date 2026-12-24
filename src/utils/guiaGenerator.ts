import { jsPDF } from 'jspdf'
import * as bwipjs from 'bwip-js/browser'

export interface GuiaData {
  numeroProcesso: string
  titulo: string
  vara: string
  tribunal: string
  clienteNome: string
  tipo: 'custas' | 'honorarios' | 'deposito' | 'multa' | 'outro'
  valor: number
  vencimento: string
  descricao: string
  codigoBarras?: string
  dataEmissao?: string
  logoDataUrl?: string
}

const TIPOS_GUIA: Record<GuiaData['tipo'], string> = {
  custas: 'Custas Processuais',
  honorarios: 'Honorários Periciais',
  deposito: 'Depósito Judicial',
  multa: 'Multa',
  outro: 'Outro',
}

const gerarCodigoBarrasNumero = (valor: number, vencimento: string): string => {
  const banco = '001'
  const dataVenc = new Date(vencimento)
  const diasDesdeBase = Math.floor((dataVenc.getTime() - new Date('2025-01-01').getTime()) / (1000 * 60 * 60 * 24))
  const vencFormatado = String(Math.max(0, diasDesdeBase)).padStart(6, '0')
  const valorFormatado = String(Math.round(valor * 100)).padStart(10, '0')
  const sequencial = String(Math.floor(Math.random() * 10000000000)).padStart(10, '0')
  return `${banco}${vencFormatado}${valorFormatado}${sequencial}`
}

// Linha numérica de 44 dígitos usa Intercalado 2 de 5 (layout bancário);
// outros tamanhos usam Code 128, que lê qualquer sequência de dígitos.
function renderizarCodigoBarras(numero: string): { dataUrl: string; proporcao: number } {
  const digitos = numero.replace(/\D/g, '')
  const canvas = document.createElement('canvas')
  bwipjs.toCanvas(canvas, {
    bcid: digitos.length === 44 ? 'interleaved2of5' : 'code128',
    text: digitos,
    scale: 4,
    height: 14,
    includetext: false,
    paddingwidth: 0,
    paddingheight: 0,
  })
  return { dataUrl: canvas.toDataURL('image/png'), proporcao: canvas.height / canvas.width }
}

function formatarLinhaNumerica(numero: string): string {
  if (numero.length === 44) {
    return `${numero.slice(0, 11)} ${numero.slice(11, 22)} ${numero.slice(22, 33)} ${numero.slice(33)}`
  }
  return numero.replace(/(.{4})/g, '$1 ').trim()
}

export async function gerarGuiaTJMG(data: GuiaData): Promise<void> {
  const codigoGerado = !data.codigoBarras
  const codigoNumero = (data.codigoBarras || gerarCodigoBarrasNumero(data.valor, data.vencimento)).replace(/\D/g, '')
  const dataEmissao = data.dataEmissao || new Date().toLocaleDateString('pt-BR')
  const dataVencimento = new Date(data.vencimento).toLocaleDateString('pt-BR')
  const valorFormatado = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(data.valor)

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const esquerda = 15
  const direita = 195
  let y = 14

  const titulo = (texto: string) => {
    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    doc.text(texto, esquerda, y)
    y += 7
  }
  const campo = (rotulo: string, valor: string) => {
    doc.setFontSize(9)
    doc.setFont('helvetica', 'bold')
    doc.text(rotulo, esquerda, y)
    doc.setFont('helvetica', 'normal')
    const linhas = doc.splitTextToSize(valor, 125)
    doc.text(linhas, 60, y)
    y += Math.max(1, linhas.length) * 5 + 1
  }
  const separador = () => {
    doc.setDrawColor(0)
    doc.line(esquerda, y, direita, y)
    y += 5
  }

  // Cabeçalho: logotipo da advocacia à esquerda, título centralizado
  if (data.logoDataUrl) {
    const propriedades = doc.getImageProperties(data.logoDataUrl)
    const proporcao = propriedades.height / propriedades.width
    const largura = Math.min(50, 22 / proporcao)
    const altura = largura * proporcao
    const formato = data.logoDataUrl.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG'
    doc.addImage(data.logoDataUrl, formato, esquerda, y, largura, altura)
  }
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text('GUIA DE PAGAMENTO', 105, y + 6, { align: 'center' })
  doc.setFontSize(11)
  doc.text('TRIBUNAL DE JUSTIÇA DE MINAS GERAIS', 105, y + 13, { align: 'center' })
  y += 26
  separador()
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text(`Data de emissão: ${dataEmissao}`, direita, y, { align: 'right' })
  y += 7

  titulo('1. IDENTIFICAÇÃO DO PROCESSO')
  campo('Número do processo:', data.numeroProcesso)
  campo('Vara:', data.vara)
  campo('Tribunal:', data.tribunal)
  campo('Título:', data.titulo)
  separador()

  titulo('2. DADOS DO PAGAMENTO')
  campo('Tipo de guia:', TIPOS_GUIA[data.tipo])
  campo('Valor:', valorFormatado)
  campo('Vencimento:', dataVencimento)
  campo('Responsável:', data.clienteNome)
  separador()

  titulo('3. CÓDIGO DE BARRAS PARA PAGAMENTO')
  const codigo = renderizarCodigoBarras(codigoNumero)
  const larguraCodigo = 130
  const alturaCodigo = Math.min(30, larguraCodigo * codigo.proporcao)
  doc.addImage(codigo.dataUrl, 'PNG', (210 - larguraCodigo) / 2, y, larguraCodigo, alturaCodigo)
  y += alturaCodigo + 5
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text(formatarLinhaNumerica(codigoNumero), 105, y, { align: 'center' })
  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  const aviso = codigoGerado
    ? 'Código gerado pelo sistema para conferência interna. Confirme o código oficial com o tribunal ou banco antes de efetuar o pagamento.'
    : 'Utilize este código de barras para pagamento em qualquer banco ou instituição financeira, até a data de vencimento.'
  const avisoLinhas = doc.splitTextToSize(aviso, 170)
  doc.text(avisoLinhas, 105, y, { align: 'center' })
  y += avisoLinhas.length * 4 + 3
  separador()

  titulo('4. DESCRIÇÃO DO PAGAMENTO')
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  const descricaoLinhas = doc.splitTextToSize(data.descricao || '—', 170)
  doc.text(descricaoLinhas, esquerda, y)
  y += descricaoLinhas.length * 5 + 4
  separador()

  titulo('5. INSTRUÇÕES IMPORTANTES')
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  const instrucoes = [
    '- O pagamento deve ser realizado até a data de vencimento indicada acima.',
    '- Após o pagamento, guarde o comprovante.',
    '- Em caso de dúvidas, entre em contato com o tribunal responsável.',
    '- Documento gerado pelo sistema Kealex.',
  ]
  instrucoes.forEach((texto) => {
    doc.text(texto, esquerda, y)
    y += 5
  })

  y += 10
  doc.line(esquerda, y, 70, y)
  y += 4
  doc.setFontSize(8)
  doc.text('Assinatura do responsável', esquerda, y)

  doc.setFontSize(7)
  doc.setTextColor(120)
  doc.text(`Gerado em ${new Date().toLocaleString('pt-BR')} | Sistema Kealex`, 105, 287, { align: 'center' })

  const nomeArquivo = `Guia_${data.numeroProcesso.replace(/\D/g, '')}_${Date.now()}.pdf`
  doc.save(nomeArquivo)
}
