// Logotipo da advocacia usado nas guias de pagamento. Fica somente neste navegador (localStorage),
// como imagem em data URL. Não é enviado ao servidor nem guarda credenciais.
const CHAVE = 'kealex:guia:logotipo'
export const LOGO_MAX_BYTES = 300 * 1024
export const LOGO_TIPOS_ACEITOS = ['image/png', 'image/jpeg']

export function lerLogoGuia(): string | null {
  try {
    return window.localStorage.getItem(CHAVE)
  } catch {
    return null
  }
}

export function salvarLogoGuia(dataUrl: string): void {
  try {
    window.localStorage.setItem(CHAVE, dataUrl)
  } catch {
    // Armazenamento cheio ou bloqueado: o logotipo continua disponível só nesta sessão.
  }
}

export function removerLogoGuia(): void {
  try {
    window.localStorage.removeItem(CHAVE)
  } catch {
    // Sem efeito quando o armazenamento está indisponível.
  }
}

export function lerArquivoComoDataUrl(arquivo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader()
    leitor.onload = () => resolve(String(leitor.result))
    leitor.onerror = () => reject(leitor.error)
    leitor.readAsDataURL(arquivo)
  })
}
