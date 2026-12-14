# Quality gates

Gate de mudança: escopo e contrato identificados; autorização e isolamento tenant considerados; regressão relevante validada conforme autorização; migrations revisadas se aplicável; sem segredo/PII em logs; evidências e limitações relatadas. Bloqueie aprovação para cross-tenant, integridade ou vulnerabilidade crítica sem resolução. Não afirmar build/teste/deploy que não ocorreu.

Gate do Kea Virtual Office (`virtual-office/`): `npm test` e `npm run lint` executados após a mudança, com evidência (comando e contagem de aprovados/falhas); `npm run build` quando o pacote ou a lista de arquivos mudar. Falha em teste bloqueia aprovação até ser corrigida. Animações devem refletir apenas status de eventos aceitos, nunca inferência por fase.
