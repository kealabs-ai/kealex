// Monta as rubricas de verbas trabalhistas a partir de variáveis do contrato.
// As premissas são explícitas: o motor (svc-calculadoras, VERBAS_TRABALHISTAS) não aplica
// regras legais automáticas; reflexos, médias, prescrição, INSS e IRRF não são calculados aqui.

export interface VariaveisTrabalhistas {
  salario: number
  horasMes: number
  diasSaldo: number
  mesesDecimo: number
  mesesFerias: number
  mesesFgts: number
  multaFgts: boolean
  diasAvisoPrevio: number
  horasExtras: number
  percentualHorasExtras: number
  horasNoturnas: number
  percentualNoturno: number
  percentualInsalubridade: number
  percentualPericulosidade: number
}

export interface RubricaTrabalhista {
  descricao: string
  valor_centavos: number
  quantidade: string
  multiplicador: string
  ajustes: Array<{ percentual: string }>
}

export const VARIAVEIS_TRABALHISTAS_PADRAO: VariaveisTrabalhistas = {
  salario: 0,
  horasMes: 220,
  diasSaldo: 0,
  mesesDecimo: 0,
  mesesFerias: 0,
  mesesFgts: 0,
  multaFgts: false,
  diasAvisoPrevio: 0,
  horasExtras: 0,
  percentualHorasExtras: 50,
  horasNoturnas: 0,
  percentualNoturno: 20,
  percentualInsalubridade: 0,
  percentualPericulosidade: 0,
}

const dentro = (valor: number, min: number, max: number) => Number.isFinite(valor) && valor >= min && valor <= max

export function validarVariaveisTrabalhistas(v: VariaveisTrabalhistas): string[] {
  const erros: string[] = []
  if (!(Number.isFinite(v.salario) && v.salario > 0)) erros.push('Informe um salário-base maior que zero.')
  if (!dentro(v.horasMes, 1, 400)) erros.push('Horas mensais de referência devem estar entre 1 e 400.')
  if (!dentro(v.diasSaldo, 0, 30)) erros.push('Dias de saldo de salário devem estar entre 0 e 30.')
  if (!dentro(v.mesesDecimo, 0, 12)) erros.push('Meses do 13º proporcional devem estar entre 0 e 12.')
  if (!dentro(v.mesesFerias, 0, 12)) erros.push('Meses de férias proporcionais devem estar entre 0 e 12.')
  if (!dentro(v.mesesFgts, 0, 600)) erros.push('Meses de FGTS devem estar entre 0 e 600.')
  if (!dentro(v.diasAvisoPrevio, 0, 90)) erros.push('Dias de aviso prévio indenizado devem estar entre 0 e 90.')
  if (!dentro(v.horasExtras, 0, 1000)) erros.push('Horas extras devem estar entre 0 e 1000.')
  if (!dentro(v.horasNoturnas, 0, 1000)) erros.push('Horas noturnas devem estar entre 0 e 1000.')
  if (!dentro(v.percentualHorasExtras, 0, 1000)) erros.push('Percentual de horas extras inválido.')
  if (!dentro(v.percentualNoturno, 0, 1000)) erros.push('Percentual de adicional noturno inválido.')
  if (!dentro(v.percentualInsalubridade, 0, 100)) erros.push('Percentual de insalubridade deve estar entre 0 e 100.')
  if (!dentro(v.percentualPericulosidade, 0, 100)) erros.push('Percentual de periculosidade deve estar entre 0 e 100.')
  if (v.percentualInsalubridade > 0 && v.percentualPericulosidade > 0) erros.push('Insalubridade e periculosidade não são cumuláveis: escolha o adicional mais favorável (CLT, art. 193, §2º).')
  return erros
}

const fator = (valor: number) => (Number.isInteger(valor) ? String(valor) : valor.toFixed(10))

export function montarRubricasTrabalhistas(v: VariaveisTrabalhistas): RubricaTrabalhista[] {
  const valorBase = Math.round(v.salario * 100)
  const rubricas: RubricaTrabalhista[] = []
  const adicionar = (descricao: string, quantidade: number, multiplicador = 1, percentual = 0) => {
    if (!(quantidade > 0)) return
    rubricas.push({
      descricao,
      valor_centavos: valorBase,
      quantidade: fator(quantidade),
      multiplicador: fator(multiplicador),
      ajustes: percentual > 0 ? [{ percentual: String(percentual) }] : [],
    })
  }
  adicionar('Saldo de salário', v.diasSaldo / 30)
  adicionar('13º salário proporcional', v.mesesDecimo / 12)
  adicionar('Férias proporcionais', v.mesesFerias / 12)
  adicionar('Terço constitucional de férias', v.mesesFerias / 36)
  adicionar('FGTS (8% sobre o salário-base por mês)', v.mesesFgts, 0.08)
  if (v.multaFgts) adicionar('Multa de 40% do FGTS', v.mesesFgts, 0.032)
  adicionar('Aviso prévio indenizado', v.diasAvisoPrevio / 30)
  adicionar(`Horas extras (${v.percentualHorasExtras}%)`, v.horasExtras / v.horasMes, 1, v.percentualHorasExtras)
  adicionar(`Adicional noturno (${v.percentualNoturno}%)`, v.horasNoturnas / v.horasMes, 1, v.percentualNoturno)
  adicionar(`Insalubridade (${v.percentualInsalubridade}%)`, 1, 1, v.percentualInsalubridade)
  adicionar(`Periculosidade (${v.percentualPericulosidade}%)`, 1, 1, v.percentualPericulosidade)
  return rubricas
}

const brl = (reais: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(reais)

// Linhas de variáveis para colar no processo ou no relatório.
export function resumoVariaveisTrabalhistas(v: VariaveisTrabalhistas): string[] {
  return [
    `Salário-base: ${brl(v.salario)} (referência de ${v.horasMes} h/mês)`,
    `Saldo de salário: ${v.diasSaldo} dias`,
    `13º proporcional: ${v.mesesDecimo}/12`,
    `Férias proporcionais com 1/3: ${v.mesesFerias}/12`,
    `FGTS: ${v.mesesFgts} meses a 8%${v.multaFgts ? ' com multa de 40%' : ''}`,
    `Aviso prévio indenizado: ${v.diasAvisoPrevio} dias`,
    `Horas extras: ${v.horasExtras} h a ${v.percentualHorasExtras}%`,
    `Adicional noturno: ${v.horasNoturnas} h a ${v.percentualNoturno}%`,
    `Insalubridade: ${v.percentualInsalubridade}%`,
    `Periculosidade: ${v.percentualPericulosidade}%`,
  ]
}
