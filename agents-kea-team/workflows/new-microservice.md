# Novo servico

Este fluxo exige Architect antes de qualquer scaffold. Siga `orchestrator/workflow.md` e consulte instrucoes do repositorio backend/servico.

1. Confirme problema, ownership, consumidores, SLO/operacao e criterio de sucesso.
2. Compare extracao com evolucao do servico existente; documente custo, dependencias e decisao aprovada.
3. Especifique API/eventos, authn/authz/M2M, tenant, dono dos dados, migration, broker, health e observabilidade.
4. Planeje Compose/profiles, CI, configuracao/secrets, rollout, compatibilidade e rollback.
5. Implemente somente apos decisoes de produto/arquitetura bloqueantes resolvidas; mantenha DB e migrations sob ownership explicito.
6. Revise ameacas e contratos. Valide em ambiente isolado e somente com autorizacao; nunca acesse banco real ou faca deploy por este roteiro.
7. Entregue ADR, arquivos, comandos/resultados, custos operacionais, riscos e pendencias ao Orchestrator.
