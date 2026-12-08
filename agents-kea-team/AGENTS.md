# Instrucoes locais - Kea Agents Team

Use o Orchestrator como ponto logico de entrada para demandas Kealex. Siga `orchestrator/workflow.md` e consulte somente papeis, instrucoes do servico e fontes de conhecimento pertinentes.

O time e declarativo, nao um runtime. Business, Architect, Backend e QA sao obrigatorios em toda solicitacao, na ordem definida em `orchestrator/delegation-rules.md`; Frontend e obrigatorio quando houver impacto na interface. Sem suporte real a subagentes, percorra as etapas sequencialmente na mesma sessao; nao alegue execucao independente ou paralela.

Preserve instrucoes mais especificas em `../AGENTS.md` e `docs/AGENTS.md`. QA executa verificacoes locais proporcionais ao escopo conforme o workflow obrigatorio; nunca use producao ou dados reais compartilhados. Evidencie validacoes; nunca declare gates sem evidencia. Nenhum arquivo desta estrutura autoriza deploy, acesso a banco compartilhado ou operacao destrutiva.

## Registro no Virtual Office

Quando a extensao estiver instalada e eventos forem pertinentes, registre somente mudancas operacionais reais usando `virtual-office/scripts/kea-event.mjs`. O Orchestrator inicia/encerra a execucao; cada papel registra atividade somente se efetivamente ativado. Nao simule paralelismo nem QA. Nao envie prompt, raciocinio interno, PII, conteudo juridico, segredos ou caminhos sensiveis. Se script/extensao nao estiver disponivel, siga o workflow sem alegar sincronizacao.
