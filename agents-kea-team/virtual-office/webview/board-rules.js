// Kanban column rules for the office board. In Progress and In Test are shown only for the task whose run is
// executing right now; a task in those statuses without an owning run is shown in To Do.
(function (scope) {
  function taskColumnFor(task, activeTaskId) {
    if (task.status === 'COMPLETED') return 'DONE'
    if (task.status === 'IN_TEST') return task.id === activeTaskId ? 'IN_TEST' : 'TODO'
    if (task.status === 'WORKING') return task.id === activeTaskId ? 'IN_PROGRESS' : 'TODO'
    if (task.status === 'BLOCKED') return 'TODO'
    return task.kanbanColumn === 'TODO' || task.agentId || task.priority ? 'TODO' : 'BACKLOG'
  }
  const api = { taskColumnFor }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else scope.KeaBoard = api
})(typeof window !== 'undefined' ? window : globalThis)
