import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { EntityManager } from '@mikro-orm/core'
import { User } from '../modules/auth/auth.entity'
import { tourIdSchema } from '../modules/auth/contracts/auth.contract'
import { demoLanguageSchema } from '../modules/demo/contracts/demo.contract'
import { Event, EventType } from '../modules/events/events.entity'
import { Member } from '../modules/members/members.entity'
import { Comment } from '../modules/posts/entities/comments.entity'
import { Post } from '../modules/posts/entities/posts.entity'
import { Reaction } from '../modules/reactions/entities/reactions.entity'
import { Relation } from '../modules/relations/relations.entity'
import { shiftDemoDates } from './demo-dates'
import { CommentFixture, EventFixture, getDemoPhotos, loadDemoFixture, LocalizedText, PostFixture, ReactionFixture } from './demo-fixtures'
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
    const seeder = new DemoSeeder('shared-password', 'fr')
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

describe('demo fixtures', () => {
  const load = (name: string) => loadDemoFixture<Row>(`${name}.json`)
  const localizedFields = [['posts', 'title'], ['posts', 'content'], ['comments', 'content'], ['events', 'title'], ['events', 'description']]

  it('has no reference to a missing row', () => {
    const references = [
      ['members', 'avatarMediaId', 'media'],
      ['media', 'uploadedById', 'members'],
      ['relations', 'member1Id', 'members'],
      ['relations', 'member2Id', 'members'],
      ['posts', 'authorId', 'members'],
      ['post-medias', 'postId', 'posts'],
      ['post-medias', 'mediaId', 'media'],
      ['comments', 'postId', 'posts'],
      ['comments', 'authorId', 'members'],
      ['reactions', 'postId', 'posts'],
      ['reactions', 'commentId', 'comments'],
      ['reactions', 'memberId', 'members'],
      ['events', 'createdById', 'members'],
      ['events', 'relationId', 'relations'],
      ['events', 'postId', 'posts'],
      ['event-guests', 'eventId', 'events'],
      ['event-guests', 'memberId', 'members'],
      ['demo-users', 'memberId', 'members'],
    ]
    const missing = references.flatMap(([source, field, target]) => {
      const ids = new Set(load(target).map(row => row.id))
      return load(source).filter(row => row[field] && !ids.has(row[field])).map(row => `${source}.${field}: ${row[field]}`)
    })

    expect(missing).toEqual([])
  })

  it('links to existing members in the texts', () => {
    const memberIds = new Set(load('members').map(row => row.id))
    const linkedIds = [...JSON.stringify([load('posts'), load('comments')]).matchAll(/\/members\/([^)]+)\)/g)].map(match => match[1])

    expect(linkedIds.length).toBeGreaterThan(0)
    expect(linkedIds.filter(id => !memberIds.has(id))).toEqual([])
  })

  it('has every text in the three languages', () => {
    const texts = localizedFields.flatMap(([name, field]) => load(name)
      .filter(row => row[field] && row.type !== EventType.BIRTHDAY)
      .map(row => row[field] as LocalizedText))

    expect(texts.length).toBeGreaterThan(0)
    for (const text of texts) {
      expect(Object.keys(text).sort()).toEqual([...demoLanguageSchema.options].sort())
      expect(Object.values(text).every(value => value.trim().length > 0)).toBe(true)
    }
  })

  it('uses every photo, and has the file of each photo that is not an avatar', () => {
    const avatarIds = new Set(load('members').map(row => row.avatarMediaId))
    const photoIds = load('media').filter(row => !avatarIds.has(row.id)).map(row => row.id)

    expect(new Set(load('post-medias').map(row => row.mediaId))).toEqual(new Set(photoIds))
    expect(getDemoPhotos().map(({ media }) => media.id)).toEqual(photoIds)
  })

  it.each(['2027-01-01T00:30:00.000Z', '2026-12-27T12:00:00.000Z', '2027-02-28T23:30:00.000Z'])('has recent posts, and three public events in the next 14 days, when restored at %s', (date) => {
    const now = new Date(date)
    const { posts, comments, reactions, events } = shiftDemoDates({
      posts: loadDemoFixture<PostFixture>('posts.json'),
      comments: loadDemoFixture<CommentFixture>('comments.json'),
      reactions: loadDemoFixture<ReactionFixture>('reactions.json'),
      events: loadDemoFixture<EventFixture>('events.json'),
    }, now)
    const daysFromNow = (value: string | null) => (new Date(value ?? 0).getTime() - now.getTime()) / DAY_MS
    const upcomingEvents = events.filter(event => event.type === EventType.EVENT && event.public
      && daysFromNow(event.startDate) > 0 && daysFromNow(event.startDate) <= 14)

    expect(upcomingEvents.length).toBeGreaterThanOrEqual(3)
    expect(posts.filter(post => daysFromNow(post.publishedAt) > -7).length).toBeGreaterThanOrEqual(5)
    expect([...posts, ...comments, ...reactions].filter(row => daysFromNow(row.createdAt) > 0)).toEqual([])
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
