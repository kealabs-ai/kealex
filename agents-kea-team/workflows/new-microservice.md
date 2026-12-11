# Novo microserviço

Fluxo arquitetural obrigatório antes de scaffold ou implementação. Business refina primeiro a história; Architect então consulta os padrões atuais do backend e enriquece o handoff para Backend. Siga `../orchestrator/workflow.md` e instruções do repositório/serviço.

1. **Business:** refine problema, ator, resultado, regras, critérios, exceções, permissões, privacidade e perguntas abertas.
2. **Orchestrator:** confirme que a necessidade é real e encaminhe a história a Architect.
3. **Architect:** leia `../../hubKealex/AGENTS.md`, o catálogo de serviços, status de implementação e instruções/exemplos atuais do serviço. Compare extração com evolução do serviço existente e confirme ownership, consumidores, contratos, autenticação/autorização, tenancy, dados, SLO/operação e observabilidade.
4. **Architect:** enriqueça a história com fronteira, API/eventos, dono dos dados, migrations, dependências, health/observabilidade, segurança, rollout e rollback. Marque decisões não aprovadas como questões; registre ADR para decisão estrutural durável.
5. **Orchestrator → Backend:** só encaminhe para scaffold após as decisões de produto/arquitetura bloqueantes serem resolvidas e a história técnica estar pronta.
6. **Backend:** implemente conforme padrão confirmado, com ownership explícito de DB/migrations, compatibilidade, authn/authz, tenant, logs e erros sanitizados.
7. **QA:** revise e valide o incremento backend antes de qualquer próximo handoff. Se Frontend também estiver no escopo, passe ao Frontend somente após essa validação; faça QA novamente após a implementação frontend.
8. Faça validação integrada e entregue ADR, arquivos, comandos/resultados permitidos, custos operacionais, riscos e pendências ao Orchestrator.

Nunca acesse banco real, use provedor pago ou faça deploy por este roteiro.
