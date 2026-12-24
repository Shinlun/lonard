import type { Event } from '@sentry/node'
import { scrubAnthropicKeys } from './sentry-scrub'

const KEY = 'sk-ant-api03-AbC_d-1234'

describe('scrubAnthropicKeys', () => {
  it('removes the body of the key route and any key found in the event', () => {
    const event: Event = {
      message: `failed with ${KEY}`,
      request: { url: 'https://lonard.test/api/assistant/api-key', method: 'PUT', data: { apiKey: 'not-even-a-valid-key' } },
      exception: { values: [{ type: 'Error', value: `bad ${KEY} here` }] },
      extra: { nested: [{ key: KEY }] },
    }
    const scrubbed = JSON.stringify(scrubAnthropicKeys(event))
    expect(scrubbed).not.toContain('sk-ant')
    expect(scrubbed).not.toContain('not-even-a-valid-key')
    expect(scrubbed).toContain('[redacted]')
  })

  it('keeps the body of other routes, without keys', () => {
    const event = scrubAnthropicKeys({ request: { url: 'https://lonard.test/api/posts', data: { text: `hello ${KEY}` } } })
    expect(event.request?.data).toEqual({ text: 'hello [redacted]' })
  })

  it('scrubs breadcrumbs', () => {
    expect(scrubAnthropicKeys({ message: KEY, data: { url: '/x' } })).toEqual({ message: '[redacted]', data: { url: '/x' } })
  })
})
