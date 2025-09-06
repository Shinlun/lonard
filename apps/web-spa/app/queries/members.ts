import type { MemberSchema, UpdateMemberUiPreferencesSchema } from '@lonestone/openapi-generator'
import { membersControllerGetMe, membersControllerUpdateUiPreferences } from '@lonestone/openapi-generator'
import { useMutation, useQuery } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'
import { authClient } from '../lib/auth-client'

export function useGetMe() {
  const { data: sessionData } = authClient.useSession()

  return useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      const response = await membersControllerGetMe()
      return response.data
    },
    enabled: !!sessionData,
  })
}

export function useUpdateUiPreferences() {
  return useMutation({
    mutationFn: async (data: UpdateMemberUiPreferencesSchema) => {
      const { data: uiPreferences, response: { ok } } = await membersControllerUpdateUiPreferences({ body: data })

      if (!ok) {
        throw new Error('Failed to update ui preferences')
      }

      return uiPreferences
    },
    // Optimistic update
    onMutate: (data) => {
      const prevData = queryClient.getQueryData(['me'])

      queryClient.setQueryData(['me'], (old: MemberSchema) => ({
        ...old,
        uiPreferences: {
          theme: data.theme || old.uiPreferences.theme,
          language: data.language || old.uiPreferences.language,
        },
      }))

      return { prevData }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] })
    },
    // Revert on error
    onError: (_error, _data, context) => {
      if (context?.prevData) {
        queryClient.setQueryData(['me'], context?.prevData)
      }
    },
  })
}
