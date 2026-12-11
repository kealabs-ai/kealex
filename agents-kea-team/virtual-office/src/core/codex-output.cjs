function extractAgentResponse(message, maxLength = 40000) {
  if (message?.type !== 'item.completed' || message.item?.type !== 'agent_message' || typeof message.item.text !== 'string') return null
  return message.item.text.slice(0, maxLength)
}

module.exports = { extractAgentResponse }
