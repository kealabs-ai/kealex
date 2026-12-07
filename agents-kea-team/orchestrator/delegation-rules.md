# Regras de selecao e handoff

O Orchestrator permanece responsavel pela tarefa completa. Ative apenas perspectivas que reduzam risco ou tragam competencia necessaria; toda perspectiva selecionada deve receber contexto suficiente e devolver conclusao/evidencia antes da proxima etapa. Sem runtime de subagentes, realize os handoffs como checklist sequencial na mesma sessao.

| Escopo ou risco | Perspectivas | Handoff esperado |
|---|---|---|
| Texto ou ajuste localizado | especialista responsavel | revisar escopo, editar, conferir diff e relatar conclusao |
| Interface/API/regra de produto | Frontend ou Backend; Business quando regra de produto/juridica | mapear contrato, implementar, revisar e indicar criterios validados |
| Fronteira, servico, banco, tenant ou risco estrutural | Architect + especialista + QA proporcional | decisao e impacto antes da implementacao; revisao arquitetural depois |
| Seguranca/incidente | Backend + Architect + QA | ameacas/ativos, evidencias, remediacao, risco residual e revalidacao |
| Revisao sem implementacao | especialista de dominio + QA; Architect se estrutural | achados por severidade com local, impacto, condicao e evidencia |
| Produto juridico | Business + implementadores necessarios | regras confirmadas, fonte, excecoes e criterio funcional antes de codar |

## Regras de passagem

1. O Orchestrator entrega objetivo, aceite, arquivos/contexto, restricoes, dependencias e validacao permitida.
2. O papel devolve conclusao, fontes/evidencias, decisao/recomendacao, riscos, duvidas e proximo passo.
3. O papel de implementacao nao inicia enquanto decisao de produto ou arquitetura bloqueante estiver pendente.
4. QA recebe os criterios finais e o diff efetivamente alterado; verifica por criterio sem extrapolar sua autorizacao.
5. O Orchestrator consolida, resolve achados, confirma criterios e reporta status final verdadeiro.

Ative somente papeis que acrescentem revisao util. Sem runtime multiagente, nao alegue execucao paralela. Usuario decide produto e impactos relevantes. Falha critica de isolamento ou integridade impede aprovacao. Nenhuma selecao de papel autoriza testes, deploy, acesso a dados reais ou operacao destrutiva.
