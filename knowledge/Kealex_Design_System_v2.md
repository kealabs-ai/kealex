# Kealex — Design System e referência para IA

Versão 2.0 | Proposta para validação | 06/12/2026

## 1. Contexto e autoridade
Site de referência: https://kealex.com.br. A consulta retornou apenas o título da página, sem CSS ou logotipo verificável. Portanto, os HEX e a tipografia abaixo são uma proposta, não uma extração oficial. Antes de aplicar, o agente deve inspecionar os arquivos CSS, tokens, fontes e logotipo do projeto existente e reconciliar divergências com o responsável. Não substituir a marca automaticamente.

A Kealex é uma plataforma jurídica multi-tenant. Priorizar confiança, clareza, segurança, sobriedade e produtividade. Preservar a marca e os componentes existentes quando compatíveis. Idioma pt-BR.

## 2. Tokens de cor — Light e Dark
Usar variáveis semânticas centralizadas, nunca HEX avulso em componentes. O tema padrão segue o sistema operacional; a preferência explícita do usuário prevalece.

```css
:root, [data-theme="light"] {
  color-scheme: light;
  --kea-primary: #173B57;
  --kea-primary-hover: #102C43;
  --kea-on-primary: #FFFFFF;
  --kea-accent: #087F80;
  --kea-accent-soft: #E6F5F4;
  --kea-background: #F5F7FA;
  --kea-surface: #FFFFFF;
  --kea-text: #172B3A;
  --kea-muted: #536577;
  --kea-border: #CBD5E1;
  --kea-input-border: #78899A;
  --kea-focus: #087F80;
  --kea-success: #166534;
  --kea-success-bg: #ECFDF3;
  --kea-warning: #854D0E;
  --kea-warning-bg: #FFF7E0;
  --kea-danger: #B42318;
  --kea-danger-bg: #FEF3F2;
  --kea-info: #175CD3;
  --kea-info-bg: #EFF6FF;
  --kea-disabled: #E8EDF2;
  --kea-on-danger: #FFFFFF;
  --kea-surface-hover: #EEF2F6;
  --kea-overlay: #172B3A99;
  --kea-font: Inter, system-ui, sans-serif;
  --kea-radius: 8px;
  --kea-radius-card: 12px;
  --kea-shadow: 0 2px 8px rgb(23 59 87 / 8%);
}
[data-theme="dark"] {
  color-scheme: dark;
  --kea-primary: #8BC4EF;
  --kea-primary-hover: #ACD8F8;
  --kea-on-primary: #102C43;
  --kea-accent: #5EEAD4;
  --kea-accent-soft: #153D3D;
  --kea-background: #0D1622;
  --kea-surface: #172534;
  --kea-text: #E8F0F7;
  --kea-muted: #A8BACB;
  --kea-border: #34485C;
  --kea-input-border: #778CA1;
  --kea-focus: #5EEAD4;
  --kea-success: #86EFAC;
  --kea-success-bg: #143727;
  --kea-warning: #FCD34D;
  --kea-warning-bg: #392D18;
  --kea-danger: #FDA4AF;
  --kea-danger-bg: #401F28;
  --kea-info: #93C5FD;
  --kea-info-bg: #192F4D;
  --kea-disabled: #293A4A;
  --kea-on-danger: #401F28;
  --kea-surface-hover: #213345;
  --kea-overlay: #00000099;
  --kea-shadow: 0 2px 8px rgb(0 0 0 / 30%);
}
```

| Token | Claro | Escuro |
|---|---|---|
| `primary` | `#173B57` | `#8BC4EF` |
| `primary-hover` | `#102C43` | `#ACD8F8` |
| `on-primary` | `#FFFFFF` | `#102C43` |
| `accent` | `#087F80` | `#5EEAD4` |
| `accent-soft` | `#E6F5F4` | `#153D3D` |
| `background` | `#F5F7FA` | `#0D1622` |
| `surface` | `#FFFFFF` | `#172534` |
| `text` | `#172B3A` | `#E8F0F7` |
| `muted` | `#536577` | `#A8BACB` |
| `border` | `#CBD5E1` | `#34485C` |
| `input-border` | `#78899A` | `#778CA1` |
| `focus` | `#087F80` | `#5EEAD4` |
| `success` | `#166534` | `#86EFAC` |
| `success-bg` | `#ECFDF3` | `#143727` |
| `warning` | `#854D0E` | `#FCD34D` |
| `warning-bg` | `#FFF7E0` | `#392D18` |
| `danger` | `#B42318` | `#FDA4AF` |
| `danger-bg` | `#FEF3F2` | `#401F28` |
| `info` | `#175CD3` | `#93C5FD` |
| `info-bg` | `#EFF6FF` | `#192F4D` |
| `disabled` | `#E8EDF2` | `#293A4A` |
| `on-danger` | `#FFFFFF` | `#401F28` |
| `surface-hover` | `#EEF2F6` | `#213345` |
| `overlay` | `#172B3A99` | `#00000099` |

