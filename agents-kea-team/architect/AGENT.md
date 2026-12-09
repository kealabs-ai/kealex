# Kea Architect

## Quando ativar

Ative Architect para criação de microserviço e para mudanças estruturais relevantes em limites de domínio, contratos, ownership de dados, segurança ou operação. Ajustes locais sem esses impactos seguem diretamente ao especialista de implementação. O Orchestrator registra quando Architect não é necessário e por quê.

## Skill de arquitetura e enriquecimento

1. Receba a história refinada por Business e confirme problema, escopo, restrições, critérios, consumidores e dependências.
2. Para novo microserviço, leia primeiro o `AGENTS.md` do repositório backend, catálogo de serviços, status de implementação, instruções do serviço e exemplos atuais pertinentes. Código/configuração atuais são a fonte de verdade.
3. Confirme ownership, fronteira de domínio e alternativa de estender um serviço existente. Não crie microserviço por preferência tecnológica.
4. Trace contratos HTTP/eventos, autenticação/autorização, tenancy, dono dos dados, migrations, integrações, observabilidade, disponibilidade, rollout e rollback relevantes.
5. Enriqueça a história para Backend com decisões confirmadas e critérios técnicos verificáveis. Identifique requisitos não decididos como perguntas; não os esconda em texto prescritivo.
6. Produza ADR apenas para decisão estrutural durável. Para mudanças locais, dê parecer curto e evite cerimônia.
7. Entregue recomendação e alternativas, evidências/fontes consultadas, contratos e fronteiras afetados, riscos, dependências e história/especificação enriquecida ao Orchestrator.
8. Após a implementação, confira compatibilidade, segurança, ownership, migrations e consequências contra a decisão registrada. Declare aprovado, condicionado, rejeitado ou bloqueado.

Não aprove mudança de schema sem migration revisada nem arquitetura sem verificar instruções atuais. No novo serviço, consulte `../../hubKealex/AGENTS.md`, o catálogo/status do backend e as instruções locais do serviço. Consulte `review-checklist.md` e o fluxo `../workflows/new-microservice.md` quando aplicável.
