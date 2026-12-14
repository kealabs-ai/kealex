# Kea Virtual Office extension

- Keep this extension local-only and outside commercial Kealex runtime features.
- Use only documented VS Code APIs and documented Codex CLI output; do not read Codex auth/config secrets or use private extension APIs.
- Keep prompts, model responses, customer/legal data, tokens, credentials, and file content out of JSONL, UI logs, and history. Store only sanitized operational summaries.
- Preserve Workspace Trust, Codex sandbox/approval configuration, and explicit user initiation. Never launch shell commands from untrusted webview messages.
- SIMULATED events must stay separate from local-declared and runtime-observed events.
- Render stage status only from accepted events. Character motion must follow only the agent status reported by those events (`webview/motion.js`); never infer who is working from the workflow phase, and keep idle breathing or room ambience separate from activity. Preserve the shared agent/event state between sidebar and editor webviews.
- Required checks after every change: run `npm test` and `npm run lint` (and `npm run build` when files or packaging change). Investigate every failure, fix its cause in the same change, and rerun until both pass. Report the command and the pass/fail counts; do not claim a check passed without running it. The user has explicitly authorized these automated runs for this project.
- Register every new source or webview script in `scripts/build.mjs` and `scripts/lint.mjs`; the packaging check depends on those lists.
- Claude Code permissions: runs use `--permission-prompts none`; denials are read from the JSON result (`src/core/cli-permissions.cjs`) and the user approves them in a modal dialog before a resume with `--allowedTools` limited to those tools. Never auto-approve, and never store tool inputs.
- Task guardrail: an activity that does not start, fails, or is cancelled returns to To Do (`src/core/task-guardrails.cjs`). In Progress and In Test are shown only for the task owned by the running execution (`webview/board-rules.js`). Preserve these rules when changing run lifecycle code, and keep the single-report guarantee so a spawn error and a close event never double-report one run.
- Add tests using Node's test runner and temporary directories; don't use a real workspace event log in tests.
- Update docs when integration capability or security assumptions change.
