import type { AssistantStatusSchema } from '@lonestone/openapi-generator'
import { assistantControllerCancelAction, assistantControllerDeleteApiKey, assistantControllerDeleteConversation, assistantControllerGetConversation, assistantControllerGetStatus, assistantControllerSetApiKey } from '@lonestone/openapi-generator'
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

/**
 * The cached data an action card can change: members (profiles, relations, genealogy), events
 * (birthdays) and the theme color. The session (email preferences, tours) is refetched by the caller.
 */
export function refreshDataChangedByAction() {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['members'] }),
    queryClient.invalidateQueries({ queryKey: ['events'] }),
    queryClient.invalidateQueries({ queryKey: ['ui-preferences'] }),
  ])
}

/** The `message` of a Nest error body, for example `ASSISTANT_API_KEY_INVALID`. */
function toErrorCode(error: unknown): string {
  return error && typeof error === 'object' && 'message' in error && typeof error.message === 'string' ? error.message : 'UNKNOWN'
}

/**
 * The API deletes the conversation with every key change: the chat starts over and the status
 * (key source, gauge) follows the new key.
 */
function handleApiKeyChanged(status?: AssistantStatusSchema) {
  if (status) {
    queryClient.setQueryData(assistantStatusQueryKey, status)
  }
  queryClient.setQueryData(assistantConversationQueryKey, { messages: [], actions: [] })
  return Promise.all([refreshAssistantStatus(), refreshAssistantConversation()])
}

/** Adds or replaces the personal key. Fails with the API's error code, for example `ASSISTANT_API_KEY_SUBSCRIPTION_TOKEN`. */
export function useSetAssistantApiKey() {
  return useMutation({
    mutationFn: async (apiKey: string) => {
      const { data, error } = await assistantControllerSetApiKey({ body: { apiKey } })
      if (error || !data) {
        throw new Error(toErrorCode(error))
      }
      return data
    },
    onSuccess: status => handleApiKeyChanged(status),
  })
}

export function useDeleteAssistantApiKey() {
  return useMutation({
    mutationFn: async () => {
      const { error } = await assistantControllerDeleteApiKey()
      if (error) {
        throw new Error(toErrorCode(error))
      }
    },
    onSuccess: () => handleApiKeyChanged(),
  })
}
