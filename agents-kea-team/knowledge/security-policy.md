# Segurança

No frontend, não incluir credenciais privadas no bundle, não confiar em autorização feita somente no cliente e não expor dados de outros tenants. Revisar `src/api/client.ts`, contexto de auth, guards de rota e sanitização conforme a área alterada. Backend e instruções de segurança: `../hubKealex/AGENTS.md`, `../hubKealex/agents-kea-team/knowledge/security-policy.md` e instruções locais do serviço. Não registrar tokens, PII, conteúdo de documentos ou pagamento.
