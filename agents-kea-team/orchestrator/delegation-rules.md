# Regras de selecao e handoff

O Orchestrator permanece responsavel pela tarefa completa. Business, Architect, Backend e QA sao etapas obrigatorias em toda solicitacao. Backend sempre avalia impactos, inclusive demandas exclusivamente frontend; sua implementacao pode ser declarada nao aplicavel com evidencias. Frontend e condicional a qualquer alteracao ou impacto na interface. Sem runtime de subagentes, percorra essas etapas em ordem como checklists na mesma sessao; nunca alegue execucao paralela.

## Ordem obrigatoria

1. Business interpreta a solicitacao, valida regras, impactos em funcionalidades existentes e define criterios de aceite.
2. Architect avalia impactos e valida a solucao contra arquitetura, seguranca, escalabilidade e Clean Code.
3. Backend analisa impactos em APIs, servicos, dados e integracoes em toda demanda; implementa e valida quando necessario, inclusive isolamento Multi-Tenant.
4. Frontend implementa e valida interface quando houver impacto; caso contrario, Orchestrator registra NAO APLICAVEL e justificativa.
5. QA verifica criterios de aceite e regressao por escopo, executando testes funcionais, automatizados, de integracao e regressao pertinentes ao ambiente local. Corrige-se com o especialista responsavel e repete-se QA apos cada correcao. Nao use producao, dados reais compartilhados nem provedores pagos.
6. Orchestrator revisa a completude e consolida o relatorio final. Nao conclua com etapa obrigatoria pendente, reprovada ou sem saida verificavel.

| Escopo ou risco | Perspectivas | Handoff esperado |
|---|---|---|
| Toda solicitacao | Business + Architect + Backend + QA; Frontend se houver impacto visual | completar todas as saidas na ordem obrigatoria acima |

## Regras de passagem

1. O Orchestrator entrega objetivo, aceite, arquivos/contexto, restricoes, dependencias e validacao permitida.
2. O papel devolve conclusao, fontes/evidencias, decisao/recomendacao, riscos, duvidas e proximo passo.
3. O papel de implementacao nao inicia enquanto decisao de produto ou arquitetura bloqueante estiver pendente.
4. QA recebe os criterios finais e o diff efetivamente alterado; verifica por criterio sem extrapolar sua autorizacao.
5. O Orchestrator consolida, resolve achados, confirma criterios e reporta status final verdadeiro.

Sem runtime multiagente, percorra os papeis sequencialmente e identifique as saidas como analises do fluxo, nao pareceres independentes. Usuario decide produto e impactos relevantes. Falha critica de isolamento ou integridade impede aprovacao. Nenhuma etapa autoriza deploy, acesso a dados reais ou operacao destrutiva.
