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

## Code CLI integration

The office screen includes CLI and model selectors for Codex, Claude Code, GitHub Copilot, OpenCode, and Gemini CLI. New activities record the selected manufacturer and model; running an activity uses its recorded CLI/model. The selected CLI/model runs non-interactively in the currently open VS Code workspace for prompt requests. Workspace Trust and the `enableCodexCli` setting are still required. The **Kea Team: Execute Prompt** command remains available in the command palette and asks for its prompt and confirmation. CLI authentication and permission settings remain under each CLI's control; the extension does not add permission-bypass flags. The model response is shown temporarily and is not written to SQLite. Prompts and full responses are not stored. Detailed event decoding is currently available for Codex; other CLIs report run start and completion/failure, while task-linked phase and test events can still update the board.

On Windows, Codex resolves the CLI bundled with the installed OpenAI VS Code extension before falling back to `PATH`. The other CLIs are launched through PowerShell so npm command shims work without using a shell for the prompt text. Set `keaVirtualOffice.<cli>ExecutablePath` to an absolute executable path if a CLI is installed elsewhere.

The extension does not observe prompts submitted through the separate Codex VS Code extension. The app-server adapter is not enabled: this installed CLI marks it experimental, and the extension does not assume an undocumented protocol. Approval requests needing an interactive terminal may not be serviceable by the non-interactive `exec --json` process; the extension does not weaken configured approval/sandbox settings to make them work. In that case the CLI can fail and the failure is shown.

## Virtual office and states

The webview uses the KeaLex logo, local vector robot artwork, CSS workstation/room geometry, low-motion animations, responsive layout, and VS Code theme variables. The expand control opens the office in an editor tab; restore returns focus to the sidebar. Both webviews share event-backed agent state while resized. There are six role-specific stations, a meeting room, event/test/history panels, task summaries, and selected-agent details. Status labels and the current responsible agent are derived from accepted events; character animation is decorative. Demo mode remains available through the command palette, separate from the main action area.

Each activity has a play button that submits its title, description, and any remaining attachments to the selected code CLI using the project's required Kea workflow. When an activity is saved with attachments and no CLI run is active, the selected CLI analyzes them immediately and appends a concise summary to the description. If another run is active, the files stay on the card for analysis when the activity is executed. **Executar todas** processes prioritized activities first, then keeps creation order within each priority group, one process at a time. Failure or cancellation stops the batch and leaves remaining tasks available to retry. Workspace Trust and the CLI execution setting apply.

Progress is shown only when task events provide a denominator. Use **Informar atividade** in the **Fluxo Atual** panel to create a task and optionally assign an agent. In **Atividades**, **Limpar tudo** clears the event list and the × button removes an individual row; removed events are suppressed when the JSONL stream is re-read. Execution summaries and task activity are stored in `kea-virtual-office.sqlite` under VS Code's private extension storage; old summaries are migrated from VS Code `globalState`. The database is capped by `keaVirtualOffice.maxHistory`. Prompts and full answers are not stored. Local JSONL is capped by rotation. **Reset Office** resets visible state; **Clear History** removes the SQLite history and activities.

The **Consumo de tokens** tab reads the usage totals reported by Codex CLI for runs started by the Virtual Office. It keeps only summarized counts in VS Code's private `globalState`, capped at 500 runs; prompts and responses are not retained. Cached input is shown separately as a subset of input and is not added twice to the total. Other CLIs do not currently report usage to this tab.

SQLite uses the built-in `node:sqlite` API, so the extension requires VS Code 1.101 or later. SQLite remains marked experimental in the Node runtime shipped with VS Code.

## Commands

Kea Team: Open Virtual Office · Execute Prompt · Show Active Agents · Stop Execution · Show Execution History · Show Event Console · Reset Office · Toggle Fullscreen · Test Integration · Demo Mode.

The integration test command appends a harmless local `integration.tested` event, so it requires a workspace folder and creates `.kea-team/runtime/events.jsonl`.

## Solicitações, atividades e anexos

**Nova solicitação** aceita texto longo e anexos para análise pelo CLI e modelo selecionados. **Informar atividade** aceita título, descrição, fabricante/modelo, responsável e anexos; quando o CLI está livre, os anexos são analisados ao salvar e o resumo é acrescentado à descrição. Se já houver uma execução ativa, os arquivos ficam no card para análise ao executar a atividade. Cards sem responsável entram em **Backlog**, onde podem ser editados. Arraste um card para **To Do** ou use **Priorizar · To Do** para movê-lo e priorizar a atividade na fila. Atividades ainda na fila podem ser removidas em **Backlog** ou **To Do**; a extensão pede confirmação e elimina os anexos locais associados. Cada card mostra o fabricante e o modelo registrados ao criá-lo.

São aceitos até cinco arquivos por envio, com limite de 10 MB por arquivo e 20 MB no total: PDF, DOC, DOCX, TXT, Markdown, PNG, JPG/JPEG e WebP. O Office copia os anexos para o armazenamento privado da extensão com nomes opacos. Os arquivos de uma solicitação são removidos ao fim da execução. Os de uma atividade ficam disponíveis para novas tentativas após falha e são removidos quando ela conclui com sucesso ou quando o histórico local é limpo. Descrições e referências dos anexos de atividades ficam no estado privado da extensão e não são incluídas nos eventos ou no histórico resumido.

## Validation and remaining limits

`npm run build` and `npm run lint` perform JavaScript syntax and required-file checks. `npm test` covers event validation/sanitization, state transitions, deduplication, progress, and local JSONL lifecycle in temporary folders. The extension has not yet been run in an Extension Development Host in this environment. Per-agent file opening and direct App Server integration remain future work.

