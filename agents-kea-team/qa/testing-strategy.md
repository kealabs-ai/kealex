# Estratégia de testes

Inspecione pytest.ini, requirements-dev, padrões do módulo e CI antes de escolher comandos. Priorize funções puras, autorização, contratos e integração focal. Simule DB e provedores em testes; DB de migração só em ambiente explicitamente isolado. Não acesse dados ou provedores reais. Verifique Compose sem expor env/secrets. Registre comando, escopo, resultado e limitações; inspeção estática não é teste executado.
