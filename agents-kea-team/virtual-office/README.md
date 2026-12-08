# Kea Virtual Office

VS Code extension MVP for observing Kea Agents Team activity locally. It lives inside `agents-kea-team`; it is an internal development tool and does not modify Kealex product screens or services.

## Requirements checked in this workspace

- Node.js: 25.2.0
- npm: 11.6.2
- Visual Studio Code: 1.149.0 (`code --version` reports an access-denied Crashpad diagnostic in this environment, followed by the version)
- Codex CLI: 0.171.0-alpha.13; `codex exec --json` is available. `codex app-server` is explicitly experimental in this build. The VS Code CLI is present; VSCE was not found on PATH.

The extension has no runtime dependency for its SVG office or local event reader. The `package` script needs `@vscode/vsce` installed from npm.

## Install and develop

Open the Kealex repository root in VS Code. In PowerShell:

```powershell
cd agents-kea-team/virtual-office
npm install
npm run build
npm test
npm run lint
```

Press F5 and choose **Run Kea Virtual Office**. The `Kea Team` Activity Bar container opens the office. **Kea Team: Open Virtual Office** opens it in an editor tab beside the current file.

Package a VSIX after installing dependencies:

```powershell
npm run package
code --install-extension kea-virtual-office-0.3.0.vsix --force
```

## Local event mode

From the repository root, the CLI writes sanitized JSONL under `.kea-team/runtime/`, which is ignored by Git:

```powershell
node agents-kea-team/virtual-office/scripts/kea-event.mjs start --agent orchestrator --activity "Iniciando triagem"
node agents-kea-team/virtual-office/scripts/kea-event.mjs phase --phase DEVELOPMENT --activity "Implementacao iniciada"
node agents-kea-team/virtual-office/scripts/kea-event.mjs update --agent frontend --status WORKING --activity "Implementando componentes"
node agents-kea-team/virtual-office/scripts/kea-event.mjs task --agent frontend --task-id UI-1 --activity "Criar painel responsivo"
node agents-kea-team/virtual-office/scripts/kea-event.mjs complete --agent orchestrator --activity "Revisao e entrega concluidas"
```

Allowed declared agent IDs are `orchestrator`, `architect`, `frontend`, `backend`, `qa`, and `business`. The CLI supports execution lifecycle (`start`, `complete`, `failed`, `cancel`), agent status (`update`, `blocked`), workflow phase (`phase`), task lifecycle (`task-create`, `task-assign`, `task`, `task-complete`), test (`test-start`, `test-pass`, `test-fail`), build (`build-start`, `build-complete`), security (`security-issue`), and approval (`approval-required`, `approval-resolved`) events. Task operations require `--task-id`. The extension watches the file, validates schema/version/state, redacts common email/CPF/token patterns, deduplicates IDs, and rejects stale sequence numbers. The helper rotates the file at 2 MiB; the watcher ignores files beyond the configured `keaVirtualOffice.maxEventBytes` limit. It never accepts arbitrary HTML, commands, or file paths from an event.

`AGENT_DECLARED` means the event came from this local helper or an agent instruction. It is not independent runtime telemetry. Keep activities short and operational; do not pass prompts, chain-of-thought, client names, legal content, secrets, or sensitive paths.

## Codex CLI integration

The office screen includes a prompt composer for the currently open VS Code workspace. Clicking **Enviar para execução** sends the text directly to the installed CLI with `codex exec --json -C <workspace> -` using argv (no shell), without opening another prompt or confirmation dialog. The model response appears in the office while the extension is open, but is never written to SQLite. Workspace Trust and the `enableCodexCli` setting are still required. The **Kea Team: Execute Prompt** command remains available in the command palette and asks for its prompt and confirmation. The office history does not store the prompt or full model output. Only a small allowlist of lifecycle, file-change, terminal, and test events is mapped to the display. A Codex CLI operation is not proof that a Kea specialist subagent ran; without reliable identity data the UI does not assign it to that specialist.

On Windows, the extension resolves the CLI bundled with the installed OpenAI VS Code extension before falling back to `PATH`; this avoids stale `PATH` values inherited when VS Code was launched. Set `keaVirtualOffice.codexExecutablePath` to an absolute executable path if the CLI is installed elsewhere.

The extension does not observe prompts submitted through the separate Codex VS Code extension. The app-server adapter is not enabled: this installed CLI marks it experimental, and the extension does not assume an undocumented protocol. Approval requests needing an interactive terminal may not be serviceable by the non-interactive `exec --json` process; the extension does not weaken configured approval/sandbox settings to make them work. In that case the CLI can fail and the failure is shown.

## Virtual office and states

The webview uses the KeaLex logo, local vector robot artwork, CSS workstation/room geometry, low-motion animations, responsive layout, and VS Code theme variables. The expand control opens the office in an editor tab; restore returns focus to the sidebar. Both webviews share event-backed agent state while resized. There are six role-specific stations, a meeting room, event/test/history panels, task summaries, and selected-agent details. Status labels and the current responsible agent are derived from accepted events; character animation is decorative. Demo mode remains available through the command palette, separate from the main action area.

Each activity has a play button that submits its title to the configured Codex CLI using the project's required Kea workflow. **Executar todas** processes queued or blocked activities in creation order, one Codex process at a time. Failure or cancellation stops the batch and leaves remaining tasks available to retry; completed activities can be replayed individually. Workspace Trust and the Codex CLI setting apply.

Progress is shown only when task events provide a denominator. Use **Informar atividade** in the **Fluxo Atual** panel to create a task and optionally assign an agent. In **Atividades**, **Limpar tudo** clears the event list and the × button removes an individual row; removed events are suppressed when the JSONL stream is re-read. Execution summaries and task activity are stored in `kea-virtual-office.sqlite` under VS Code's private extension storage; old summaries are migrated from VS Code `globalState`. The database is capped by `keaVirtualOffice.maxHistory`. Prompts and full answers are not stored. Local JSONL is capped by rotation. **Reset Office** resets visible state; **Clear History** removes the SQLite history and activities.

SQLite uses the built-in `node:sqlite` API, so the extension requires VS Code 1.101 or later. SQLite remains marked experimental in the Node runtime shipped with VS Code.

## Commands

Kea Team: Open Virtual Office · Execute Prompt · Show Active Agents · Stop Execution · Show Execution History · Show Event Console · Reset Office · Toggle Fullscreen · Test Integration · Demo Mode.

The integration test command appends a harmless local `integration.tested` event, so it requires a workspace folder and creates `.kea-team/runtime/events.jsonl`.

## Validation and remaining limits

`npm run build` and `npm run lint` perform JavaScript syntax and required-file checks. `npm test` covers event validation/sanitization, state transitions, deduplication, progress, and local JSONL lifecycle in temporary folders. The extension has not yet been run in an Extension Development Host in this environment. Per-agent file opening and direct App Server integration remain future work.

