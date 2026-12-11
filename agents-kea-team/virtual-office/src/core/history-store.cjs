const fs = require('node:fs')
const path = require('node:path')
const { DatabaseSync } = require('node:sqlite')

class HistoryStore {
  constructor(storageDirectory, maxHistory = 200) {
    fs.mkdirSync(storageDirectory, { recursive: true })
    this.database = new DatabaseSync(path.join(storageDirectory, 'kea-virtual-office.sqlite'))
    this.database.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS executions (
        id TEXT PRIMARY KEY,
        started_at TEXT NOT NULL,
        finished_at TEXT,
        status TEXT NOT NULL,
        phase TEXT NOT NULL,
        agents_json TEXT NOT NULL DEFAULT '[]',
        event_count INTEGER NOT NULL DEFAULT 0,
        activity TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS activities (
        task_id TEXT PRIMARY KEY,
        execution_id TEXT NOT NULL REFERENCES executions(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        status TEXT NOT NULL,
        agent_id TEXT,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS activity_events (
        event_id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        event_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS hidden_events (
        event_id TEXT PRIMARY KEY,
        hidden_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS activities_execution_idx ON activities(execution_id, updated_at);
      CREATE INDEX IF NOT EXISTS executions_started_idx ON executions(started_at DESC);
      CREATE INDEX IF NOT EXISTS activity_events_timestamp_idx ON activity_events(timestamp DESC);
    `)
    this.maxHistory = this.limit(maxHistory)
    this.insertExecution = this.database.prepare(`INSERT OR IGNORE INTO executions
      (id, started_at, status, phase, agents_json, source) VALUES (?, ?, 'RUNNING', ?, '[]', ?)`)
    this.getExecution = this.database.prepare('SELECT agents_json FROM executions WHERE id = ?')
    this.updateExecution = this.database.prepare(`UPDATE executions SET
      finished_at = CASE WHEN ? IS NULL THEN finished_at ELSE ? END,
      status = COALESCE(?, status), phase = ?, agents_json = ?,
      event_count = event_count + 1, activity = ?, source = ? WHERE id = ?`)
    this.upsertActivity = this.database.prepare(`INSERT INTO activities
      (task_id, execution_id, title, status, agent_id, updated_at) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(task_id) DO UPDATE SET title = excluded.title, status = excluded.status,
      agent_id = COALESCE(excluded.agent_id, activities.agent_id), updated_at = excluded.updated_at`)
    this.getActivity = this.database.prepare('SELECT title FROM activities WHERE task_id = ?')
    this.insertActivityEvent = this.database.prepare('INSERT OR IGNORE INTO activity_events (event_id, timestamp, event_json) VALUES (?, ?, ?)')
    this.checkHiddenEvent = this.database.prepare('SELECT 1 AS hidden FROM hidden_events WHERE event_id = ?')
  }

  limit(value) { return Math.max(20, Math.min(1000, Number(value) || 200)) }

  recordEvent(event, phase) {
    const terminal = {
      'execution.completed': 'COMPLETED',
      'execution.failed': 'FAILED',
      'execution.cancelled': 'CANCELLED',
    }[event.event_type]
    this.database.exec('BEGIN')
    try {
      this.insertExecution.run(event.execution_id, event.timestamp, phase || 'IDLE', event.source)
      const row = this.getExecution.get(event.execution_id)
      const agents = JSON.parse(row.agents_json)
      if (event.agent_id && !agents.includes(event.agent_id)) agents.push(event.agent_id)
      this.updateExecution.run(terminal ? event.timestamp : null, terminal ? event.timestamp : null,
        terminal || null, phase || 'IDLE', JSON.stringify(agents), event.activity || '', event.source,
        event.execution_id)
      if (event.task_id) {
        const existing = this.getActivity.get(event.task_id)
        const status = {
          'task.created': 'QUEUED', 'task.assigned': 'QUEUED', 'task.started': 'WORKING',
          'task.completed': 'COMPLETED', 'task.blocked': 'BLOCKED',
        }[event.event_type]
        const phase = (event.phase || '').toUpperCase()
        const agentStatus = event.status || (event.event_type === 'agent.review.started' ? 'REVIEWING' : '')
        const testingEvent = event.event_type.startsWith('test.') || event.event_type.startsWith('build.') ||
          (event.event_type === 'workflow.phase.changed' && /TEST|VALIDAT|QA/.test(phase)) ||
          ['TESTING', 'VALIDATING'].includes(agentStatus)
        const workingEvent = event.event_type === 'workflow.phase.changed' ||
          ['ANALYZING', 'PLANNING', 'WORKING', 'IMPLEMENTING', 'COLLABORATING', 'REVIEWING', 'WAITING_CORRECTION'].includes(agentStatus)
        const nextStatus = status || (testingEvent ? 'IN_TEST' : workingEvent ? 'WORKING' : null)
        if (nextStatus) this.upsertActivity.run(event.task_id, event.execution_id,
          existing?.title || (event.event_type.startsWith('task.') ? event.activity : event.task_id),
          nextStatus, event.agent_id || null, event.timestamp)
      }
      this.insertActivityEvent.run(event.event_id, event.timestamp, JSON.stringify(event))
      this.database.exec('COMMIT')
    } catch (error) {
      try { this.database.exec('ROLLBACK') } catch { /* Transaction already ended. */ }
      throw error
    }
    this.prune()
    this.pruneEvents()
  }

  importLegacy(rows) {
    if (!Array.isArray(rows)) return
    const insert = this.database.prepare(`INSERT OR IGNORE INTO executions
      (id, started_at, finished_at, status, phase, agents_json, event_count, activity, source)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    this.database.exec('BEGIN')
    try {
      for (const row of rows) {
        if (!row || typeof row.id !== 'string' || !row.id || typeof row.startedAt !== 'string') continue
        insert.run(row.id, row.startedAt, row.finishedAt || null, row.status || 'RUNNING', row.phase || 'IDLE',
          JSON.stringify(Array.isArray(row.agents) ? row.agents : []), Number(row.eventCount) || 0,
          String(row.activity || '').slice(0, 240), row.source || 'RUNTIME_OBSERVED')
      }
      this.database.exec('COMMIT')
      this.prune()
    } catch (error) {
      this.database.exec('ROLLBACK')
      throw error
    }
  }

  prune() {
    this.database.prepare(`DELETE FROM executions WHERE id NOT IN
      (SELECT id FROM executions ORDER BY started_at DESC LIMIT ?)`).run(this.maxHistory)
  }

  listHistory() {
    return this.database.prepare(`SELECT id, started_at AS startedAt, finished_at AS finishedAt, status,
      phase, agents_json, event_count AS eventCount, activity, source
      FROM executions ORDER BY started_at DESC LIMIT ?`).all(this.maxHistory).reverse().map((row) => {
      const { agents_json, ...summary } = row
      return { ...summary, agents: JSON.parse(agents_json) }
    })
  }

  listActivities(executionId) {
    return this.database.prepare(`SELECT task_id AS id, title, status, agent_id AS agentId
      FROM activities WHERE execution_id = ? ORDER BY updated_at DESC`).all(executionId).map((row) => ({ ...row }))
  }

  listEvents(limit = 500) {
    return this.database.prepare(`SELECT event_json FROM activity_events ORDER BY timestamp DESC LIMIT ?`).all(limit)
      .reverse().map((row) => JSON.parse(row.event_json))
  }

  isEventHidden(eventId) {
    return Boolean(this.checkHiddenEvent.get(eventId))
  }

  deleteEvent(eventId) {
    const row = this.database.prepare('SELECT event_id FROM activity_events WHERE event_id = ?').get(eventId)
    if (!row) return false
    this.database.exec('BEGIN')
    try {
      this.database.prepare('INSERT OR IGNORE INTO hidden_events (event_id, hidden_at) VALUES (?, ?)').run(eventId, new Date().toISOString())
      this.database.prepare('DELETE FROM activity_events WHERE event_id = ?').run(eventId)
      this.database.exec('COMMIT')
      return true
    } catch (error) {
      this.database.exec('ROLLBACK')
      throw error
    }
  }

  clearEvents() {
    this.database.exec('BEGIN')
    try {
      this.database.prepare(`INSERT OR IGNORE INTO hidden_events (event_id, hidden_at)
        SELECT event_id, ? FROM activity_events`).run(new Date().toISOString())
      this.database.exec('DELETE FROM activity_events; COMMIT;')
    } catch (error) {
      this.database.exec('ROLLBACK')
      throw error
    }
  }

  pruneEvents(limit = 5000) {
    this.database.exec('BEGIN')
    try {
      const cutoff = `event_id NOT IN (SELECT event_id FROM activity_events ORDER BY timestamp DESC LIMIT ?)`
      this.database.prepare(`INSERT OR IGNORE INTO hidden_events (event_id, hidden_at)
        SELECT event_id, ? FROM activity_events WHERE ${cutoff}`).run(new Date().toISOString(), limit)
      this.database.prepare(`DELETE FROM activity_events WHERE ${cutoff}`).run(limit)
      this.database.prepare(`DELETE FROM hidden_events WHERE event_id NOT IN
        (SELECT event_id FROM hidden_events ORDER BY hidden_at DESC LIMIT 50000)`).run()
      this.database.exec('COMMIT')
    } catch (error) {
      this.database.exec('ROLLBACK')
      throw error
    }
  }

  clear() {
    this.clearEvents()
    this.database.exec('DELETE FROM activities; DELETE FROM executions;')
  }
  close() { this.database.close() }
}

module.exports = { HistoryStore }
