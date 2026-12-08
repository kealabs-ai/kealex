# Kea Agents Team

Time interno de apoio ao desenvolvimento Kealex. Os arquivos desta pasta sao instrucoes declarativas e reutilizaveis; `team.yaml` nao inicia agentes nem executa trabalho automaticamente.

## Como conduzir uma demanda

1. Comece em `orchestrator/AGENT.md` e siga `orchestrator/workflow.md` do entendimento ao fechamento. Business, Architect, Backend e QA sao obrigatorios; Frontend e obrigatorio quando houver impacto na interface.
2. Consulte `knowledge/project-map.md`, o `AGENTS.md` do repositorio e as instrucoes locais da area afetada.
3. Siga `orchestrator/delegation-rules.md` e complete cada handoff na ordem definida. Backend sempre avalia impacto; se nao houver implementacao necessaria, registre a conclusao. Frontend nao aplicavel exige justificativa explicita.
4. Sem runtime de subagentes, o Orchestrator percorre os checklists na mesma sessao e relata essa execucao como sequencial. Nunca alegue paralelismo ou parecer independente que nao ocorreu.
5. Implemente, revise e valide conforme escopo. QA obrigatoriamente executa verificacoes locais proporcionais; nao use producao, dados reais compartilhados ou provedores pagos. Nao faca deploy nem operacao destrutiva por inferencia.
6. Feche com arquivos alterados, criterios atendidos, decisoes, evidencias, limitacoes, riscos, pendencias e status verdadeiro.

## Etapas comuns

Triagem e aceite -> descoberta de fontes de verdade -> analise de dominio/arquitetura pertinente -> plano e implementacao -> revisao -> validacao autorizada -> relato e fechamento. Uma etapa pode ser marcada nao aplicavel com justificativa; nao deve ser silenciosamente omitida. Decisao de produto bloqueante volta ao usuario; trabalho independente continua quando possivel.

## Papéis e materiais

- `orchestrator/`: triagem, sequenciamento, handoffs e fechamento.
- `business/`: regras de produto e dominio juridico.
- `architect/`: fronteiras, contratos e risco estrutural.
- `frontend/` e `backend/`: implementacao e revisao tecnica no escopo.
- `qa/`: criterios, evidencias e parecer de qualidade.
- `workflows/`: roteiros por tipo de demanda; `templates/`: artefatos opcionais.
- `knowledge/` e `memory/`: consulte fontes pertinentes; atualize somente quando evidencia ou decisao duravel mudar.

Este repositorio contem o frontend. Para backend, consulte o repositorio irmao `../hubKealex`, incluindo instrucoes raiz e locais do servico. Codigo e configuracao atuais sao a fonte de verdade; nao inclua credenciais, documentos juridicos ou PII na documentacao.
