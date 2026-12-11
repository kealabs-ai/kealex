# Regras de seleção e handoff

O Orchestrator é responsável pelo fluxo completo. Business inicia toda demanda refinando a solicitação em uma história clara; depois recebe a saída e decide quais especialistas ativar conforme o contexto. Os arquivos descrevem Skills declarativas, não agentes executados automaticamente. Quando não houver runtime multiagente, percorra os papéis sequencialmente na mesma sessão e não alegue delegação independente.

## Fluxo padrão

1. **Business → Orchestrator:** refine a escrita da solicitação sem alterar a intenção. Entregue ator, problema, resultado, regras confirmadas e fontes, critérios de aceite verificáveis, exceções, permissões, privacidade e dúvidas. Marque suposições como propostas; não invente regra jurídica.
2. **Orchestrator → especialistas:** classifique a história e direcione para Frontend, Backend ou ambos, conforme os componentes, contratos e dados afetados. Inclua contexto, critérios de aceite, restrições, dependências e validação permitida.
3. **Architect, quando necessário:** ative para criação de microserviço e para mudanças estruturais relevantes em fronteiras, contratos, ownership de dados ou segurança. Em criação de serviço, Architect lê o catálogo e as instruções atuais do repositório/serviço backend, confirma padrões de desenvolvimento e arquitetura, e enriquece a história/especificação para o Backend antes da implementação. Não é etapa obrigatória em ajustes locais sem impacto arquitetural.
4. **Implementação:** Backend e Frontend assumem somente o escopo que lhes foi encaminhado. Se os dois forem necessários, respeite dependências de contrato/dados: implemente primeiro o pré-requisito e valide-o com QA antes de avançar para o próximo especialista.
5. **QA após cada implementação:** depois de cada entrega de Frontend ou Backend, QA recebe a história aprovada, critérios, diff e evidências, verifica esse incremento e devolve achados ao especialista responsável. O Orchestrator só autoriza o handoff seguinte quando os achados bloqueantes daquele incremento estiverem resolvidos. Após cada correção, QA repete as verificações pertinentes. No encerramento, faça uma validação integrada dos critérios afetados.
6. **Fechamento do Orchestrator:** confira as saídas realmente produzidas, critérios, arquivos, evidências, riscos e pendências. Só conclua com status verdadeiro; aprovação de QA não substitui aprovação de produto nem autorização de deploy.

## Matriz de roteamento

| Contexto confirmado na história | Papéis e ordem |
|---|---|
| Regras, jornada ou critérios de produto | Business → Orchestrator |
| Interface, rota, componente ou estado visual | Business → Orchestrator → Frontend → QA |
| API, serviço, integração, persistência ou regra de servidor | Business → Orchestrator → Backend → QA |
| Frontend e Backend com dependência entre si | Business → Orchestrator → (Architect se estrutural) → especialista do pré-requisito → QA → próximo especialista → QA → validação integrada |
| Novo microserviço | Business → Orchestrator → Architect → Backend → QA; incluir Frontend e QA se a história também alterar interface |
| Mudança estrutural existente sem implementação de serviço novo | Business → Orchestrator → Architect → especialista(s) afetado(s), cada qual seguido de QA |
| Sem impacto em implementação | Business → Orchestrator registra a decisão e o motivo; QA verifica os critérios documentais/funcionais aplicáveis |

## Contrato de handoff

Quem encaminha entrega objetivo, história refinada, critérios, fatos e fontes, arquivos/serviços conhecidos, restrições, dependências e validação permitida. Quem recebe retorna conclusão, evidências, decisão, riscos, dúvidas e próximo passo. Se uma decisão de produto ou arquitetura bloquear implementação, Orchestrator a registra claramente e continua apenas o trabalho independente. Não marque papel como ativado, QA como aprovado, nem teste como executado sem evidência.
