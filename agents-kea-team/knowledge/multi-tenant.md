# Multi-tenancy

O frontend representa um produto SaaS multitenant, mas filtros de UI não constituem controle de segurança. Não confiar em tenant IDs fornecidos pelo navegador nem assumir que esconder elementos protege dados. Validar autorização e isolamento no backend em `../hubKealex`, incluindo tenant extraído de identidade validada e checagem de recurso. Fontes backend: código das rotas/serviços e respectivos `docs/AGENTS.md`.
