// Guardrails for Kea Virtual Office task runs.
// A task may be In Progress or In Test only while its own run is executing. Any run that does not finish
// successfully, and any run that never starts, returns the task to To Do.

const IN_FLIGHT_STATUSES = new Set(['WORKING', 'IN_TEST'])

function isInFlight(status) {
  return IN_FLIGHT_STATUSES.has(status)
}

// Tasks left in progress while no run owns them (crash, reload, lost events) become BLOCKED, which renders in To Do.
function recoverInterruptedTasks(tasks, activeTaskId = null) {
  const recovered = []
  for (const task of tasks) {
    if (!isInFlight(task.status) || task.id === activeTaskId) continue
    task.status = 'BLOCKED'
    task.kanbanColumn = 'TODO'
    recovered.push(task.id)
  }
  return recovered
}

function taskEndEvent({ runId, taskContext, succeeded, timestamp = new Date().toISOString() }) {
  const base = { schema_version: 1, event_id: `task-end-${runId}`, execution_id: runId, timestamp, source: 'RUNTIME_OBSERVED', agent_id: taskContext.agentId || 'kea-orchestrator', task_id: taskContext.id }
  return succeeded
    ? { ...base, event_type: 'task.completed', status: 'COMPLETED', activity: `Atividade concluída: ${taskContext.title}` }
    : { ...base, event_type: 'task.blocked', activity: `Atividade não concluída; voltou para To Do: ${taskContext.title}` }
}

// Emits exactly one task outcome per run, even when both the spawn error and the close handler fire.
function createTaskRunReporter({ taskContext, runId, receive, moveToTodo }) {
  let reported = false
  return async function reportTaskEnd(succeeded) {
    if (!taskContext || reported) return false
    reported = true
    receive(taskEndEvent({ runId, taskContext, succeeded }))
    if (!succeeded) await moveToTodo(taskContext.id)
    return true
  }
}

module.exports = { isInFlight, recoverInterruptedTasks, taskEndEvent, createTaskRunReporter }
