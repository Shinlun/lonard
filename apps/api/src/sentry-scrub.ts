import type { Breadcrumb, Event } from '@sentry/node'

const ANTHROPIC_KEY_PATTERN = /sk-ant-[\w-]+/g
const REDACTED = '[redacted]'
/** Routes whose request body holds a secret: never sent to Sentry */
const SECRET_BODY_ROUTES = ['/assistant/api-key']

function scrubValue<T>(value: T, seen: WeakSet<object>): T {
  if (typeof value === 'string') {
    return value.replace(ANTHROPIC_KEY_PATTERN, REDACTED) as T
  }
  if (value && typeof value === 'object') {
    if (seen.has(value)) {
      return value
    }
    seen.add(value)
    for (const key of Object.keys(value)) {
      const record = value as Record<string, unknown>
      record[key] = scrubValue(record[key], seen)
    }
  }
  return value
}

/** Replaces any Anthropic key (`sk-ant-...`) found in a Sentry event or breadcrumb, in place. */
export function scrubAnthropicKeys<T extends Event | Breadcrumb>(event: T): T {
  if ('request' in event && event.request?.url && SECRET_BODY_ROUTES.some(route => event.request?.url?.includes(route))) {
    delete event.request.data
  }
  return scrubValue(event, new WeakSet())
}
