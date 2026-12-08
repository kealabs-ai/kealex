const test = require('node:test')
const assert = require('node:assert/strict')
const { extractAgentResponse } = require('../../src/core/codex-output.cjs')

test('Codex output exposes only completed agent-message text and applies a display limit', () => {
  assert.equal(extractAgentResponse({ type: 'item.started', item: { type: 'agent_message', text: 'partial' } }), null)
  assert.equal(extractAgentResponse({ type: 'item.completed', item: { type: 'command_execution', text: 'secret command' } }), null)
  assert.equal(extractAgentResponse({ type: 'item.completed', item: { type: 'agent_message', text: 'Resposta final' } }), 'Resposta final')
  assert.equal(extractAgentResponse({ type: 'item.completed', item: { type: 'agent_message', text: '123456' } }, 4), '1234')
})
