import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

const source = await readFile(new URL('../src/utils/requestId.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText
const requestIds = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`)

test('gera identificadores de correlação não vazios e distintos', () => {
  const first = requestIds.createRequestId()
  const second = requestIds.createRequestId()
  assert.equal(typeof first, 'string')
  assert.ok(first.length > 0)
  assert.notEqual(first, second)
})
