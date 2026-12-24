import type { AssistantStreamEventSchema } from '@lonestone/openapi-generator'
import { client, zAssistantStreamEventSchema } from '@lonestone/openapi-generator'

/** Why a message could not be sent: the HTTP status before the stream, or the network. */
export class AssistantSendError extends Error {
  constructor(readonly status: number | null) {
    super(`ASSISTANT_SEND_FAILED_${status ?? 'NETWORK'}`)
  }
}

/**
 * Sends a message and calls `onEvent` for each server-sent event of the answer. `fetch` and not
 * `EventSource`, which cannot send a POST; no automatic retry, which would send the message twice.
 * Unknown event types (added by later API versions) are ignored.
 */
export async function streamAssistantMessage(text: string, onEvent: (event: AssistantStreamEventSchema) => void, signal: AbortSignal): Promise<void> {
  let response: Response
  try {
    response = await fetch(`${client.getConfig().baseUrl ?? ''}/api/assistant/messages`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'Accept': 'text/event-stream' },
      body: JSON.stringify({ text }),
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
    throw new AssistantSendError(response.status)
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
