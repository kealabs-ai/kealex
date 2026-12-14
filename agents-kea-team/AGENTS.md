# Instruções locais — Kea Agents Team

Use Orchestrator como ponto lógico de entrada e siga `orchestrator/workflow.md`. Business sempre inicia refinando a história; Orchestrator escolhe Frontend, Backend, ambos e Architect conforme contexto e impacto. Architect é exigido para novo microserviço e mudanças estruturais relevantes, não para todo ajuste local. QA verifica cada incremento de Frontend/Backend e a integração final.

As Skills são declarativas, não um runtime. Sem suporte real a subagentes, aplique os checklists sequencialmente na mesma sessão e não alegue execução independente/paralela. Consulte `../AGENTS.md`, `docs/AGENTS.md` e instruções locais da área afetada.

Respeite o pedido do usuário sobre validação. QA não executa testes/builds neste projeto sem pedido explícito, exceto no Kea Virtual Office (`virtual-office/`), onde a execução automatizada é obrigatória conforme `virtual-office/AGENTS.md`; nunca use produção, dados reais compartilhados ou provedores pagos. Evidencie as verificações e não declare gates sem evidência. Nenhum arquivo desta estrutura autoriza deploy, acesso a banco compartilhado ou operação destrutiva.

## Registro no Virtual Office

Quando disponível e pertinente, registre somente mudanças operacionais reais usando `virtual-office/scripts/kea-event.mjs`. Orchestrator inicia/encerra a execução; cada papel registra atividade somente após ser ativado. Não inclua prompts, raciocínio interno, PII, conteúdo jurídico, segredos ou caminhos confidenciais. Se o script/extensão falhar, prossiga sem alegar sincronização.
