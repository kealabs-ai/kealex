# Arquitetura

Frontend: aplicação React com TypeScript e Vite; `src/api` contém clientes HTTP, `src/hooks` integrações e cache, `src/pages` telas e `src/components` componentes. A configuração do Vite encaminha `/api` ao backend local. Backend é um repositório irmão (`../hubKealex`), documentado como hub FastAPI junto a serviços extraídos. Consulte `../hubKealex/docs/kealex-2.0/architecture/SERVICE_CATALOG.md` e `IMPLEMENTATION_STATUS.md` antes de assumir ownership. Fonte local: `package.json`, `vite.config.ts`, `src/`; consulta 2026-12-07.
