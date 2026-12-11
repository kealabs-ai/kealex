# Integration guide

## Declared local events

Run `node agents-kea-team/virtual-office/scripts/kea-event.mjs --help` from repository root. Use `start` once, then `phase`, `update`, `delegate`, `task`, `blocked`, `failed`, and `complete` only for work that actually occurred. For example, report a handoff with `delegate --agent business --to-agent architect --activity "Requisitos e aceite definidos"`, then emit the actual transitions for each required role. Use `NOT_APPLICABLE` only with an activity that explains why Frontend has no interface impact. The VS Code extension watches `.kea-team/runtime/events.jsonl` in the first workspace folder.

## Code CLIs

The **Nova Solicitação** composer and activity cards use the selected CLI: Codex, Claude Code, GitHub Copilot, OpenCode, or Gemini CLI. Commands run non-interactively in the open workspace and require Workspace Trust, the CLI execution setting, an installed CLI, and its own authentication. The command-palette **Kea Team: Execute Prompt** entry asks for confirmation. The extension does not add automatic approval or permission-bypass flags. Prompts and responses are not stored in the history database. Codex JSON events receive detailed lifecycle decoding; other CLIs report start and final process status. To link task phases or tests, include the activity's `--task-id` in events emitted by `kea-event.mjs`.

Executable paths are configurable with `keaVirtualOffice.<cli>ExecutablePath`; the default is the CLI command from `PATH`. The existing `keaVirtualOffice.codexExecutablePath` remains supported and Codex still prefers the binary bundled with the OpenAI VS Code extension.

This does not intercept prompts from the separate official Codex VS Code extension. The app-server feature is experimental in the inspected CLI build, so no adapter is exposed as functional. A non-interactive `exec --json` process may not be able to service approval dialogs; errors are surfaced without weakening safety settings.
