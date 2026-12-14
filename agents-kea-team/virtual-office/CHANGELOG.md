# Changelog

## 0.3.4

- Claude Code permission requests show a dialog; approval resumes the same session with only the approved tools.
- Codex refused commands show a dialog; approval reruns the activity once with workspace-write sandbox.
- A run that is not executed, fails, or lacks a granted permission returns its activity to To Do.
- Activity colors follow the running execution only (In Progress / In Test).
- Character motion follows only the status reported by events.

## 0.3.2

- Add a play action to every activity and a sequential run-all queue backed by the configured Codex CLI.
- Track task start, completion, and interruption from actual process lifecycle events; preserve pending activities across runs.
- Stop a batch after failure or cancellation so unfinished activities can be reviewed and retried.

## 0.3.1

- Expand and restore the office in an editor webview while sharing live agent/event state with the sidebar.
- Add event-backed workflow statuses and explicit sender-to-recipient handoff events.
- Show the current responsible agent and handoffs in the office activity feed.
- Tighten the required Business, Architect, Backend, conditional Frontend, QA, and Orchestrator stages.

## 0.3.0

- Added clear-all and per-row removal to the Activities tab, persisted in SQLite with JSONL replay suppression.
- Moved Current Flow above the operation floor and removed the footer card containing Demo Mode.
- Replaced the lettermark with the KeaLex logo, renamed the office, and added a maximize control.

## 0.2.2

- Show the Codex agent response temporarily in the office without persisting it.
- Remove the generic started toast after sending a prompt from the office composer.
- Route the footer action to the inline prompt composer.

## 0.2.1

- Nova Solicitação starts Codex directly without a second prompt or confirmation dialog.

## 0.2.0

- Added task entry and optional agent assignment in the Current Flow panel.
- Persisted execution summaries and task history in local SQLite storage.
- Migrated previous VS Code global-state history to SQLite.
- Raised the minimum VS Code version to 1.101 for the built-in SQLite API.

## 0.1.0

- Add local event protocol, VS Code office view, Activity Bar entry, status bar, and command palette actions.
- Add six vector robot stations, reduced-motion support, local history summaries, and isolated demo flow.
- Add explicit Codex CLI `exec --json` integration without storing the prompt or full response.
- Add protocol and event CLI tests.
