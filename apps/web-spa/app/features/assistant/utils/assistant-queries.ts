import { assistantControllerCancelAction, assistantControllerDeleteConversation, assistantControllerGetConversation, assistantControllerGetStatus } from '@lonestone/openapi-generator'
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
      return data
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
      queryClient.setQueryData(assistantConversationQueryKey, { messages: [], actions: [] })
    },
  })
}

export function refreshAssistantStatus() {
  return queryClient.invalidateQueries({ queryKey: assistantStatusQueryKey })
}

export function refreshAssistantConversation() {
  return queryClient.invalidateQueries({ queryKey: assistantConversationQueryKey })
}

/** The "Cancel" button of a card. Its final state comes back with the conversation, also when it was no longer pending. */
export function useCancelAssistantAction() {
  return useMutation({
    mutationFn: async (actionId: string) => {
      const { error } = await assistantControllerCancelAction({ path: { id: actionId } })
      if (error) {
        throw error
      }
    },
    onSettled: () => refreshAssistantConversation(),
  })
}

/** The data an action card can change: members (profiles, relations, genealogy) and events (birthdays). */
export function refreshDataChangedByAction() {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['members'] }),
    queryClient.invalidateQueries({ queryKey: ['events'] }),
  ])
}
