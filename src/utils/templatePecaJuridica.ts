import { AlignmentType, BorderStyle, Document, Footer, HeadingLevel, PageBreak, PageNumber, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx'
import { saveAs } from 'file-saver'

// Template manual para montagem de peças e modelos jurídicos.
// Os campos entre colchetes [ ] devem ser substituídos pelos dados do caso. Nenhum fundamento legal
// ou jurisprudência é fornecido: a conferência é responsabilidade de quem assina a peça.

const COR = '1F3A5F'
const COR_SUAVE = '5B6470'
const FONTE = 'Times New Roman'

const texto = (conteudo: string, opcoes: { bold?: boolean; italics?: boolean; size?: number; color?: string } = {}) =>
  new TextRun({ text: conteudo, font: FONTE, size: opcoes.size ?? 24, bold: opcoes.bold, italics: opcoes.italics, color: opcoes.color })

const paragrafo = (conteudo: string, opcoes: { align?: (typeof AlignmentType)[keyof typeof AlignmentType]; bold?: boolean; italics?: boolean; recuo?: boolean; color?: string; size?: number } = {}) =>
  new Paragraph({
    alignment: opcoes.align ?? AlignmentType.JUSTIFIED,
    spacing: { after: 200, line: 360 },
    indent: opcoes.recuo ? { firstLine: 709 } : undefined,
    children: [texto(conteudo, { bold: opcoes.bold, italics: opcoes.italics, color: opcoes.color, size: opcoes.size })],
  })

const titulo = (conteudo: string, nivel: 1 | 2 = 2) =>
  new Paragraph({
    heading: nivel === 1 ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_2,
    alignment: nivel === 1 ? AlignmentType.CENTER : AlignmentType.LEFT,
    spacing: { before: nivel === 1 ? 240 : 320, after: 160 },
    children: [texto(conteudo, { bold: true, size: nivel === 1 ? 28 : 24, color: COR })],
  })

const instrucao = (conteudo: string) =>
  new Paragraph({
    spacing: { after: 200, line: 300 },
    shading: { fill: 'EEF3F8' },
    children: [texto(`Instrução: ${conteudo}`, { italics: true, size: 20, color: COR_SUAVE })],
  })

const item = (conteudo: string) =>
  new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 100, line: 300 },
    children: [texto(conteudo, { size: 22 })],
  })

const celula = (conteudo: string, larguraPct: number, cabecalho = false) =>
  new TableCell({
    width: { size: larguraPct, type: WidthType.PERCENTAGE },
    shading: cabecalho ? { fill: COR } : undefined,
    margins: { top: 80, bottom: 80, left: 100, right: 100 },
    children: [new Paragraph({ children: [texto(conteudo, { size: 20, bold: cabecalho, color: cabecalho ? 'FFFFFF' : undefined })] })],
  })

const tabelaCampos = (linhas: Array<[string, string, string]>) =>
  new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, children: [celula('Campo', 28, true), celula('Como preencher', 42, true), celula('Exemplo de preenchimento', 30, true)] }),
      ...linhas.map(([campo, como, exemplo]) => new TableRow({ children: [celula(campo, 28), celula(como, 42), celula(exemplo, 30)] })),
    ],
  })

