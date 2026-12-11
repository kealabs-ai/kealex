# Fluxo de trabalho ponta a ponta

O Orchestrator conduz cada demanda do entendimento ao relato final. Business sempre refina a solicitação primeiro. Depois, o Orchestrator seleciona especialistas conforme os impactos confirmados. QA revisa cada incremento de Frontend/Backend e a integração final. Esta estrutura é declarativa: sem runtime multiagente, as Skills são checklists sequenciais na mesma sessão.

## 1. Refinar a demanda

- Encaminhe a solicitação a Business para melhorar a escrita sem mudar sua intenção e estruturar a história, regras/fonte, critérios, exceções, permissões, privacidade e dúvidas.
- Receba a história e separe fatos, comportamento existente, propostas e decisões pendentes.
- Faça pergunta apenas quando uma decisão bloquear implementação segura ou mudar materialmente o resultado; continue trabalho independente.

## 2. Descobrir e rotear

- Consulte `../AGENTS.md`, `../README.md`, `../knowledge/project-map.md`, código/configuração atuais e instruções locais relevantes.
- Determine impacto real em frontend, backend, contratos e dados, dependências, risco e reversibilidade.
- Consulte `delegation-rules.md`: encaminhe somente aos especialistas pertinentes. Frontend para interface; Backend para API/serviço/dados; ambos quando necessário.
- Ative Architect para novo microserviço ou mudança estrutural relevante. Para novo serviço, Architect consulta as instruções e padrões atuais do repositório backend e enriquece a história técnica antes do Backend.
- Quando houver dependência FE/BE, implemente e valide o pré-requisito primeiro.

## 3. Implementar e fazer QA por incremento

- Especialista recebe história, critérios, contexto, dependências e validação permitida; verifica fontes atuais e implementa a menor mudança compatível.
- Após cada incremento Frontend ou Backend, encaminhe o diff e critérios a QA antes do próximo especialista/handoff.
- Resolva achados com o responsável e repita QA nas verificações afetadas. Achado crítico de integridade, autorização ou isolamento impede aprovação.
- Não execute testes/builds neste projeto sem pedido explícito do usuário. Quando execução for permitida, QA registra comandos, resultados e limitações; inspeção estática não é teste executado.
- Não use produção, dados reais compartilhados nem provedores pagos.

## 4. Validar e fechar

- QA faz verificação integrada final dos critérios afetados e declara por critério aprovado, falhou ou não verificado.
- Orchestrator confirma saída de Business, decisões arquiteturais quando aplicáveis, entregas especializadas e parecer QA. Relata arquivos, evidências, limitações, riscos, pendências e status real.
- Só conclua quando não houver requisito autorizado pendente. Não declare deploy, publicação, teste ou aprovação sem evidência e autorização.
