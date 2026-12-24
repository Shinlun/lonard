import type { BetaMessage, MessageCreateParamsNonStreaming } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import Anthropic from '@anthropic-ai/sdk'
import { Injectable } from '@nestjs/common'
import { getAssistantApiKey } from './assistant-api-key'

export type AssistantModelRequest = Omit<MessageCreateParamsNonStreaming, 'stream'>

/**
 * A model call that failed (or was cancelled) after the stream started. `partialMessage` is
 * the message received so far, with its usage: the call is billed even though it did not end.
 */
export class AssistantModelCallError extends Error {
  constructor(override readonly cause: unknown, readonly partialMessage: BetaMessage) {
    super('Assistant model call failed mid-stream', { cause })
  }
}

/**
 * The only Claude client of the assistant. Tests replace it, so CI never calls Claude.
 * The SDK retries transient errors (429, 5xx, connection) itself.
 */
@Injectable()
export class AssistantClaudeClient {
  private client?: Anthropic

  /**
   * Streams one model call: `onText` receives the text deltas, the promise the complete message.
   * If it fails once the message started (usage received), it throws an `AssistantModelCallError`.
   */
  async streamMessage(request: AssistantModelRequest, onText: (text: string) => void, signal: AbortSignal): Promise<BetaMessage> {
    const stream = this.getClient().beta.messages.stream(request, { signal })
    stream.on('text', onText)
    try {
      return await stream.finalMessage()
    }
    catch (error) {
      // The snapshot holds the usage of `message_start`, updated by each `message_delta`
      const partial = stream.currentMessage
      throw partial ? new AssistantModelCallError(error, partial) : error
    }
  }

  private getClient(): Anthropic {
    // Created on first use, with the key read from its single place
    this.client ??= new Anthropic({ apiKey: getAssistantApiKey() })
    return this.client
  }
}
