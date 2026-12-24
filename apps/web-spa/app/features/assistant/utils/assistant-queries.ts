import { assistantControllerDeleteConversation, assistantControllerGetConversation, assistantControllerGetStatus } from '@lonestone/openapi-generator'
import { useMutation, useQuery } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'

export const assistantStatusQueryKey = ['assistant', 'status']
export const assistantConversationQueryKey = ['assistant', 'conversation']

export function useAssistantStatus(isEnabled: boolean) {
  return useQuery({
    queryKey: assistantStatusQueryKey,
    queryFn: async () => {
      const { data, error } = await assistantControllerGetStatus()
      if (error || !data) {
        throw error ?? new Error('ASSISTANT_STATUS_FAILED')
      }
      return data
    },
    enabled: isEnabled,
  })
}

export function useAssistantConversation(isEnabled: boolean) {
  return useQuery({
    queryKey: assistantConversationQueryKey,
    queryFn: async () => {
      const { data, error } = await assistantControllerGetConversation()
      if (error || !data) {
        throw error ?? new Error('ASSISTANT_CONVERSATION_FAILED')
      }
      return data.messages
    },
    enabled: isEnabled,
    staleTime: Number.POSITIVE_INFINITY,
  })
}

export function useDeleteAssistantConversation() {
  return useMutation({
    mutationFn: async () => {
      const { error } = await assistantControllerDeleteConversation()
      if (error) {
        throw error
      }
    },
    onSuccess: () => {
      queryClient.setQueryData(assistantConversationQueryKey, [])
    },
  })
}

export function refreshAssistantStatus() {
  return queryClient.invalidateQueries({ queryKey: assistantStatusQueryKey })
}

export function refreshAssistantConversation() {
  return queryClient.invalidateQueries({ queryKey: assistantConversationQueryKey })
}
