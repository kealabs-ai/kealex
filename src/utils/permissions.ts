import type { AuthUser, Role } from '../types'

export type Permission = `${string}:${string}`

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  admin: ['*:*'],
  escritorio: [
    'processos:read', 'processos:write', 'prazos:read', 'prazos:write',
    'clientes:read', 'clientes:write', 'escritorios:read', 'escritorios:write',
    'contratos:read', 'contratos:write', 'calculadoras:read', 'calculadoras:execute',
    'financeiro:read', 'financeiro:write', 'documentos:read', 'documentos:write',
  ],
  advogado: [
    'processos:read', 'processos:write', 'prazos:read', 'prazos:write',
    'clientes:read', 'clientes:write', 'contratos:read', 'contratos:write',
    'calculadoras:read', 'calculadoras:execute', 'financeiro:read', 'financeiro:write',
    'documentos:read', 'documentos:write',
  ],
  juridico: [
    'processos:read', 'processos:write', 'prazos:read', 'prazos:write',
    'clientes:read', 'contratos:read', 'contratos:write', 'calculadoras:read',
    'calculadoras:execute', 'financeiro:read', 'documentos:read', 'documentos:write',
  ],
  cliente: ['processos:read', 'prazos:read', 'contratos:read', 'documentos:read'],
}

export function can(user: Pick<AuthUser, 'role' | 'permissions'> | null | undefined, permission: Permission): boolean {
  if (!user) return false
  const granted = user.permissions ?? ROLE_PERMISSIONS[user.role] ?? []
  return granted.includes('*:*') || granted.includes(permission)
}
