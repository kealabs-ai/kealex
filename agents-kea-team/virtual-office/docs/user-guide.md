# User guide

- Open the `Kea Team` Activity Bar icon or use **Kea Team: Open Virtual Office** to open the office beside code.
- Click a station to see its specialty, status, event origin, and last update.
- Use the expand icon to open the office in an editor tab; use the restore icon to return to the sidebar. Both views receive the same agent and event state, including while resized.
- The activity and tests tabs show received events only. The task progress percentage appears only after task events provide a measurable total.
- Handoff events display both the sending and receiving agent in the activity timeline.
- Status labels are derived from received local-declared or runtime-observed events. CSS character motion is decorative and does not indicate agent activity. The current responsible agent is shown only when an event marks an agent active.
- In **Fluxo Atual**, select **Informar atividade** to add a task and optionally assign one of the six Kea roles. Tasks and execution summaries persist in the local SQLite history.
- Use the play button on an activity to execute it through the configured Codex CLI. **Executar todas** runs queued or blocked activities in creation order, one process at a time. A failed or cancelled activity stops the queue; remaining activities stay available to retry. Completed tasks can be replayed individually.
- Use **Demo Mode** to see a clearly marked simulated flow. It is temporary and excluded from saved history.
- Submit text in **Nova Solicitação** to send it directly to Codex CLI without an extra prompt. The model response appears temporarily in the office. Workspace Trust and the CLI setting still apply. The **Execute Prompt** command-palette entry uses its own prompt and confirmation. The prompt and full response are not stored by this extension.
- Use the History tab to filter by agent/status, export a summary, or delete local summaries after confirmation.
- **Test Integration** appends a harmless test event to `.kea-team/runtime/events.jsonl` in the workspace.
