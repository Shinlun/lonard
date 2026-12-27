import { EventType } from '../modules/events/events.entity'
import { CommentFixture, EventFixture, PostFixture, ReactionFixture } from './demo-fixtures'

const DAY_MS = 24 * 60 * 60 * 1000

export interface DatedDemoFixtures {
  posts: PostFixture[]
  comments: CommentFixture[]
  reactions: ReactionFixture[]
  events: EventFixture[]
}

function getUtcDay(date: Date): number {
  return Math.floor(date.getTime() / DAY_MS)
}

/**
 * Moves posts, comments, reactions and events by the same number of whole days,
 * so that the most recent published post falls on the current day (UTC). The
 * order, the gaps and the times of day (UTC) do not change.
 *
 * Birthday and anniversary events stay in place: they repeat a birth or relation date.
 */
export function shiftDemoDates(fixtures: DatedDemoFixtures, now: Date): DatedDemoFixtures {
  const publicationTimes = fixtures.posts.flatMap(post => post.publishedAt ? [new Date(post.publishedAt).getTime()] : [])
  if (!publicationTimes.length) {
    return fixtures
  }

  const latestPublication = new Date(Math.max(...publicationTimes))
  const offset = (getUtcDay(now) - getUtcDay(latestPublication)) * DAY_MS
  const shift = (value: string) => new Date(new Date(value).getTime() + offset).toISOString()
  const shiftNullable = (value: string | null) => value ? shift(value) : null

  return {
    posts: fixtures.posts.map(post => ({
      ...post,
      publishedAt: shiftNullable(post.publishedAt),
      createdAt: shift(post.createdAt),
      updatedAt: shiftNullable(post.updatedAt),
    })),
    comments: fixtures.comments.map(comment => ({
      ...comment,
      createdAt: shift(comment.createdAt),
      updatedAt: shiftNullable(comment.updatedAt),
    })),
    reactions: fixtures.reactions.map(reaction => ({
      ...reaction,
      createdAt: shift(reaction.createdAt),
      updatedAt: shiftNullable(reaction.updatedAt),
    })),
    events: fixtures.events.map(event => event.type !== EventType.EVENT
      ? event
      : {
          ...event,
          startDate: shift(event.startDate),
          endDate: shift(event.endDate),
          createdAt: shift(event.createdAt),
          recurrence: typeof event.recurrence?.until === 'string'
            ? { ...event.recurrence, until: shift(event.recurrence.until) }
            : event.recurrence,
        }),
  }
}