function manual(): Array<Paragraph | Table> {
  return [
    titulo('Template de Peças e Modelos Jurídicos', 1),
    paragrafo('Manual de preenchimento', { align: AlignmentType.CENTER, bold: true, color: COR_SUAVE }),

    titulo('1. Como usar este template'),
    item('Salve uma cópia deste arquivo para cada peça. Não preencha o modelo original.'),
    item('Substitua todos os campos entre colchetes [ ] pelos dados do caso.'),
    item('Remova os trechos marcados como "Instrução" antes de finalizar a peça.'),
    item('Escolha o tipo de peça no título do modelo e ajuste o pedido ao caso concreto.'),
    item('Revise nomes, números de processo, valores, datas e dispositivos legais contra os documentos originais.'),
    item('Cite a fonte de cada fundamento jurídico e confira se a jurisprudência está vigente.'),
    item('Oculte dados pessoais de terceiros que não sejam necessários à peça (LGPD).'),
    item('Salve o resultado em .docx e anexe-o ao processo em Documentos, vinculando-o ao número do processo.'),

    titulo('2. Campos padrão'),
    tabelaCampos([
      ['[JUÍZO / TRIBUNAL]', 'Órgão competente para a ação, conforme a distribuição do processo.', 'Ex.: 1ª Vara Cível da Comarca de [cidade]'],
      ['[NÚMERO DO PROCESSO]', 'Número CNJ de 20 dígitos, quando já houver processo.', 'Ex.: 0000000-00.0000.0.00.0000'],
      ['[NOME COMPLETO] e qualificação', 'Nacionalidade, estado civil, profissão, CPF/CNPJ e endereço, conforme os documentos.', 'Ex.: [nome], brasileiro(a), casado(a), [profissão], CPF [nº]'],
      ['[VALOR DA CAUSA]', 'Valor econômico pretendido, em reais, com extenso.', 'Ex.: R$ 10.000,00 (dez mil reais)'],
      ['[OAB/UF]', 'Número de inscrição na OAB do advogado que assina a peça.', 'Ex.: OAB/UF nº [número]'],
      ['[DATA]', 'Cidade e data do protocolo.', 'Ex.: [cidade], [dia] de [mês] de [ano]'],
    ]),

    titulo('3. Estrutura recomendada da peça'),
    item('Endereçamento ao juízo ou tribunal competente.'),
    item('Qualificação das partes e identificação do processo.'),
    item('Introdução, com o fundamento de cabimento e o tipo de pedido.'),
    item('Dos fatos, em ordem cronológica, com referência aos documentos que os comprovam.'),
    item('Do direito, com os fundamentos legais, doutrinários e jurisprudenciais.'),
    item('Dos pedidos, numerados, com o pedido principal e os subsidiários.'),
    item('Do valor da causa e das provas a serem produzidas.'),
    item('Fechamento, data e assinatura do advogado com a OAB.'),
  ]
}

