const RUNNABLE = new Set(['QUEUED', 'BLOCKED', 'WORKING', 'IN_TEST'])

function pendingActivities(tasks) {
  return [...tasks].filter((task) => RUNNABLE.has(task.status))
    .sort((left, right) => Number(Boolean(right.priority)) - Number(Boolean(left.priority)))
}

class ActivityQueue {
  constructor() {
    this.items = []
    this.active = null
  }

  enqueue(tasks) {
    if (this.active || this.items.length) return false
    this.items = [...tasks]
    return this.items.length > 0
  }

  takeNext() {
    if (this.active) return null
    this.active = this.items.shift() || null
    return this.active
  }

  finish(succeeded) {
    const finished = this.active
    this.active = null
    if (!succeeded) this.items = []
    return { finished, hasNext: succeeded && this.items.length > 0 }
  }

  get count() { return this.items.length + (this.active ? 1 : 0) }
}

module.exports = { ActivityQueue, pendingActivities }
