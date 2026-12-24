import type { BetaMessage, MessageCreateParamsNonStreaming } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import Anthropic from '@anthropic-ai/sdk'
import { Injectable } from '@nestjs/common'
import { getAssistantApiKey } from './assistant-api-key'

export type AssistantModelRequest = Omit<MessageCreateParamsNonStreaming, 'stream'>

/**
 * The only Claude client of the assistant. Tests replace it, so CI never calls Claude.
 * The SDK retries transient errors (429, 5xx, connection) itself.
 */
@Injectable()
export class AssistantClaudeClient {
  private client?: Anthropic

  /** Streams one model call: `onText` receives the text deltas, the promise the complete message. */
  async streamMessage(request: AssistantModelRequest, onText: (text: string) => void, signal: AbortSignal): Promise<BetaMessage> {
    const stream = this.getClient().beta.messages.stream(request, { signal })
    stream.on('text', onText)
    return stream.finalMessage()
  }

  private getClient(): Anthropic {
    // Created on first use, with the key read from its single place
    this.client ??= new Anthropic({ apiKey: getAssistantApiKey() })
    return this.client
  }
}
