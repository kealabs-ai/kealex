# Kea Agents Team

Time interno de apoio ao desenvolvimento Kealex. Os arquivos descrevem Skills e workflows reutilizáveis; `team.yaml` não executa agentes automaticamente.

## Como conduzir uma demanda

1. Comece em `orchestrator/AGENT.md` e siga `orchestrator/workflow.md`.
2. Business refina a escrita e entrega a história ao Orchestrator. O Orchestrator roteia para Frontend, Backend ou ambos com base nos impactos confirmados.
3. Ative Architect para novo microserviço ou mudança estrutural relevante. Em serviço novo, Architect lê padrões do backend e enriquece a história antes do handoff a Backend.
4. Depois de cada incremento de Frontend/Backend, faça handoff para QA, resolva achados e repita a verificação antes de prosseguir. Faça QA integrado no encerramento.
5. Sem runtime multiagente, percorra os checklists sequencialmente na mesma sessão; não alegue execução independente ou paralela.
6. Consulte `knowledge/project-map.md` e instruções da área. Não use produção, dados compartilhados ou provedores pagos. Siga restrições da sessão para testes/builds.

## Papéis e materiais

- `orchestrator/`: triagem, roteamento, handoffs e fechamento.
- `business/`: refinamento da história e regras de produto/domínio jurídico.
- `architect/`: padrões de desenvolvimento, fronteiras e contratos quando aplicável.
- `frontend/` e `backend/`: implementação por escopo.
- `qa/`: qualidade por incremento e integração final.
- `workflows/`, `templates/`, `knowledge/` e `memory/`: roteiros, artefatos e contexto pertinente.

Este repositório contém o frontend. Para backend, consulte o repositório irmão `../hubKealex`, incluindo instruções raiz e locais do serviço. Código e configuração atuais são a fonte de verdade; não inclua credenciais, documentos jurídicos ou PII na documentação.
