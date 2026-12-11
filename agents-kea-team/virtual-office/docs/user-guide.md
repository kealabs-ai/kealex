# User guide

- Open the `Kea Team` Activity Bar icon or use **Kea Team: Open Virtual Office** to open the office beside code.
- Click a station to see its specialty, status, event origin, and last update.
- Use the expand icon to open the office in an editor tab; use the restore icon to return to the sidebar. Both views receive the same agent and event state, including while resized.
- The activity and tests tabs show received events only. The task progress percentage appears only after task events provide a measurable total.
- Handoff events display both the sending and receiving agent in the activity timeline.
- Status labels are derived from received local-declared or runtime-observed events. Character motion is decorative: it follows a specialist's explicit status when available, or the current workflow phase when a CLI reports only a generic phase. Phase-driven motion does not change agent status labels. The current responsible agent is shown only when an event marks an agent active.
- In **Fluxo Atual**, select **Informar atividade** to add a task and optionally assign one of the six Kea roles. Unassigned tasks enter **Backlog**, where their title and description can be edited. Drag a card to **To Do** or use **Priorizar · To Do** to move and prioritize it ahead of other queued activities; within each priority group, the queue keeps creation order. Assigned tasks enter **To Do**. Tasks and execution summaries persist in the local SQLite history.
- Choose Codex, Claude Code, GitHub Copilot, OpenCode, or Gemini CLI in the **CLI** selector. The selection applies to new prompts and activity cards and persists for the current VS Code profile.
- The board moves activities through **In Progress**, **In Test**, and **Done** from linked task, workflow-phase, agent-status, and test events. When an activity runs from the board, its ID is included in the prompt; pass it as `--task-id` to `kea-event.mjs` for intermediate phase and test events. The Virtual Office records the start and final result automatically.
- Use the play button to execute an activity through the selected CLI. **Executar todas** runs prioritized activities first, then keeps creation order within each priority group, one process at a time. A failed or cancelled activity stops the queue; remaining activities stay available to retry. Done cards have no play button.
- Use **Demo Mode** to see a clearly marked simulated flow. It is temporary and excluded from saved history.
- Submit text in **Nova Solicitação** to send it to the selected CLI. The model response appears temporarily in the office. Workspace Trust and the CLI setting still apply. The **Execute Prompt** command-palette entry uses its own prompt and confirmation. The prompt and full response are not stored by this extension.
- Use the History tab to filter by agent/status, export a summary, or delete local summaries after confirmation.
- **Test Integration** appends a harmless test event to `.kea-team/runtime/events.jsonl` in the workspace.
