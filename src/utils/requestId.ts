export function createRequestId(): string {
  return globalThis.crypto?.randomUUID?.()
    ?? `kea-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
}
