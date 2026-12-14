import { spawnSync } from 'node:child_process'
import { access } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const files = [
  'src/extension.js', 'src/core/agents.cjs', 'src/core/activity-queue.cjs', 'src/core/attachment-store.cjs', 'src/core/event-protocol.cjs', 'src/core/history-store.cjs', 'src/core/codex-output.cjs', 'src/core/cli-adapters.cjs', 'src/core/cli-invocation.cjs', 'src/core/task-guardrails.cjs', 'src/core/cli-permissions.cjs', 'src/providers/office-view.js',
  'webview/motion.js', 'webview/board-rules.js', 'webview/app.js', 'scripts/kea-event.mjs',
]
for (const file of files) {
  await access(path.join(root, file))
  const check = spawnSync(process.execPath, ['--check', path.join(root, file)], { encoding: 'utf8' })
  if (check.status !== 0) {
    process.stderr.write(check.stderr || check.stdout)
    process.exit(check.status || 1)
  }
}
await access(path.join(root, 'webview', 'agents.css'))
await access(path.join(root, 'assets', 'icons', 'kealex.png'))
console.log(`Build checks passed for ${files.length} JavaScript entrypoints.`)
