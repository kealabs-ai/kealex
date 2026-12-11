# Event protocol v1

Each JSONL row is one JSON object with `schema_version: 1`, unique `event_id`, `execution_id`, ISO timestamp, `event_type`, `source`, and a short operational `activity`. Optional fields include `sequence`, `agent_id`, `status`, `phase`, `task_id`, `progress`, `error`, and `result`.

Origins:

- `RUNTIME_OBSERVED`: lifecycle output recognized from the selected code CLI, or a process lifecycle observed by the extension.
- `AGENT_DECLARED`: local helper or an agent's explicit event.
- `SIMULATED`: demo only; excluded from saved history.

Agent IDs are fixed: `kea-orchestrator`, `kea-architect`, `kea-frontend`, `kea-backend`, `kea-qa`, `kea-business`. Status values are validated against the registry. Repeated IDs and non-increasing execution sequence numbers are ignored. Invalid events are not rendered as valid work. Text fields are length-limited and common email, CPF, bearer, and credential patterns are redacted.

Do not include prompts, chain-of-thought, customer/legal content, credentials, full command output, or sensitive file paths. Events are operational summaries only.

The local helper emits these lifecycle types: execution start/completion/failure/cancellation; agent status changes; workflow phase changes; task created/assigned/started/completed/blocked; test started/passed/failed; build started/completed; security issue detected; approval required/resolved; and integration tested/disconnected. Statuses include AWAITING, ANALYZING, PLANNING, IMPLEMENTING, VALIDATING, TESTING, WAITING_CORRECTION, COMPLETED, NOT_APPLICABLE, BLOCKED, and FAILED. Task progress is calculated only from recorded task events, never estimated from agent status. Declared events describe what an agent or operator reported; they are not independent proof that a command ran or a review passed.

The orchestrator and specialists should emit `update` or lifecycle events when a real stage starts, changes, completes, blocks, or needs correction. Use the registered role name and a short sanitized operational activity. Use `delegate --agent <from> --to-agent <to> --activity <summary>` for an actual handoff; the event timeline displays both roles. Codex has detailed CLI event decoding; the other supported CLIs expose process start and completion/failure, while task-linked declared events can report their workflow phases. Do not infer that a specialist ran from generic CLI output. SIMULATED events remain demo-only and are visibly marked.
