import type { AssistantActionSchema, AssistantStreamEventSchema } from '@lonestone/openapi-generator'
import type { AssistantDestination } from '../utils/assistant-destination'
import { useCallback, useEffect, useRef, useState } from 'react'
import { authClient } from '@/lib/auth-client'
import { refreshAssistantConversation, refreshAssistantStatus, refreshDataChangedByAction } from '../utils/assistant-queries'
import { AssistantSendError, streamAssistantConfirmation, streamAssistantMessage } from '../utils/assistant-stream'

type AssistantErrorCode = Extract<AssistantStreamEventSchema, { type: 'error' }>['code']

/**
 * Why the last request failed: `busy` (an answer is already running), `unavailable` (disabled or
 * demo), `network`, `action_*` (a card that can no longer be confirmed), or an error code of the stream.
 */
export type AssistantChatError = AssistantErrorCode | 'busy' | 'unavailable' | 'network' | 'action_expired' | 'action_not_pending'

export interface PendingExchange {
  /** The message being answered, null for the answer that follows a confirmation */
  question: string | null
  answer: string
  /** The card received during this answer: proposed, or the final state of a confirmed one */
  action: AssistantActionSchema | null
  /** The card being confirmed */
  confirmingActionId: string | null
}

/**
 * Refreshes the session, which holds the user's preferences and completed tours. A failed refetch
 * clears it, and the layout then opens the login page: only refetch once the API has answered.
 */
async function refreshSession(refetch: () => unknown) {
  const { data } = await authClient.getSession()
  if (data) {
    await refetch()
  }
}

function toChatError(error: unknown): AssistantChatError {
  if (error instanceof AssistantSendError) {
    switch (error.status) {
      case 429: return 'limit_reached'
      case 409:
        if (error.code === 'ASSISTANT_ACTION_EXPIRED') {
          return 'action_expired'
        }
        return error.code === 'ASSISTANT_ACTION_NOT_PENDING' ? 'action_not_pending' : 'busy'
      // A card of another user, or deleted with its conversation
      case 404: return 'action_not_pending'
      case 403: return 'unavailable'
      case null: return 'network'
    }
  }
  return 'unknown'
}

/**
 * The running answer: the question being answered (or the card being confirmed) and what was
 * received so far, until the stored conversation is refetched. On failure, `failedText` keeps
 * the message so that it can be sent again. `onNavigate` is called for a page the assistant opens,
 * only while the answer streams: the stored conversation has no navigation, so reloading it never
 * navigates again.
 */
export function useAssistantChat({ onNavigate }: { onNavigate: (destination: AssistantDestination) => void }) {
  const [pending, setPending] = useState<PendingExchange | null>(null)
  const [error, setError] = useState<AssistantChatError | null>(null)
  const [failedText, setFailedText] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const onNavigateRef = useRef(onNavigate)
  const { refetch: refetchSession } = authClient.useSession()
  const refetchSessionRef = useRef(refetchSession)

  useEffect(() => {
    onNavigateRef.current = onNavigate
    refetchSessionRef.current = refetchSession
  })

  useEffect(() => () => abortRef.current?.abort(), [])

  /** Resolves to false when the request failed (or was not started). */
  const run = useCallback(async (
    exchange: Pick<PendingExchange, 'question' | 'confirmingActionId'>,
    stream: (onEvent: (event: AssistantStreamEventSchema) => void, signal: AbortSignal) => Promise<void>,
  ): Promise<boolean> => {
    if (abortRef.current) {
      return false
    }
    const abort = new AbortController()
    abortRef.current = abort
    setError(null)
    setFailedText(null)
    setPending({ ...exchange, answer: '', action: null })

    let failure: AssistantChatError | null = null
    let isDone = false
    let hasConfirmedAction = false
    try {
      await stream((event) => {
        if (event.type === 'text') {
          setPending(current => current && { ...current, answer: current.answer + event.text })
        }
        else if (event.type === 'action') {
          hasConfirmedAction ||= event.action.id === exchange.confirmingActionId
          setPending(current => current && { ...current, action: event.action })
        }
        else if (event.type === 'navigate') {
          onNavigateRef.current(event.destination)
        }
        else if (event.type === 'done') {
          isDone = true
        }
        else if (event.type === 'error') {
          failure = event.code
        }
      }, abort.signal)
      if (!isDone && !failure) {
        // The stream ended without its last event: the connection was cut
        failure = 'network'
      }
    }
    catch (caught) {
      failure = abort.signal.aborted ? null : toChatError(caught)
    }
    finally {
      abortRef.current = null
    }

    if (failure) {
      setError(failure)
      setFailedText(exchange.question)
    }
    // The stored conversation replaces the running answer, and the gauge follows the new consumption
    await Promise.all([
      refreshAssistantConversation(),
      refreshAssistantStatus(),
      // A confirmed card changed Lonard data, even when it failed halfway or the connection was cut
      ...(hasConfirmedAction || (exchange.confirmingActionId && failure === 'network') ? [refreshDataChangedByAction(), refreshSession(refetchSessionRef.current)] : []),
    ])
    setPending(null)
    return !failure
  }, [])

  const send = useCallback((text: string): Promise<boolean> => {
    const question = text.trim()
    if (!question) {
      return Promise.resolve(false)
    }
    return run({ question, confirmingActionId: null }, (onEvent, signal) => streamAssistantMessage(question, onEvent, signal))
  }, [run])

  /** Confirms a card: its final state, then the assistant's answer, are streamed like an answer. */
  const confirm = useCallback((actionId: string): Promise<boolean> => {
    return run({ question: null, confirmingActionId: actionId }, (onEvent, signal) => streamAssistantConfirmation(actionId, onEvent, signal))
  }, [run])

  const reset = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setPending(null)
    setError(null)
    setFailedText(null)
  }, [])

  return { pending, isStreaming: pending !== null, error, failedText, send, confirm, reset }
}
