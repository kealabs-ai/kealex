# Nova funcionalidade

1. Business refina a escrita, história, fonte das regras e critérios verificáveis.
2. Orchestrator mapeia rota/serviço, consumidores, contratos, estados atuais, dependências e áreas afetadas.
3. Ative Frontend para interface e Backend para APIs/serviços/dados, conforme o impacto. Ative Architect para novo microserviço ou mudança estrutural relevante.
4. Implemente em ordem de dependência. Após cada incremento Frontend ou Backend, QA valida os critérios daquele diff antes do próximo handoff.
5. Corrija achados com o especialista responsável e repita verificações pertinentes. Faça QA integrado no encerramento.
6. Feche com evidências, limitações, riscos e status; não confunda proposta com regra aprovada nem declare validação não executada.
