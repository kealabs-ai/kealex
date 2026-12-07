# Kea Agents Team

Time interno de apoio ao desenvolvimento Kealex. Os arquivos desta pasta sao instrucoes declarativas e reutilizaveis; `team.yaml` nao inicia agentes nem executa trabalho automaticamente.

## Como conduzir uma demanda

1. Comece em `orchestrator/AGENT.md` e siga `orchestrator/workflow.md` do entendimento ao fechamento.
2. Consulte `knowledge/project-map.md`, o `AGENTS.md` do repositorio e as instrucoes locais da area afetada.
3. Escolha somente os papeis pertinentes com `orchestrator/delegation-rules.md`. Cada papel ativado deve analisar sua parte, produzir uma saida verificavel e revisar o resultado da etapa que lhe compete.
4. Sem runtime de subagentes, o Orchestrator percorre os checklists na mesma sessao e relata essa execucao como sequencial. Nunca alegue paralelismo ou parecer independente que nao ocorreu.
5. Implemente, revise e valide conforme escopo, autorizacao e instrucoes do usuario. Nao execute testes sem pedido explicito. Nao faca deploy nem operacao destrutiva por inferencia.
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
