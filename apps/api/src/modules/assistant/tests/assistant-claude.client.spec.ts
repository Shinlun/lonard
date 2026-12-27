import type { BetaMessage } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import Anthropic from '@anthropic-ai/sdk'
import { AssistantClaudeClient, AssistantModelCallError, AssistantModelRequest } from '../assistant-claude.client'

describe('assistantClaudeClient', () => {
  /** Replaces the SDK client; returns the keys each created client got */
  function withSdk(client: AssistantClaudeClient, sdk: object): (string | undefined)[] {
    const keys: (string | undefined)[] = []
    Object.assign(client, { createClient: (apiKey: string | undefined) => {
      keys.push(apiKey)
      return sdk
    } })
    return keys
  }
  function clientWithStream(stream: { currentMessage?: BetaMessage, finalMessage: () => Promise<BetaMessage> }) {
    const client = new AssistantClaudeClient()
    const keys = withSdk(client, { beta: { messages: { stream: () => ({ on: jest.fn(), ...stream }) } } })
    return { client, keys }
  }
  const request = {} as AssistantModelRequest
  const signal = new AbortController().signal
  const message = { model: 'claude-sonnet-5-6', usage: { input_tokens: 1000, output_tokens: 20 } } as BetaMessage

  it('creates a client with the given key for each call, never sharing one', async () => {
    const { client, keys } = clientWithStream({ finalMessage: async () => message })
    await client.streamMessage(request, 'sk-ant-api03-alice', jest.fn(), signal)
    await client.streamMessage(request, 'sk-ant-api03-bob', jest.fn(), signal)
    expect(keys).toEqual(['sk-ant-api03-alice', 'sk-ant-api03-bob'])
  })

  it('keeps the partial message when the stream fails after it started', async () => {
    const abort = new Anthropic.APIUserAbortError()
    const { client } = clientWithStream({ currentMessage: message, finalMessage: () => Promise.reject(abort) })

    const error = await client.streamMessage(request, 'key', jest.fn(), signal).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(AssistantModelCallError)
    expect(error).toMatchObject({ cause: abort, partialMessage: message })
  })

  it('throws the error unchanged when no message was received', async () => {
    const abort = new Anthropic.APIUserAbortError()
    const { client } = clientWithStream({ finalMessage: () => Promise.reject(abort) })

    await expect(client.streamMessage(request, 'key', jest.fn(), signal)).rejects.toBe(abort)
  })

  describe('isApiKeyAccepted', () => {
    function clientWithModels(list: () => Promise<unknown>) {
      const client = new AssistantClaudeClient()
      const keys = withSdk(client, { models: { list } })
      return { client, keys }
    }
    const apiError = (status: number, type: string) => Anthropic.APIError.generate(status, { type: 'error', error: { type, message: 'x' } }, undefined, new Headers())

    it('lists the models with the key', async () => {
      const list = jest.fn().mockResolvedValue({ data: [] })
      const { client, keys } = clientWithModels(list)
      expect(await client.isApiKeyAccepted('sk-ant-api03-key')).toBe(true)
      expect(keys).toEqual(['sk-ant-api03-key'])
      expect(list).toHaveBeenCalledWith({ limit: 1 })
    })

    it('is false when Anthropic refuses the key', async () => {
      expect(await clientWithModels(() => Promise.reject(apiError(401, 'authentication_error'))).client.isApiKeyAccepted('k')).toBe(false)
      expect(await clientWithModels(() => Promise.reject(apiError(403, 'permission_error'))).client.isApiKeyAccepted('k')).toBe(false)
    })

    it('throws other failures', async () => {
      const error = apiError(500, 'api_error')
      await expect(clientWithModels(() => Promise.reject(error)).client.isApiKeyAccepted('k')).rejects.toBe(error)
    })
  })
})
