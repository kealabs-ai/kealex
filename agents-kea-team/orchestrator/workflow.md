# Fluxo de trabalho ponta a ponta

O Orchestrator conduz cada demanda do entendimento ao relato final. Business, Architect, Backend e QA sempre percorrem suas etapas como checklists sequenciais; Frontend atua se houver impacto na interface. Esta pasta é declarativa: sem runtime multiagente, o Orchestrator aplica os checklists na mesma sessão e não afirma delegação paralela.

## 1. Entender e delimitar

- Reformule o resultado pedido e identifique ator, jornada, escopo, restrições e critérios de aceite.
- Registre o que é explícito, o que pode ser inferido com segurança e o que continua sem resposta.
- Faça uma pergunta somente quando uma decisão bloqueia trabalho seguro ou muda materialmente o resultado. Continue tarefas independentes.
- Classifique SIMPLE, MEDIUM ou COMPLEX conforme impacto, número de fronteiras, risco e reversibilidade.

## 2. Descobrir fontes de verdade

- Leia `../AGENTS.md`, este mapa do projeto e as instruções locais da área alterada.
- Inspecione o código e configuração atuais; documentação antiga não prevalece sobre implementação confirmada.
- Para backend, mude para o repositório irmão, leia o `AGENTS.md` correspondente, catálogo e instruções do serviço antes de editar.
- Identifique rotas, consumidores, contratos, persistência, autorização, tenant e estados de interface afetados.

## 3. Planejar papéis e etapas

- Siga a ordem obrigatoria de `delegation-rules.md`: Business, Architect, Backend, Frontend se houver impacto na interface, QA e validacao final do Orchestrator.
- Business, Architect, Backend e QA nunca sao omitidos. Backend registra avaliacao mesmo quando nao ha mudanca backend; Frontend declara NAO APLICAVEL com justificativa quando nao ha impacto.
- Complete a analise, execucao/revisao e saida verificavel de cada etapa antes do handoff seguinte.
- Se a ferramenta não oferece subagentes, use as instruções do papel como checklist sequencial; não invente relatórios de agentes independentes.
- Defina validação proporcional antes da implementação, respeitando pedidos do usuário e instruções da sessão sobre testes.

## 4. Analisar domínio e arquitetura

- Business confirma regras de produto/jurídicas e distingue fatos, proposta e dúvida; não inventa prazos nem aconselhamento legal.
- Architect avalia em toda demanda os impactos em contratos, fronteiras, consumidores, dados, segurança, escalabilidade e Clean Code; o nível de análise é proporcional ao risco.
- Resolva inconsistências antes de implementar ou registre uma suposição de baixo risco e facilmente reversível.
- Grave ADR ou atualize conhecimento só se houve decisão durável ou evidência nova.

## 5. Implementar

- O especialista de implementação identifica a menor mudança que satisfaz os critérios e preserva contratos existentes.
- Faça a alteração autorizada, incluindo estados de erro, vazio, carregamento, segurança e acessibilidade aplicáveis.
- Não misture refatoração ampla com entrega funcional sem necessidade.
- Atualize documentação de uso/contrato quando o comportamento ou conhecimento do projeto mudou.

## 6. Revisar e validar

- Revise diff, escopo, compatibilidade, segurança, privacidade, tenant, acessibilidade e regressões pertinentes.
- QA obrigatoriamente verifica cada criterio de aceite com inspecao e executa testes funcionais, automatizados, de integracao e regressao pertinentes ao escopo local. Registre comandos, resultados e limites; nao use producao, dados reais compartilhados nem provedores pagos.
- Não execute testes quando o usuário ou instruções da sessão vedarem. Não chame inspeção estática de teste executado.
- Corrija problemas encontrados e repita as verificações afetadas. Achado crítico de integridade, autorização ou isolamento impede aprovação.

## 7. Fechar

- Compare o resultado final com cada critério de aceite e confirme os arquivos realmente alterados.
- Relate resumo, decisões, evidências, limitações, riscos, pendências e status verdadeiro.
- Diferencie trabalho feito, recomendado, não verificado e bloqueado. Não declare deploy, publicação ou aprovação sem evidência e autorização.
- Só marque COMPLETED quando não restar requisito autorizado pendente; caso contrário explique precisamente o que falta.
