# Architecture

- `src/extension.js` owns VS Code commands, trust checks, CLI process lifecycle, workspace file watching, SQLite history, task entry, and status bar.
- `src/core/history-store.cjs` persists sanitized execution summaries and task activity in the extension's private SQLite database.
- `src/core/event-protocol.cjs` validates and sanitizes the versioned event contract, deduplicates IDs, rejects stale sequence numbers, and applies agent-state transitions.
- `src/providers/office-view.js` serves CSP-constrained sidebar and editor webviews, broadcasts the same event-backed state to both, and accepts only a small allowlist of UI messages. The editor view is the expand mode; restore disposes it and focuses the sidebar.
- `webview/` renders the isometric-like office from local SVG/CSS and VS Code theme variables. Status text comes from validated event state; character animations are decorative. It has no remote resources or package runtime dependencies.
- `scripts/kea-event.mjs` is the optional local JSONL event writer used by development agents.

The extension uses two explicitly initiated input paths: local declared events and the selected code CLI (Codex, Claude Code, GitHub Copilot, OpenCode, or Gemini CLI). Demo events are marked SIMULATED and excluded from history. CLI authentication and permissions remain owned by each installed CLI. Codex App Server is not connected because the checked-in CLI labels it experimental; no Codex extension internals or authentication files are accessed.
