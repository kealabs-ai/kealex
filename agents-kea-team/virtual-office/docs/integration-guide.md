# Integration guide

## Declared local events

Run `node agents-kea-team/virtual-office/scripts/kea-event.mjs --help` from repository root. Use `start` once, then `phase`, `update`, `delegate`, `task`, `blocked`, `failed`, and `complete` only for work that actually occurred. For example, report a handoff with `delegate --agent business --to-agent architect --activity "Requisitos e aceite definidos"`, then emit the actual transitions for each required role. Use `NOT_APPLICABLE` only with an activity that explains why Frontend has no interface impact. The VS Code extension watches `.kea-team/runtime/events.jsonl` in the first workspace folder.

## Codex CLI

Submitting the **Nova Solicitação** composer sends its text directly to the installed `codex exec --json` CLI without a second prompt. It requires Workspace Trust and the CLI setting. The command-palette **Kea Team: Execute Prompt** entry still asks for confirmation. The prompt is passed on stdin; sandbox and approval policy are not overridden. Process output is reduced to an allowlist of event classes; response bodies are not stored. Specialist roles are not inferred from generic CLI items.

This does not intercept prompts from the separate official Codex VS Code extension. The app-server feature is experimental in the inspected CLI build, so no adapter is exposed as functional. A non-interactive `exec --json` process may not be able to service approval dialogs; errors are surfaced without weakening safety settings.
