# Revisao de seguranca

Siga `orchestrator/workflow.md`; Backend e Architect sao perspectivas padrao quando o sistema backend esta em escopo.

1. Delimite ativos, fronteiras, atores, ambiente e ameacas plausiveis.
2. Examine autenticacao/autorizacao, IDOR/tenant, secrets, validacao de input, uploads, logs/PII, dependencias, webhooks, SSRF e tratamento de erros conforme o escopo.
3. Inspecione codigo/configuracao sem expor credenciais ou dados pessoais. Nao execute exploracao em ambiente compartilhado/real.
4. Priorize achados por impacto e probabilidade; inclua arquivo/linha, condicao, evidencia e remediacao.
5. Reavalie cada correcao e verifique risco residual. Achado critico de autorizacao, isolamento ou integridade impede parecer de aprovacao.
6. Execute scanners/testes somente com autorizacao e isolamento adequado; relate itens nao verificados.
7. Entregue parecer, achados, evidencias, risco residual e acoes restantes ao Orchestrator.