function modelo(): Paragraph[] {
  return [
    titulo('Modelo de Peça', 1),
    instrucao('Substitua [TIPO DE PEÇA] pelo nome da peça (ex.: petição inicial, contestação, recurso). Mantenha a estrutura e troque os campos.'),

    paragrafo('EXCELENTÍSSIMO(A) SENHOR(A) DOUTOR(A) JUIZ(A) DE DIREITO DA [__] VARA [__] DA COMARCA DE [__]', { align: AlignmentType.CENTER, bold: true }),
    paragrafo('Processo nº [NÚMERO DO PROCESSO]', { align: AlignmentType.LEFT }),

    paragrafo('[NOME COMPLETO], [nacionalidade], [estado civil], [profissão], inscrito(a) no CPF sob o nº [__], residente e domiciliado(a) na [endereço completo], por intermédio de seu advogado que esta subscreve (procuração anexa), vem, respeitosamente, apresentar [TIPO DE PEÇA], com fundamento em [dispositivos legais aplicáveis], pelos fatos e fundamentos a seguir expostos.', { recuo: true }),
    instrucao('Na qualificação da parte contrária, use a mesma estrutura: nome, qualificação e endereço, quando conhecidos.'),

    titulo('I – DOS FATOS'),
    instrucao('Narre os fatos em ordem cronológica, com datas, valores e a indicação do documento que comprova cada fato (ex.: "conforme documento nº [__], fl. [__]").'),
    paragrafo('[Descrever o fato 1, com data, local e envolvidos.]', { recuo: true }),
    paragrafo('[Descrever o fato 2, com a consequência para o cliente.]', { recuo: true }),

    titulo('II – DO DIREITO'),
    instrucao('Apresente os fundamentos jurídicos de cada pedido. Cite a norma com artigo e a fonte de doutrina ou jurisprudência, verificando sua vigência.'),
    paragrafo('[Fundamento legal 1: norma, artigo e aplicação ao caso concreto.]', { recuo: true }),
    paragrafo('[Fundamento legal 2 / jurisprudência: tribunal, número do precedente e data.]', { recuo: true }),

    titulo('III – DOS PEDIDOS'),
    paragrafo('Diante do exposto, requer:', { recuo: true }),
    paragrafo('a) [pedido principal, com o resultado pretendido];', { recuo: true }),
    paragrafo('b) [pedido subsidiário, se houver];', { recuo: true }),
    paragrafo('c) a citação / intimação de [parte contrária] para [apresentar resposta / cumprir a decisão], no prazo legal;', { recuo: true }),
    paragrafo('d) a produção de todas as provas admitidas em direito, em especial [provas específicas];', { recuo: true }),
    paragrafo('e) a condenação da parte contrária ao pagamento de custas processuais e honorários advocatícios, nos termos da lei.', { recuo: true }),

    titulo('IV – DO VALOR DA CAUSA'),
    paragrafo('Dá-se à causa o valor de R$ [VALOR] ([valor por extenso]), para fins de alçada e recolhimento de custas.', { recuo: true }),

    titulo('V – DAS PROVAS'),
    paragrafo('Protesta-se pela produção de todos os meios de prova admitidos em direito, especialmente documental, testemunhal e pericial, a serem especificados oportunamente. [Ajuste ou remova conforme o caso.]', { recuo: true }),

    paragrafo('Termos em que,', { recuo: true, align: AlignmentType.LEFT }),
    paragrafo('pede deferimento.', { recuo: true, align: AlignmentType.LEFT }),
    paragrafo('[CIDADE], [DIA] de [MÊS] de [ANO].', { align: AlignmentType.CENTER }),
    paragrafo('____________________________________', { align: AlignmentType.CENTER }),
    paragrafo('[NOME DO ADVOGADO] – OAB/[UF] nº [número]', { align: AlignmentType.CENTER, bold: true }),
  ]
}

function checklist(): Paragraph[] {
  return [
    titulo('Checklist antes de protocolar', 1),
    item('Todos os campos entre colchetes foram substituídos e as instruções foram removidas.'),
    item('Nomes, CPF/CNPJ, endereços e números de processo conferem com os documentos.'),
    item('Prazo processual verificado e tempestividade confirmada.'),
    item('Valor da causa calculado e recolhimento de custas conferido.'),
    item('Procuração e documentos essenciais anexados e numerados conforme citados nos fatos.'),
    item('Fundamentos legais e jurisprudência citados com fonte e vigência confirmadas.'),
    item('Peça revisada e assinada pelo advogado habilitado, com OAB/UF correta.'),
    item('Arquivo salvo em .docx e anexado ao processo em Documentos.'),
  ]
}

export async function gerarTemplatePecaJuridica() {
  const doc = new Document({
    styles: { default: { document: { run: { font: FONTE, size: 24 } } } },
    sections: [{
      properties: { page: { margin: { top: 1418, bottom: 1134, left: 1701, right: 1134 } } },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.RIGHT,
            border: { top: { color: 'CCCCCC', space: 4, style: BorderStyle.SINGLE, size: 4 } },
            children: [new TextRun({ children: ['Template jurídico · Página ', PageNumber.CURRENT, ' de ', PageNumber.TOTAL_PAGES], font: FONTE, size: 16, color: COR_SUAVE })],
          })],
        }),
      },
      children: [
        ...manual(),
        new Paragraph({ children: [new PageBreak()] }),
        ...modelo(),
        new Paragraph({ children: [new PageBreak()] }),
        ...checklist(),
      ],
    }],
  })
  const blob = await Packer.toBlob(doc)
  saveAs(blob, 'Template_Pecas_e_Modelos_Juridicos.docx')
}
