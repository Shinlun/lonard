import type { BetaMessage, MessageCreateParamsNonStreaming } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import Anthropic from '@anthropic-ai/sdk'
import { Injectable } from '@nestjs/common'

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
 *
 * Every call creates its own SDK client with the key it is given: a client is never shared
 * between accounts, so one account's key cannot be used for another.
 */
@Injectable()
export class AssistantClaudeClient {
  /**
   * Streams one model call with `apiKey`: `onText` receives the text deltas, the promise the
   * complete message. If it fails once the message started (usage received), it throws an
   * `AssistantModelCallError`.
   */
  async streamMessage(request: AssistantModelRequest, apiKey: string | undefined, onText: (text: string) => void, signal: AbortSignal): Promise<BetaMessage> {
    const stream = this.createClient(apiKey).beta.messages.stream(request, { signal })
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

  /**
   * Checks a key with `GET /v1/models`, which is free. `false` when Anthropic refuses the key
   * (401 or 403); other failures (network, 5xx) are thrown.
   */
  async isApiKeyAccepted(apiKey: string): Promise<boolean> {
    try {
      await this.createClient(apiKey).models.list({ limit: 1 })
      return true
    }
    catch (error) {
      if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
        return false
      }
      throw error
    }
  }

  protected createClient(apiKey: string | undefined): Anthropic {
    return new Anthropic({ apiKey })
  }
}
