import type { AssistantStreamEventSchema } from '@lonestone/openapi-generator'
import { useCallback, useEffect, useRef, useState } from 'react'
import { refreshAssistantConversation, refreshAssistantStatus } from '../utils/assistant-queries'
import { AssistantSendError, streamAssistantMessage } from '../utils/assistant-stream'

type AssistantErrorCode = Extract<AssistantStreamEventSchema, { type: 'error' }>['code']

/** Why the last message failed: `busy` (an answer is already running), `unavailable` (disabled or demo), `network`, or an error code of the stream. */
export type AssistantChatError = AssistantErrorCode | 'busy' | 'unavailable' | 'network'

export interface PendingExchange {
  question: string
  answer: string
}

function toChatError(error: unknown): AssistantChatError {
  if (error instanceof AssistantSendError) {
    switch (error.status) {
      case 429: return 'limit_reached'
      case 409: return 'busy'
      case 403: return 'unavailable'
      case null: return 'network'
    }
  }
  return 'unknown'
}

/**
 * The running answer: the question being answered and the text received so far, until the stored
 * conversation is refetched. On failure, `failedText` keeps the message so that it can be sent again.
 */
export function useAssistantChat() {
  const [pending, setPending] = useState<PendingExchange | null>(null)
  const [error, setError] = useState<AssistantChatError | null>(null)
  const [failedText, setFailedText] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => () => abortRef.current?.abort(), [])

  /** Resolves to false when the message failed (or was not sent). */
  const send = useCallback(async (text: string): Promise<boolean> => {
    const question = text.trim()
    if (!question || abortRef.current) {
      return false
    }
    const abort = new AbortController()
    abortRef.current = abort
    setError(null)
    setFailedText(null)
    setPending({ question, answer: '' })

    let failure: AssistantChatError | null = null
    let isDone = false
    try {
      await streamAssistantMessage(question, (event) => {
        if (event.type === 'text') {
          setPending(current => current && { ...current, answer: current.answer + event.text })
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
      setFailedText(question)
    }
    // The stored conversation replaces the running answer, and the gauge follows the new consumption
    await Promise.all([refreshAssistantConversation(), refreshAssistantStatus()])
    setPending(null)
    return !failure
  }, [])

  const reset = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setPending(null)
    setError(null)
    setFailedText(null)
  }, [])

  return { pending, isStreaming: pending !== null, error, failedText, send, reset }
}