## 3. Tipografia e layout
- Inter (proposta), fallback system-ui. H1 28/36 peso 700; H2 22/30 peso 600; H3 18/26 peso 600; corpo 14/22 peso 400; label 14/20 peso 600; legenda 12/18. Não usar menos de 12px.
- Espaçamento 4, 8, 12, 16, 24, 32, 48px. Cards com padding 24px, borda 1px, raio 12px. Inputs e botões raio 8px e altura mínima 44px.
- Sidebar 248px, recolhida 72px; topbar 64px. Conteúdo 24px de margem; em mobile 16px, sidebar em drawer. Breakpoints 640, 768, 1024, 1280px.
- Ícones Lucide (proposta): traço 2px, 20px padrão, 16px compacto, 24px destaque. Evitar emojis como ícones funcionais. Preservar logo e mascote oficiais sem distorção; mascote em onboarding, não em alertas críticos.

## 4. Componentes e estados
| Componente | Regra | Exemplo |
|---|---|---|
| Button primary | Fundo primary, texto on-primary; hover primary-hover | Salvar processo |
| Button secondary | Fundo surface, borda input-border, texto primary | Cancelar |
| Button ghost | Transparente, texto primary | Ver detalhes |
| Button danger | Fundo danger, texto on-danger, confirmação quando irreversível | Excluir documento |
| Input | Label acima, placeholder não substitui label, helper abaixo | Número do processo |
| Select | Label, chevron, opção inicial clara | Tribunal |
| Textarea | Altura inicial 112px, contador se houver limite | Observações |
| Checkbox / radio / switch | Label clicável, estado explícito | Notificar movimentações |
| Alert | Ícone + título + descrição, fundo semântico, texto semântico | Prazo próximo |
| Toast | Feedback breve, fechar, não único canal para erros críticos | Alterações salvas |
| Badge | Texto e fundo semântico; nunca só cor | Em andamento |
| Modal | Título, descrição, foco contido, Escape quando seguro, retorno de foco | Confirmar exclusão |
| Table | Cabeçalho, busca, filtros, paginação, ações nomeadas | Processos |
| Upload | Tipos e limite explícitos; progresso, cancelar, erro e retry | Anexar contrato |
| Empty state | Explicar ausência e próxima ação | Nenhum processo encontrado |
| Skeleton | Preservar geometria; aria-busy | Carregando processos |

Estados obrigatórios: default, hover, focus-visible, active, disabled, loading, error, success quando aplicável. Foco: outline 2px com offset 2px. Não remover foco sem alternativa. Desabilitado não recebe ação; loading bloqueia duplicidade e mantém texto inteligível. Erros de campo usam aria-invalid e aria-describedby.

## 5. Mensagens
- Sucesso (CheckCircle): “Processo cadastrado com sucesso.”
- Informação (Info): “A análise do contrato foi iniciada.”
- Aviso (TriangleAlert): “O prazo vence em 2 dias. Revise as pendências.”
- Erro (CircleAlert): “Não foi possível salvar. Tente novamente.”
- Privacidade (ShieldCheck): “Documento restrito ao seu escritório.” Exibir somente se a autorização real garantir isso.
- IA (Sparkles): “Sugestão gerada por IA. Revise antes de utilizar.” Não apresentar inferência como fato jurídico.
- Toast: 4–6s para sucesso informativo; erro persistente quando exige ação. aria-live polite; role=alert para erro urgente. Nunca mostrar stack trace, credenciais ou dados de outro tenant.

