import type { BetaMessage } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import Anthropic from '@anthropic-ai/sdk'
import { AssistantClaudeClient, AssistantModelCallError, AssistantModelRequest } from '../assistant-claude.client'

describe('assistantClaudeClient', () => {
  function clientWithStream(stream: { currentMessage?: BetaMessage, finalMessage: () => Promise<BetaMessage> }) {
    const client = new AssistantClaudeClient()
    const sdk = { beta: { messages: { stream: () => ({ on: jest.fn(), ...stream }) } } }
    Object.assign(client, { client: sdk })
    return client
  }
  const request = {} as AssistantModelRequest
  const signal = new AbortController().signal

  it('keeps the partial message when the stream fails after it started', async () => {
    const partial = { model: 'claude-sonnet-5-6', usage: { input_tokens: 1000, output_tokens: 20 } } as BetaMessage
    const abort = new Anthropic.APIUserAbortError()
    const client = clientWithStream({ currentMessage: partial, finalMessage: () => Promise.reject(abort) })

    const error = await client.streamMessage(request, jest.fn(), signal).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(AssistantModelCallError)
    expect(error).toMatchObject({ cause: abort, partialMessage: partial })
  })

  it('throws the error unchanged when no message was received', async () => {
    const abort = new Anthropic.APIUserAbortError()
    const client = clientWithStream({ finalMessage: () => Promise.reject(abort) })

    await expect(client.streamMessage(request, jest.fn(), signal)).rejects.toBe(abort)
  })
})
