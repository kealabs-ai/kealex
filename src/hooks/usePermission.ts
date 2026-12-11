import { useAuth } from '../context/useAuth'
import { can, type Permission } from '../utils/permissions'

export function usePermission(permission: Permission): boolean {
  const { user } = useAuth()
  return can(user, permission)
}
