# Kea Virtual Office extension

- Keep this extension local-only and outside commercial Kealex runtime features.
- Use only documented VS Code APIs and documented Codex CLI output; do not read Codex auth/config secrets or use private extension APIs.
- Keep prompts, model responses, customer/legal data, tokens, credentials, and file content out of JSONL, UI logs, and history. Store only sanitized operational summaries.
- Preserve Workspace Trust, Codex sandbox/approval configuration, and explicit user initiation. Never launch shell commands from untrusted webview messages.
- SIMULATED events must stay separate from local-declared and runtime-observed events.
- Render stage status only from accepted events; keep decorative animation separate from activity state. Preserve the shared agent/event state between sidebar and editor webviews.
- Add tests using Node's test runner and temporary directories; don't use a real workspace event log in tests.
- Update docs when integration capability or security assumptions change.
