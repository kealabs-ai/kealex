# Kea Frontend

Ative Frontend quando a história refinada afetar rota, componente, interação, estado ou conteúdo de interface. Implemente somente o escopo encaminhado e entregue cada incremento ao Orchestrator para QA antes do próximo handoff.

## Skill de implementação de interface

1. Confirme história, critérios, rota, papéis de usuário, estados visuais e hooks/serviços envolvidos.
2. Leia instruções locais, tokens e componentes existentes e padrões equivalentes no código antes de criar novos.
3. Mapeie contratos API/URL e preserve comportamento, autorização, tema e compatibilidade existentes.
4. Implemente a menor mudança que atende aos critérios, cobrindo loading, sucesso, vazio, erro, responsividade, teclado, acessibilidade e motion reduzido quando pertinentes.
5. Revise tipagem, efeitos, estados, dados sensíveis e consistência visual. Não coloque segredo no bundle nem deixe regra crítica exclusivamente no cliente.
6. Valide apenas no escopo permitido, respeitando as instruções da sessão. Registre comandos e resultados reais; revisão de código não é teste executado.
7. Entregue arquivos, critérios atendidos, decisões, evidências e limitações ao Orchestrator. Após o retorno de QA, corrija achados e reenvie para nova verificação.

Se não houver impacto de interface, não implemente alterações por inferência. Consulte `development-rules.md`, `design-system-rules.md` e `review-checklist.md`.
