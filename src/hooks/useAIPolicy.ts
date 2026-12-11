import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { aiPolicyApi } from '../api/aiPolicy'
import { useAuth } from '../context/useAuth'

export function useAIPolicy() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['ai-policy', 'effective', user?.tenantId],
    queryFn: () => aiPolicyApi.effective(user?.accessToken),
    // ProtectedLayout invokes this hook before redirecting anonymous sessions.
    // Do not send an unauthenticated request during that render.
    enabled: Boolean(user?.accessToken),
    retry: false,
    staleTime: 30_000,
  })
}

export function useAIPlanPolicies() {
  return useQuery({ queryKey: ['ai-policy', 'plans'], queryFn: aiPolicyApi.listPlans })
}

export function useSaveAIPlanPolicy() {
  const client = useQueryClient()
  return useMutation({ mutationFn: aiPolicyApi.savePlan, onSuccess: () => client.invalidateQueries({ queryKey: ['ai-policy'] }) })
}

export function useSaveAIUserPolicy() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, policy }: { userId: string; policy: Parameters<typeof aiPolicyApi.saveUser>[1] }) =>
      aiPolicyApi.saveUser(userId, policy),
    onSuccess: (_data, variables) => client.invalidateQueries({ queryKey: ['ai-policy', 'user', variables.userId] }),
  })
}
