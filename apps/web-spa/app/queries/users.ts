import type { UiPreferencesSchema, UpdateUserEmailPreferencesSchema, UpdateUserUiPreferencesSchema } from '@lonestone/openapi-generator'
import { usersControllerGetUiPreferences, usersControllerUpdateEmailPreferences, usersControllerUpdateUiPreferences } from '@lonestone/openapi-generator'
import { useMutation, useQuery } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'

export function useGetUiPreferences() {
  return useQuery({
    queryKey: ['ui-preferences'],
    queryFn: async () => {
      const { data: uiPreferences } = await usersControllerGetUiPreferences()

      return uiPreferences
    },
  })
}

export function useUpdateUiPreferences(id: string) {
  return useMutation({
    mutationFn: async (data: UpdateUserUiPreferencesSchema) => {
      const { data: uiPreferences, response: { ok } } = await usersControllerUpdateUiPreferences({ path: { id }, body: data })

      if (!ok) {
        throw new Error('Failed to update ui preferences')
      }

      return uiPreferences
    },
    // Optimistic update
    onMutate: (data) => {
      const prevData = queryClient.getQueryData(['ui-preferences'])

      queryClient.setQueryData(['ui-preferences'], (old: UiPreferencesSchema) => ({
        ...old,
        theme: data.theme || old.theme,
        language: data.language || old.language,
      }))

      return { prevData }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ui-preferences'] })
    },
    // Revert on error
    onError: (_error, _data, context) => {
      if (context?.prevData) {
        queryClient.setQueryData(['ui-preferences'], context?.prevData)
      }
    },
  })
}

export function useUpdateEmailPreferences(id: string) {
  return useMutation({
    mutationFn: async (data: UpdateUserEmailPreferencesSchema) => {
      const { response: { ok } } = await usersControllerUpdateEmailPreferences({
        path: { id },
        body: data,
      })

      if (!ok) {
        throw new Error('Failed to update transactional emails')
      }
    },
  })
}
