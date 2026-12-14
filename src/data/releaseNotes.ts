// Fonte única das notas de versão exibidas no sistema.
// Ao publicar uma versão: adicione a entrada no topo, atualize "version" em package.json
// e registre a mesma versão em CHANGELOG.md.
// Use **texto** para destacar o ponto principal de um item.

export type ReleaseSectionType = 'novidade' | 'melhoria' | 'correcao'

export type ReleaseSection = {
  tipo: ReleaseSectionType
  titulo: string
  itens: string[]
}

export type ReleaseNote = {
  version: string
  date: string
  resumo: string
  secoes: ReleaseSection[]
}

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: '1.5.0',
    date: '14/12/2026',
    resumo: 'Certidões ganharam uma área própria para **emitir** e **consultar**. A análise de documentos e as chaves de IA ficaram mais simples de configurar.',
    secoes: [
      {
        tipo: 'novidade',
        titulo: 'Novidades',
        itens: [
          '**Emitir Certidões** e **Consultar Certidões** em uma só área.',
          'Emissão de **CND Federal, CND Estadual, CNDT e CRF/FGTS**, com o canal de cada uma indicado no card.',
          'Chaves de IA **por tipo**: modelo padrão de um provedor ou modelo específico.',
          'Advogados e administradores cadastram as **próprias chaves de IA** em Meu perfil.',
        ],
      },
      {
        tipo: 'melhoria',
        titulo: 'Melhorias',
        itens: [
          'Análise de documentos usa a **sua chave de IA ativa**. Sem chave, usa a configuração do administrador.',
          'O chip da análise mostra **"Minha chave"** e o modelo em uso.',
          'Análise de documentos **não depende mais do Google Drive**.',
          'Chave do Google **confirmada com o Gemini** ao salvar.',
          'Perfil mais enxuto: os cards de **Google Drive** e de cadastro de chave de provedor foram removidos.',
        ],
      },
      {
        tipo: 'correcao',
        titulo: 'Correções',
        itens: [
          'Credencial recusada agora mostra o **motivo informado pelo provedor**.',
          'A análise de documentos passou a **usar a chave cadastrada** pelo usuário.',
        ],
      },
    ],
  },
  {
    version: '1.4.0',
    date: '08/12/2026',
    resumo: 'Processos com **tela dedicada**, calculadoras de contratos e a **Kea Store** para créditos e integrações.',
    secoes: [
      {
        tipo: 'novidade',
        titulo: 'Novidades',
        itens: [
          'Processos com **tela dedicada**, detalhes e filtros.',
          '**Calculadoras** e ferramentas para criar e consultar contratos.',
          'Créditos e integrações pela **Kea Store**.',
        ],
      },
      {
        tipo: 'melhoria',
        titulo: 'Melhorias',
        itens: [
          'APIs de **intimações e audiências** atualizadas para a versão 1.',
          'Autenticação e permissões **aprimoradas** para proteger os fluxos da aplicação.',
        ],
      },
    ],
  },
]

export const CURRENT_RELEASE = RELEASE_NOTES[0]
export const CURRENT_VERSION = CURRENT_RELEASE.version
