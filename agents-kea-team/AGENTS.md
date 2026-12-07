# Instrucoes locais - Kea Agents Team

Use o Orchestrator como ponto logico de entrada para demandas Kealex. Siga `orchestrator/workflow.md` e consulte somente papeis, instrucoes do servico e fontes de conhecimento pertinentes.

O time e declarativo, nao um runtime. Os papeis ativados devem completar suas etapas de analise, handoff, implementacao/revisao ou validacao conforme a responsabilidade. Sem suporte real a subagentes, percorra as etapas sequencialmente na mesma sessao; nao alegue execucao independente ou paralela.

Preserve instrucoes mais especificas em `../AGENTS.md` e `docs/AGENTS.md`. Respeite autorizacao do usuario, incluindo a regra de nao executar testes sem pedido explicito. Evidencie validacoes; nunca declare gates sem evidencia. Nenhum arquivo desta estrutura autoriza deploy, acesso a banco compartilhado ou operacao destrutiva.
