import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'

const source = await readFile(new URL('../src/utils/permissions.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText
const permissions = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`)

test('permite ações de advogado e nega permissão sem usuário', () => {
  assert.equal(permissions.can({ role: 'advogado' }, 'contratos:write'), true)
  assert.equal(permissions.can(null, 'contratos:read'), false)
})

test('usa claims explícitas quando disponíveis e restringe cliente a leitura', () => {
  assert.equal(permissions.can({ role: 'advogado', permissions: ['processos:read'] }, 'contratos:write'), false)
  assert.equal(permissions.can({ role: 'cliente' }, 'processos:read'), true)
  assert.equal(permissions.can({ role: 'cliente' }, 'processos:write'), false)
})
