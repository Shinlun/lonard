import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { EntityManager } from '@mikro-orm/core'
import { User } from '../modules/auth/auth.entity'
import { tourIdSchema } from '../modules/auth/contracts/auth.contract'
import { Event, EventType } from '../modules/events/events.entity'
import { Member } from '../modules/members/members.entity'
import { Comment } from '../modules/posts/entities/comments.entity'
import { Post } from '../modules/posts/entities/posts.entity'
import { Reaction } from '../modules/reactions/entities/reactions.entity'
import { Relation } from '../modules/relations/relations.entity'
import { shiftDemoDates } from './demo-dates'
import { DemoSeeder } from './demo.seeder'

const DAY_MS = 24 * 60 * 60 * 1000

type Row = Record<string, unknown>

function loadRows(fileName: string): Map<string, Row> {
  const rows = JSON.parse(readFileSync(join(__dirname, 'demo-data', fileName), 'utf8')) as Row[]
  return new Map(rows.map(row => [row.id as string, row]))
}

/** Difference in ms between each restored date and its fixture. Checks that empty dates stay empty. */
function getOffsets(restored: Row[], fixtures: Map<string, Row>, fields: string[]): number[] {
  return restored.flatMap(row => fields.flatMap((field) => {
    const original = fixtures.get(row.id as string)?.[field] as string | null
    const date = row[field] as Date | null
    if (!original || !date) {
      expect(date).toBe(original)
      return []
    }
    return [date.getTime() - new Date(original).getTime()]
  }))
}

describe('demo seeder', () => {
  const create = jest.fn((_entity: unknown, data: object) => ({ ...data, medias: { add: jest.fn() }, guests: { add: jest.fn() } }))
  const getCreated = <T = Row>(entity: unknown) => create.mock.calls.filter(call => call[0] === entity).map(call => call[1] as T)
  let restoredFrom: number
  let restoredUntil: number

  beforeAll(async () => {
    const em = { create, flush: jest.fn().mockResolvedValue(undefined) }
    // Not `new`: the constructor takes the shared password once #65 is merged
    const seeder = Reflect.construct(DemoSeeder, ['shared-password']) as DemoSeeder
    restoredFrom = Date.now()
    await seeder.run(em as unknown as EntityManager)
    restoredUntil = Date.now()
  })

  it('publishes the most recent post on the day of the restore', () => {
    const latest = Math.max(...getCreated<Post>(Post).map(post => post.publishedAt?.getTime() ?? 0))

    expect([restoredFrom, restoredUntil].map(time => new Date(time).toISOString().slice(0, 10)))
      .toContain(new Date(latest).toISOString().slice(0, 10))
  })

  it('moves posts, comments, reactions and events by the same number of whole days', () => {
    const events = getCreated(Event).filter(event => event.type === EventType.EVENT)
    const offsets = [
      getOffsets(getCreated(Post), loadRows('posts.json'), ['publishedAt', 'createdAt', 'updatedAt']),
      getOffsets(getCreated(Comment), loadRows('comments.json'), ['createdAt', 'updatedAt']),
      getOffsets(getCreated(Reaction), loadRows('reactions.json'), ['createdAt', 'updatedAt']),
      getOffsets(events, loadRows('events.json'), ['startDate', 'endDate', 'createdAt']),
    ]

    for (const group of offsets) {
      expect(group.length).toBeGreaterThan(0)
    }
    const [offset, ...others] = new Set(offsets.flat())
    expect(others).toEqual([])
    expect(offset).not.toBe(0)
    expect(offset % DAY_MS).toBe(0)
  })

  it('keeps birth, death and relation dates, and the events that repeat them', () => {
    const familyEvents = getCreated(Event).filter(event => event.type !== EventType.EVENT)
    const offsets = [
      getOffsets(getCreated(Member), loadRows('members.json'), ['birthDate', 'deathDate']),
      getOffsets(getCreated(Relation), loadRows('relations.json'), ['startedAt', 'endedAt']),
      getOffsets(familyEvents, loadRows('events.json'), ['startDate', 'endDate']),
    ]

    for (const group of offsets) {
      expect(group.length).toBeGreaterThan(0)
      expect(new Set(group)).toEqual(new Set([0]))
    }
  })

  it('completes every tour for the admin account only', () => {
    const users = getCreated<User>(User)
    const admins = users.filter(user => user.role === 'admin')
    const others = users.filter(user => user.role !== 'admin')

    expect(admins.map(user => user.email)).toEqual(['admin@demo.lonard.fr'])
    expect(Object.keys(admins[0].completedTours).sort()).toEqual([...tourIdSchema.options].sort())
    expect(others.length).toBeGreaterThan(0)
    for (const user of others) {
      expect(user.completedTours).toEqual({})
    }
  })
})

describe('shiftDemoDates', () => {
  const post = { id: 'post', title: null, content: null, createdAt: '2026-05-16T08:00:00.000Z', updatedAt: null, authorId: null }
  const event = {
    id: 'event',
    title: 'Dinner',
    description: null,
    startDate: '2026-05-20T18:00:00.000Z',
    endDate: '2026-05-20T20:00:00.000Z',
    createdAt: '2026-05-10T08:00:00.000Z',
    allDay: false,
    type: EventType.EVENT,
    recurrence: { freq: 'WEEKLY', until: '2026-06-20T18:00:00.000Z' },
    public: true,
    createdById: 'member',
    relationId: null,
    postId: null,
  }

  it.each(['2026-12-27T00:00:00.000Z', '2026-12-27T23:59:59.999Z'])('reaches the same day when restored at %s', (now) => {
    const shifted = shiftDemoDates({
      posts: [{ ...post, publishedAt: '2026-05-16T21:18:59.481Z' }, { ...post, publishedAt: null, createdAt: '2026-07-01T08:00:00.000Z' }],
      comments: [],
      reactions: [],
      events: [event],
    }, new Date(now))

    // A draft created later does not count as the most recent post
    expect(shifted.posts.map(({ publishedAt }) => publishedAt)).toEqual(['2026-12-27T21:18:59.481Z', null])
    expect(shifted.events[0]).toMatchObject({
      startDate: '2026-12-31T18:00:00.000Z',
      endDate: '2026-12-31T20:00:00.000Z',
      recurrence: { freq: 'WEEKLY', until: '2027-01-31T18:00:00.000Z' },
    })
  })

  it('changes nothing without a published post', () => {
    const fixtures = { posts: [{ ...post, publishedAt: null }], comments: [], reactions: [], events: [event] }

    expect(shiftDemoDates(fixtures, new Date('2026-12-27T10:00:00.000Z'))).toEqual(fixtures)
  })
})
