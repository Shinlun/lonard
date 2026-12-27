import type { AssistantStreamEventSchema } from '@lonestone/openapi-generator'

export type AssistantDestination = Extract<AssistantStreamEventSchema, { type: 'navigate' }>['destination']

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * The route of a destination sent by the assistant, or null for a destination this version does
 * not know (it is ignored). Only typed destinations: the assistant never sends a path.
 */
export function getDestinationPath(destination: AssistantDestination): string | null {
  const memberId = 'memberId' in destination && destination.memberId && UUID_PATTERN.test(destination.memberId) ? destination.memberId : null
  switch (destination.page) {
    case 'home': return '/'
    case 'timeline': return '/posts'
    case 'calendar': return '/calendar'
    case 'members': return '/members'
    case 'member': return memberId ? `/members/${memberId}` : null
    case 'genealogy': return memberId ? `/genealogy?${new URLSearchParams({ rootId: memberId })}` : '/genealogy'
    case 'settings': return '/settings'
    default: return null
  }
}
