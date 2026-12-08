# Instruções do projeto Kealex Frontend

## Fluxo Kea Agents Team

Use `agents-kea-team/orchestrator/AGENT.md` como ponto lógico de entrada para demandas deste projeto e `agents-kea-team/README.md` como guia. A pasta contém papéis e workflows declarativos; não é um runtime. Acione apenas as perspectivas necessárias e não alegue execução paralela sem suporte efetivo.

## Kea Virtual Office

- Para demandas de desenvolvimento relevantes, quando `agents-kea-team/virtual-office/scripts/kea-event.mjs` estiver disponivel, registre eventos operacionais resumidos com o script local.
- Inicie com `node agents-kea-team/virtual-office/scripts/kea-event.mjs start --agent orchestrator --activity "Iniciando triagem"`; use `phase`, `update`, `task`, `blocked`, `failed` e `complete` somente quando a transicao realmente ocorrer.
- Especialistas usam seus identificadores apenas quando foram efetivamente ativados. Sem identificabilidade confiavel, nao atribua atividades por inferencia.
- Registre somente atividade operacional e resultado resumido. Nunca inclua prompts completos, raciocinio interno, PII, documentos juridicos, credenciais, tokens, conteudo sensivel ou caminhos confidenciais.
- Se a ferramenta nao estiver disponivel ou falhar, prossiga sem alegar que o escritorio recebeu eventos.

## Contexto e limites

- Este repositório contém o frontend React/TypeScript. Para mudanças de backend, consulte o repositório irmão `../hubKealex`, incluindo seu `AGENTS.md`, catálogo de serviços e instruções locais.
- Siga os padrões e instruções locais existentes. Preserve contratos, componentes e tokens reais do projeto; confirme a documentação visual antes de tratá-la como oficial.
- Consulte `agents-kea-team/knowledge/project-map.md` para localizar fontes pertinentes. Código e configuração atuais são a fonte de verdade sobre a implementação.
- Não inclua credenciais, tokens, documentos jurídicos ou dados pessoais na documentação.
