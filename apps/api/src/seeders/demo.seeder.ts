import { EntityManager } from '@mikro-orm/core'
import { Seeder } from '@mikro-orm/seeder'
import { hashPassword } from 'better-auth/crypto'
import { Account, CompletedTours, Role, User } from '../modules/auth/auth.entity'
import { tourIdSchema } from '../modules/auth/contracts/auth.contract'
import { DemoLanguage } from '../modules/demo/contracts/demo.contract'
import { Event, EventType } from '../modules/events/events.entity'
import { Media, MediaType } from '../modules/media/media.entity'
import { Member, MemberGender } from '../modules/members/members.entity'
import { Comment } from '../modules/posts/entities/comments.entity'
import { Post } from '../modules/posts/entities/posts.entity'
import { Reaction, ReactionType } from '../modules/reactions/entities/reactions.entity'
import { Relation, RelationType } from '../modules/relations/relations.entity'
import { shiftDemoDates } from './demo-dates'
import {
  CommentFixture,
  DemoUserFixture,
  EventFixture,
  EventGuestFixture,
  loadDemoFixture,
  LocalizedText,
  MediaFixture,
  MemberFixture,
  PostFixture,
  PostMediaFixture,
  ReactionFixture,
  RelationFixture,
} from './demo-fixtures'

/** The admin takes the screenshots: no tour must cover them. The other accounts still show the tours. */
function getCompletedTours(role: Role, now: Date): CompletedTours {
  if (role !== Role.ADMIN) {
    return {}
  }
  return Object.fromEntries(tourIdSchema.options.map(tourId => [tourId, now.toISOString()]))
}

function toDate(value: string | null): Date | null {
  return value ? new Date(value) : null
}

/**
 * Restores the frozen demo dataset from the committed JSON fixtures under
 * `demo-data/`. Entities are inserted with their original IDs so all foreign
 * keys stay consistent, and media rows reference objects of the demo bucket. The
 * texts and the interface of the accounts are in the given language. Auth accounts are recreated with a shared password
 * so the demo stays loginable. The dates of the content are moved to end on the
 * day of the restore (see `shiftDemoDates`). Intended to run against an empty
 * schema (the restore endpoint truncates first).
 */
export class DemoSeeder extends Seeder {
  constructor(
    private readonly sharedPassword: string,
    private readonly language: DemoLanguage,
  ) {
    super()
  }

  private localize(text: LocalizedText | string): string {
    return typeof text === 'string' ? text : text[this.language]
  }

