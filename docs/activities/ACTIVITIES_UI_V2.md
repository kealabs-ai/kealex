# Activities UI V2

## Objetivo e escopo

Evoluir exclusivamente a tela de Atividades, preservando o endpoint existente (`/k1/lex/activities`), o cache React Query, as regras de autorização no backend e o quadro Kanban já disponível.

## Arquitetura e arquivos

- `src/pages/ActivitiesPage.tsx`: indicadores derivados das atividades carregadas, busca, filtros por status e prioridade, alternância entre quadro/lista/calendário, e painel lateral do assistente.
- `src/api/ai.ts`: chamada ao endpoint de IA existente (`/k1/lex/configuracoes/ia/chat`), reutilizada sem expor chaves no frontend.
- `components.json`: aliases de componentes e registro oficial do Magic UI; configuração shadcn já preparada no projeto.
- `package.json`: declara `@assistant-ui/react`, `chart.js`, `react-chartjs-2` e o CLI `shadcn`.

O modelo atual de atividade contém título, descrição, status, prioridade e datas. A lista apresenta esses campos; processo, cliente e responsável não são mostrados porque não fazem parte do contrato atual do módulo.

## Funcionalidades implementadas

- Seis indicadores calculados sobre toda a resposta da API de atividades: total, pendentes, em andamento, concluídas, atrasadas e vencimento nos próximos sete dias. Não são derivados de uma página local.
- Indicadores filtráveis, busca textual, filtros combinados de prioridade/status e limpeza de filtros.
- Visualizações Kanban (mantida) e lista com alteração de status/edição/exclusão.
- Assistente lateral conectado ao serviço de chat existente. Exibe sugestões de prompt, estado de processamento e erro de comunicação; não simula respostas.
- Criação, edição, exclusão e movimentação continuam usando os hooks e mutations existentes.
- Cores e estilos limitados à tela; usa classes Tailwind e mantém o tema `.dark` existente.

## Integrações e dependências

O backend já expõe um chat sem streaming e a tela reaproveita `sendMessage`. O assistente não executa ações nem altera atividades automaticamente.

O ambiente rejeitou acesso ao `registry.npmjs.org` (`EACCES`) durante a tentativa de instalação. Portanto, `@assistant-ui/react`, Chart.js, `react-chartjs-2` e o CLI shadcn ainda não foram instalados, e o lockfile não foi atualizado. O painel de chat usa o endpoint existente, mas ainda não usa os primitives do assistant-ui. Os gráficos Chart.js e componentes copiados do registry shadcn/Magic UI permanecem pendentes da instalação. O projeto já usa Framer Motion, mas não foram adicionadas animações adicionais no módulo.

## Limitações e riscos

- O gráfico de distribuição, produtividade e prioridade não foi incluído, pois Chart.js não está disponível localmente para compilar/importar.
- O assistant-ui e Magic UI não têm componentes locais instalados. `components.json` permite acessar o registry Magic UI assim que o CLI estiver disponível.
- A conversa envia o prompt ao serviço de IA existente, mas não anexa automaticamente os dados das atividades; assim evita transmitir títulos ou outros dados jurídicos sem necessidade. As sugestões de atividade dependem do contexto que o serviço já possua.
- A visualização de calendário foi removida da tela; prazos continuam destacados nos indicadores e na lista.
- Não há paginação fornecida por este endpoint. Os indicadores usam a lista completa recebida do endpoint, sem agregar uma página parcial.

## Validação

- `npm run build`: concluído com sucesso. O Vite reportou o aviso já aplicável de bundle principal acima de 500 kB.
- O build não valida o runtime dos pacotes ainda não instalados. Testes de interação e regressão visual ainda não foram executados.

## Próximas etapas

Após liberar o registry npm, instalar as dependências declaradas, atualizar `package-lock.json`, adicionar os componentes shadcn/Magic UI necessários e migrar o painel ao runtime customizado do assistant-ui compatível com o chat não streaming. Em seguida, implementar os gráficos Chart.js com módulos registrados sob demanda e validar os fluxos nos temas claro/escuro e em viewport móvel.