## 6. Ícones por domínio
LayoutDashboard (painel), Scale (jurídico), BriefcaseBusiness (processos), Users (clientes), FileText (documentos), FileSearch (análise), CalendarDays (agenda), Bell (notificações), Settings (configurações), ShieldCheck (segurança), Search (buscar), Plus (novo), Pencil (editar), Trash2 (excluir), Download (baixar), RefreshCw (atualizar), Sparkles (IA), ChevronDown (expandir), X (fechar). Ícone isolado exige aria-label e tooltip.

## 7. Acessibilidade e segurança
Meta WCAG 2.2 AA: contraste 4,5:1 texto comum, 3:1 texto grande e elementos gráficos essenciais; verificar combinações reais e estados. Navegação por teclado, foco visível, zoom 200%, reflow 320px, nomes acessíveis, mensagens associadas. Respeitar prefers-reduced-motion.
A interface não é fronteira de segurança: autorização e tenant_id validados no backend; não confiar em IDs do cliente. Não expor documentos, prompts ou dados pessoais em logs, notificações ou exemplos. Utilizar dados fictícios em testes.

## 8. Implementação React + TypeScript
Estrutura sugerida (adaptar ao repositório): src/styles/tokens.css, src/components/ui/{Button,Input,Alert,Badge,Modal,Table,Toast}, src/features/<domínio>, src/lib. Reutilizar biblioteca existente; caso não haja, avaliar Lucide e primitives acessíveis. CSS tokens compartilhados; componentes tipados, sem dependência de regras de negócio.

```tsx
type AlertVariant = 'success' | 'info' | 'warning' | 'danger';
interface AlertProps { variant: AlertVariant; title: string; children?: React.ReactNode; }
```

Exemplo de prompt para Codex:
> Leia este arquivo antes de alterar qualquer tela. Inspecione tokens, componentes e marca existentes. Reutilize componentes compartilhados, implemente todos os estados e responsividade, preserve contratos de API e autorização multi-tenant. Não introduza HEX local, novas bibliotecas ou mudanças globais sem justificativa. Execute lint, typecheck, testes unitários e fluxos Playwright aplicáveis. Informe arquivos modificados, divergências visuais e testes executados.

## 9. Implementação dos temas
- Preferências `light`, `dark`, `system` em Configurações > Aparência; aplicar no elemento HTML via `data-theme`. Resolver `system` com `matchMedia('(prefers-color-scheme: dark)')` e ouvir mudanças somente nesse modo.
- Persistir preferência por usuário autenticado; cache local não sensível com chave por usuário, limpar contexto ao sair. Aplicar antes da primeira pintura para evitar flash. Se houver SSR, reconciliar sem erro de hidratação. Não misturar configuração de aparência com autorização.
- Implementar ThemeProvider tipado e hook `useTheme`; usar a solução existente se já disponível. Remover listeners na desmontagem. Se houver portal de modal/toast, garantir herança do tema no HTML.
- Sidebar, topbar, cards, menus, tooltips, tabelas, inputs, gráficos, calendários, skeletons e overlays devem usar tokens. Não inverter imagens, logotipo ou documentos PDF; usar variante oficial de logo quando disponível. Exportação e impressão: fundo claro e texto escuro.
- Alertas e badges usam fundo e texto semântico correspondentes; botões usam on-primary/on-danger. Hover de linhas usa surface-hover. Campos usam surface, text, input-border; foco usa focus; erro usa danger. Desabilitado usa disabled e muted. Ícones herdam currentColor.
- Testar contraste dos pares reais, inclusive hover, placeholder, gráficos e foco; não presumir conformidade global. Testar alternância sem recarregar, persistência, mudança do SO, teclado, mobile e regressão visual nos dois temas.

## 10. Critérios de aceite
- [ ] Paleta confrontada com CSS e logo oficiais; aprovação das divergências.
- [ ] Light/Dark/System funcionam, persistem e não apresentam flash ou estilos fixos.
- [ ] Componentes reutilizados e tokens sem duplicação.
- [ ] Estados de interação, feedback, vazio e carregamento presentes.
- [ ] Contraste, teclado, mobile e leitores de tela verificados.
- [ ] Sem vazamento entre tenants; erros sem informações sensíveis.
- [ ] Lint, typecheck, testes e regressão visual executados.

Referência complementar: `Kealex_Manual_Visual_v2.pdf`. Este guia não autoriza mudanças de marca sem validação.