  async run(em: EntityManager): Promise<void> {
    const hashedPassword = await hashPassword(this.sharedPassword)

    const memberFixtures = loadDemoFixture<MemberFixture>('members.json')
    const mediaFixtures = loadDemoFixture<MediaFixture>('media.json')
    const relationFixtures = loadDemoFixture<RelationFixture>('relations.json')
    const postMediaFixtures = loadDemoFixture<PostMediaFixture>('post-medias.json')
    const guestFixtures = loadDemoFixture<EventGuestFixture>('event-guests.json')
    const userFixtures = loadDemoFixture<DemoUserFixture>('demo-users.json')

    const now = new Date()
    const {
      posts: postFixtures,
      comments: commentFixtures,
      reactions: reactionFixtures,
      events: eventFixtures,
    } = shiftDemoDates({
      posts: loadDemoFixture<PostFixture>('posts.json'),
      comments: loadDemoFixture<CommentFixture>('comments.json'),
      reactions: loadDemoFixture<ReactionFixture>('reactions.json'),
      events: loadDemoFixture<EventFixture>('events.json'),
    }, now)

    // --- Auth users first (members reference an admin as createdBy) ---
    const usersByEmail = new Map<string, User>()
    let adminUser: User | null = null
    for (const fixture of userFixtures) {
      const role = fixture.role === 'admin' ? Role.ADMIN : Role.USER
      const user = em.create(User, {
        name: fixture.name,
        email: fixture.email.toLowerCase(),
        emailVerified: true,
        passwordModified: true,
        banned: false,
        banReason: null,
        banExpires: null,
        role,
        completedTours: getCompletedTours(role, now),
        uiPreferences: { theme: 'dark', language: this.language, primaryColor: 'emerald' },
        emailPreferences: { newContent: true, eventsReminders: true, recaps: true },
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      em.create(Account, {
        user,
        providerId: 'credential',
        accountId: crypto.randomUUID(),
        password: hashedPassword,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      usersByEmail.set(fixture.email.toLowerCase(), user)
      if (!adminUser && user.role === Role.ADMIN) {
        adminUser = user
      }
    }
    // Ensure there is always an admin to own members and log in with.
    if (!adminUser) {
      adminUser = em.create(User, {
        name: 'Demo Admin',
        email: 'admin@demo.lonard.fr',
        emailVerified: true,
        passwordModified: true,
        banned: false,
        banReason: null,
        banExpires: null,
        role: Role.ADMIN,
        completedTours: getCompletedTours(Role.ADMIN, now),
        uiPreferences: { theme: 'dark', language: this.language, primaryColor: 'emerald' },
        emailPreferences: { newContent: true, eventsReminders: true, recaps: true },
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      em.create(Account, {
        user: adminUser,
        providerId: 'credential',
        accountId: crypto.randomUUID(),
        password: hashedPassword,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    }
    await em.flush()

    // --- Members (createdBy = admin) ---
    const memberMap = new Map<string, Member>()
    for (const fixture of memberFixtures) {
      const member = em.create(Member, {
        id: fixture.id,
        firstName: fixture.firstName,
        lastName: fixture.lastName,
        birthName: fixture.birthName,
        nickname: fixture.nickname,
        birthDate: toDate(fixture.birthDate),
        deathDate: toDate(fixture.deathDate),
        gender: fixture.gender as MemberGender,
        email: fixture.email,
        address: fixture.address,
        city: fixture.city,
        zip: fixture.zip,
        country: fixture.country,
        phoneNumber: fixture.phoneNumber,
        createdBy: adminUser,
        createdAt: new Date(fixture.createdAt),
        updatedAt: new Date(fixture.updatedAt),
      })
      memberMap.set(fixture.id, member)
    }
    await em.flush()

    // --- Media (uploadedBy) then link member avatars ---
    const mediaMap = new Map<string, Media>()
    for (const fixture of mediaFixtures) {
      const media = em.create(Media, {
        id: fixture.id,
        type: fixture.type as MediaType,
        bucketName: fixture.bucketName,
        fileName: fixture.fileName,
        thumbnailFileName: fixture.thumbnailFileName,
        mediumFileName: fixture.mediumFileName,
        width: fixture.width,
        height: fixture.height,
        uploadedBy: fixture.uploadedById ? memberMap.get(fixture.uploadedById) ?? null : null,
        createdAt: new Date(fixture.createdAt),
        updatedAt: new Date(fixture.updatedAt),
      })
      mediaMap.set(fixture.id, media)
    }
    for (const fixture of memberFixtures) {
      if (fixture.avatarMediaId) {
        const member = memberMap.get(fixture.id)
        const media = mediaMap.get(fixture.avatarMediaId)
        if (member && media) {
          member.avatar = media
        }
      }
    }
    await em.flush()

    // --- Relations ---
    const relationMap = new Map<string, Relation>()
    for (const fixture of relationFixtures) {
      const member1 = memberMap.get(fixture.member1Id)
      const member2 = memberMap.get(fixture.member2Id)
      if (!member1 || !member2) {
        continue
      }
      const relation = em.create(Relation, {
        id: fixture.id,
        type: fixture.type as RelationType,
        member1,
        member2,
        startedAt: toDate(fixture.startedAt),
        endedAt: toDate(fixture.endedAt),
        createdAt: new Date(fixture.createdAt),
        updatedAt: new Date(fixture.updatedAt),
      })
      relationMap.set(fixture.id, relation)
    }
    await em.flush()

    // --- Posts ---
    const postMap = new Map<string, Post>()
    for (const fixture of postFixtures) {
      const post = em.create(Post, {
        id: fixture.id,
        title: fixture.title && this.localize(fixture.title),
        content: fixture.content && this.localize(fixture.content),
        publishedAt: toDate(fixture.publishedAt),
        author: fixture.authorId ? memberMap.get(fixture.authorId) ?? null : null,
        createdAt: new Date(fixture.createdAt),
        updatedAt: toDate(fixture.updatedAt),
      })
      postMap.set(fixture.id, post)
    }
    await em.flush()

    // --- Post medias (join) ---
    for (const fixture of postMediaFixtures) {
      const post = postMap.get(fixture.postId)
      const media = mediaMap.get(fixture.mediaId)
      if (post && media) {
        post.medias.add(media)
      }
    }
    await em.flush()

    // --- Comments ---
    const commentMap = new Map<string, Comment>()
    for (const fixture of commentFixtures) {
      const post = postMap.get(fixture.postId)
      if (!post) {
        continue
      }
      const comment = em.create(Comment, {
        id: fixture.id,
        content: this.localize(fixture.content),
        post,
        author: fixture.authorId ? memberMap.get(fixture.authorId) ?? null : null,
        createdAt: new Date(fixture.createdAt),
        updatedAt: toDate(fixture.updatedAt),
      })
      commentMap.set(fixture.id, comment)
    }
    await em.flush()

    // --- Reactions ---
    for (const fixture of reactionFixtures) {
      const member = memberMap.get(fixture.memberId)
      const post = fixture.postId ? postMap.get(fixture.postId) ?? null : null
      const comment = fixture.commentId ? commentMap.get(fixture.commentId) ?? null : null
      if (!member || (!post && !comment)) {
        continue
      }
      em.create(Reaction, {
        id: fixture.id,
        type: fixture.type as ReactionType,
        member,
        post,
        comment,
        createdAt: new Date(fixture.createdAt),
        updatedAt: toDate(fixture.updatedAt),
      })
    }
    await em.flush()

    // --- Events + guests ---
    const guestsByEvent = new Map<string, string[]>()
    for (const link of guestFixtures) {
      const list = guestsByEvent.get(link.eventId) ?? []
      list.push(link.memberId)
      guestsByEvent.set(link.eventId, list)
    }
    for (const fixture of eventFixtures) {
      const createdBy = memberMap.get(fixture.createdById)
      if (!createdBy) {
        continue
      }
      const event = em.create(Event, {
        id: fixture.id,
        title: this.localize(fixture.title),
        description: fixture.description && this.localize(fixture.description),
        startDate: new Date(fixture.startDate),
        endDate: new Date(fixture.endDate),
        allDay: fixture.allDay,
        type: fixture.type as EventType,
        recurrence: fixture.recurrence as Event['recurrence'],
        public: fixture.public,
        createdBy,
        relation: fixture.relationId ? relationMap.get(fixture.relationId) ?? null : null,
        post: fixture.postId ? postMap.get(fixture.postId) ?? null : null,
        createdAt: new Date(fixture.createdAt),
      })
      for (const memberId of guestsByEvent.get(fixture.id) ?? []) {
        const guest = memberMap.get(memberId)
        if (guest) {
          event.guests.add(guest)
        }
      }
    }
    await em.flush()

    // --- Link demo login accounts to their members ---
    for (const fixture of userFixtures) {
      if (!fixture.memberId) {
        continue
      }
      const user = usersByEmail.get(fixture.email.toLowerCase())
      const member = memberMap.get(fixture.memberId)
      if (user && member) {
        user.member = member
      }
    }
    await em.flush()
  }
}
