import type { AssistantStreamEventSchema } from '@lonestone/openapi-generator'
import { client, zAssistantStreamEventSchema } from '@lonestone/openapi-generator'

/** Why a request could not start: the HTTP status and error code before the stream, or the network. */
export class AssistantSendError extends Error {
  constructor(readonly status: number | null, readonly code: string | null = null) {
    super(`ASSISTANT_SEND_FAILED_${status ?? 'NETWORK'}`)
  }
}

/**
 * Sends a message and calls `onEvent` for each server-sent event of the answer. `fetch` and not
 * `EventSource`, which cannot send a POST; no automatic retry, which would send the message twice.
 * Unknown event types (added by later API versions) are ignored.
 */
export function streamAssistantMessage(text: string, onEvent: (event: AssistantStreamEventSchema) => void, signal: AbortSignal): Promise<void> {
  return streamAssistant('/api/assistant/messages', { text }, onEvent, signal)
}

/** Confirms an action card: an `action` event with its final state, then the assistant's answer. */
export function streamAssistantConfirmation(actionId: string, onEvent: (event: AssistantStreamEventSchema) => void, signal: AbortSignal): Promise<void> {
  return streamAssistant(`/api/assistant/actions/${encodeURIComponent(actionId)}/confirm`, undefined, onEvent, signal)
}

async function streamAssistant(path: string, body: object | undefined, onEvent: (event: AssistantStreamEventSchema) => void, signal: AbortSignal): Promise<void> {
  let response: Response
  try {
    response = await fetch(`${client.getConfig().baseUrl ?? ''}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), Accept: 'text/event-stream' },
      body: body ? JSON.stringify(body) : undefined,
      signal,
    })
  }
  catch (error) {
    if (signal.aborted) {
      throw error
    }
    throw new AssistantSendError(null)
  }
  if (!response.ok || !response.body) {
    throw new AssistantSendError(response.status, await readErrorCode(response))
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) {
      break
    }
    buffer += value.replace(/\r\n?/g, '\n')
    let separator = buffer.indexOf('\n\n')
    while (separator !== -1) {
      handleBlock(buffer.slice(0, separator), onEvent)
      buffer = buffer.slice(separator + 2)
      separator = buffer.indexOf('\n\n')
    }
  }
  handleBlock(buffer, onEvent)
}

function handleBlock(block: string, onEvent: (event: AssistantStreamEventSchema) => void) {
  const data = block
    .split('\n')
    .filter(line => line.startsWith('data:'))
    .map(line => line.slice(5).replace(/^ /, ''))
    .join('\n')
  if (!data) {
    return
  }
  try {
    const parsed = zAssistantStreamEventSchema.safeParse(JSON.parse(data))
    if (parsed.success) {
      onEvent(parsed.data)
    }
  }
  catch {
    // Not JSON: ignored like an unknown event
  }
}

/** The `message` of a Nest error response, for example `ASSISTANT_ACTION_EXPIRED`. */
async function readErrorCode(response: Response): Promise<string | null> {
  try {
    const body: unknown = await response.json()
    return body && typeof body === 'object' && 'message' in body && typeof body.message === 'string' ? body.message : null
  }
  catch {
    return null
  }
}
