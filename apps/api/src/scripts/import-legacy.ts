/* eslint-disable no-console */

/**
 * One-off, idempotent importer for the legacy Lonard database.
 *
 * Reads the legacy schema from a restored throwaway Postgres database (see
 * restore-legacy-db.sh) and maps it onto the new MikroORM model, merging and
 * deduping against the already-seeded family. Recovered original JPEGs are
 * re-uploaded to MinIO.
 *
 * Idempotency: every imported entity carries a `legacyId` pointing at its
 * source row. Each phase looks up the target by `legacyId` first and updates
 * it instead of inserting a duplicate, so the script is safe to re-run.
 *
 * Run with: pnpm --filter @lonestone/api import:legacy
 * (requires the legacy DB restored and `docker compose up db minio`).
 */

import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import process from 'node:process'
import { MikroORM } from '@mikro-orm/postgresql'
import * as Minio from 'minio'
import { NodeHtmlMarkdown } from 'node-html-markdown'
import { Client } from 'pg'
import { config } from '../config/env.config'
import createMikroOrmOptions from '../config/mikro-orm.config'
import { User } from '../modules/auth/auth.entity'
import { Event, EventType } from '../modules/events/events.entity'
import { Media, MediaType } from '../modules/media/media.entity'
import { Member, MemberGender } from '../modules/members/members.entity'
import { Comment } from '../modules/posts/entities/comments.entity'
import { Post } from '../modules/posts/entities/posts.entity'
import { Relation, RelationType } from '../modules/relations/relations.entity'

const LEGACY_DB_NAME = process.env.LEGACY_DB_NAME ?? 'lonard_legacy'
const STORAGE_DIR = process.env.LEGACY_STORAGE_DIR ?? join(process.cwd(), '..', '..', 'storage')
const SKIP_EVENT_TYPES = new Set(['member_birth'])
// Auth user that becomes `createdBy` of every member (overridable for other envs).
const CREATED_BY_USER_ID = process.env.LEGACY_CREATED_BY_USER_ID ?? '222e879e-1c7f-475e-9ae8-49c92159cf97'

const htmlMarkdown = new NodeHtmlMarkdown()

interface LegacyUser {
  id: string
  image_id: string | null
  firstname: string | null
  lastname: string | null
  email: string
  dob: Date | null
  dop: Date | null
  sex: 'M' | 'F' | 'O' | null
  address: string | null
  zipcode: string | null
  city: string | null
  country: string | null
  maiden_name: string | null
  created_at: Date
  updated_at: Date
  deleted_at: Date | null
}

interface LegacyImage { id: string, url: string, created_at: Date }
interface LegacyEvent {
  id: string
  author_id: string | null
  type: string
  title: string
  body: string | null
  begin_at: Date
  end_at: Date
  created_at: Date
  updated_at: Date
  deleted_at: Date | null
}
interface LegacyComment {
  id: string
  author_id: string
  event_id: string
  body: string
  created_at: Date
  updated_at: Date
  deleted_at: Date | null
}
interface LegacyRelationship {
  id: string
  user1_id: string
  user2_id: string
  relationship: 'parent' | 'spouse' | 'partner'
  date: Date | null
}

/** Trims a legacy string and converts empty/whitespace values to null. */
function clean(value: string | null | undefined): string | null {
  if (value == null) {
    return null
  }
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

/** Builds a fuzzy match key for a person, ignoring case and numeric suffixes. */
function nameKey(first: string | null, last: string | null): string {
  const normalize = (part: string | null): string =>
    (part ?? '').toLowerCase().replace(/\d+/g, '').replace(/\s+/g, ' ').trim()
  return `${normalize(first)}|${normalize(last)}`
}

/**
 * Legacy firstnames sometimes pack a nickname, e.g. "Nana / Margaret".
 * Returns the firstname and optional nickname split out of that field.
 */
function parseLegacyName(rawFirstname: string | null): { firstName: string | null, nickname: string | null } {
  const parts = (rawFirstname ?? '').split('/').map(p => p.trim()).filter(Boolean)
  if (parts.length >= 2) {
    return { nickname: parts[0], firstName: parts.slice(1).join(' ') }
  }
  return { firstName: clean(rawFirstname), nickname: null }
}

/** Converts legacy HTML bodies to Markdown, returning null for empty content. */
function htmlToMarkdown(html: string | null): string | null {
  const trimmed = clean(html)
  if (!trimmed) {
    return null
  }
  const markdown = htmlMarkdown.translate(trimmed)
  // Some legacy bodies contain multiply-encoded tags (e.g. junk text inside an
  // <iframe>), which survive conversion as literal "&lt;/p&gt;" text. Strip any
  // such leftover encoded tags. Genuine escaped text (e.g. "5 < 10") is already
  // decoded by the converter, so this only matches encoded-tag artifacts.
  const cleaned = markdown.replace(/&lt;\/?\s*[a-z][a-z0-9]*\b[^&]*?&gt;/gi, '')
  return clean(cleaned)
}

function mapGender(sex: LegacyUser['sex']): MemberGender {
  switch (sex) {
    case 'M': return MemberGender.MALE
    case 'F': return MemberGender.FEMALE
    case 'O': return MemberGender.OTHER
    default: return MemberGender.UNKNOWN
  }
}

function mapRelationType(relationship: LegacyRelationship['relationship']): RelationType {
  switch (relationship) {
    case 'parent': return RelationType.PARENT
    case 'spouse': return RelationType.SPOUSE
    case 'partner': return RelationType.PARTNER
  }
}

function sha1(value: string): string {
  return createHash('sha1').update(value).digest('hex')
}

/** Symmetric key so a member pair is deduped regardless of relation direction. */
function pairKey(a: string, b: string): string {
  return [a, b].sort().join('|')
}

async function main(): Promise<void> {
  const legacy = new Client({
    host: config.database.host,
    port: config.database.port,
    user: config.database.user,
    password: config.database.password,
    database: LEGACY_DB_NAME,
  })
  await legacy.connect()

  const minio = new Minio.Client({
    endPoint: config.storage.endpoint,
    port: config.storage.port,
    useSSL: false,
    accessKey: config.storage.accessKey,
    secretKey: config.storage.secretKey,
    region: config.storage.region,
  })
  if (!(await minio.bucketExists(config.storage.bucket))) {
    await minio.makeBucket(config.storage.bucket, config.storage.region)
  }

  const orm = await MikroORM.init(createMikroOrmOptions())
  const em = orm.em.fork()

  const stats = {
    membersCreated: 0,
    membersMerged: 0,
    media: 0,
    mediaMissing: 0,
    avatars: 0,
    birthdayEvents: 0,
    posts: 0,
    comments: 0,
    relations: 0,
    relationsSkipped: 0,
  }

  try {
    // ---------------------------------------------------------------------
    // Phase 1 - members (merge + dedupe), build legacy user id -> member map
    // ---------------------------------------------------------------------
    const { rows: legacyUsers } = await legacy.query<LegacyUser>(
      'SELECT * FROM public.users WHERE deleted_at IS NULL',
    )
    const existingMembers = await em.find(Member, {})
    const byName = new Map<string, Member>()
    const byEmail = new Map<string, Member>()
    const indexMember = (member: Member): void => {
      byName.set(nameKey(member.firstName, member.lastName), member)
      // Index nicknames too, since legacy firstnames may be "Nickname / Firstname".
      if (member.nickname) {
        byName.set(nameKey(member.nickname, member.lastName), member)
      }
      if (member.email) {
        byEmail.set(member.email.toLowerCase(), member)
      }
    }
    existingMembers.forEach(indexMember)

    // Resolve the auth user that will own every member as `createdBy`.
    const createdByUser = await em.findOne(User, { id: CREATED_BY_USER_ID })
    if (!createdByUser) {
      console.warn(`  ! createdBy user ${CREATED_BY_USER_ID} not found; leaving member.createdBy unset`)
    }

    const userIdToMember = new Map<string, Member>()
    for (const user of legacyUsers) {
      const { firstName, nickname } = parseLegacyName(user.firstname)
      const isFree = (candidate?: Member): candidate is Member =>
        !!candidate && (candidate.legacyId == null || candidate.legacyId === user.id)

      // Candidate name keys: the parsed firstname plus the raw and nickname tokens.
      const candidateKeys = [
        nameKey(firstName, user.lastname),
        nameKey(user.firstname, user.lastname),
        ...(nickname ? [nameKey(nickname, user.lastname)] : []),
      ]
      const byLegacy = existingMembers.find(m => m.legacyId === user.id)
      const emailMatch = user.email ? byEmail.get(user.email.toLowerCase()) : undefined
      const nameMatch = candidateKeys.map(key => byName.get(key)).find(isFree)
      const match = byLegacy ?? (isFree(emailMatch) ? emailMatch : isFree(nameMatch) ? nameMatch : undefined)

      if (match) {
        match.legacyId ??= user.id
        match.email ??= clean(user.email)
        match.nickname ??= nickname
        match.birthName ??= clean(user.maiden_name)
        match.birthDate ??= user.dob
        match.deathDate ??= user.dop
        match.address ??= clean(user.address)
        match.city ??= clean(user.city)
        match.zip ??= clean(user.zipcode)
        match.country ??= clean(user.country)
        if (match.gender === MemberGender.UNKNOWN) {
          match.gender = mapGender(user.sex)
        }
        userIdToMember.set(user.id, match)
        stats.membersMerged++
      }
      else {
        const member = em.create(Member, {
          legacyId: user.id,
          firstName: firstName ?? '',
          lastName: clean(user.lastname) ?? '',
          nickname,
          birthName: clean(user.maiden_name),
          birthDate: user.dob,
          deathDate: user.dop,
          gender: mapGender(user.sex),
          email: clean(user.email),
          address: clean(user.address),
          city: clean(user.city),
          zip: clean(user.zipcode),
          country: clean(user.country),
          createdAt: user.created_at,
          updatedAt: user.updated_at,
        })
        existingMembers.push(member)
        indexMember(member)
        userIdToMember.set(user.id, member)
        stats.membersCreated++
      }
    }

    // Every member is owned by the configured auth user.
    if (createdByUser) {
      for (const member of existingMembers) {
        member.createdBy = createdByUser
      }
    }
    await em.flush()

    // ---------------------------------------------------------------------
    // Phase 1b - birthday events (recurring yearly), mirroring MembersService.
    // Members are created directly here, so the BIRTHDAY events the calendar
    // and recap rely on must be created explicitly. Skip members that already
    // have one so re-runs stay idempotent.
    // ---------------------------------------------------------------------
    const existingBirthdays = await em.find(
      Event,
      { type: EventType.BIRTHDAY },
      { fields: ['createdBy'] },
    )
    const memberIdsWithBirthday = new Set(existingBirthdays.map(event => event.createdBy.id))
    for (const member of existingMembers) {
      if (!member.birthDate || memberIdsWithBirthday.has(member.id)) {
        continue
      }
      em.create(Event, {
        title: `${member.firstName} ${member.lastName}`,
        startDate: member.birthDate,
        endDate: member.birthDate,
        allDay: true,
        type: EventType.BIRTHDAY,
        recurrence: { freq: 'YEARLY' },
        public: true,
        createdBy: member,
        createdAt: new Date(),
      })
      stats.birthdayEvents++
    }
    await em.flush()

    // ---------------------------------------------------------------------
    // Phase 2 - media (recover JPEGs -> MinIO) + avatars
    // ---------------------------------------------------------------------
    const { rows: legacyImages } = await legacy.query<LegacyImage>('SELECT * FROM public.images')
    const { rows: eventImageLinks } = await legacy.query<{ event_id: string, image_id: string }>(
      'SELECT * FROM public.events_images',
    )
    const { rows: legacyEventsForOwner } = await legacy.query<{ id: string, author_id: string | null }>(
      'SELECT id, author_id FROM public.events',
    )

    // Determine an owning legacy user for each image (avatar owner, else event author).
    const imageOwnerUserId = new Map<string, string>()
    for (const user of legacyUsers) {
      if (user.image_id) {
        imageOwnerUserId.set(user.image_id, user.id)
      }
    }
    const eventAuthor = new Map(legacyEventsForOwner.map(e => [e.id, e.author_id]))
    for (const link of eventImageLinks) {
      if (!imageOwnerUserId.has(link.image_id)) {
        const author = eventAuthor.get(link.event_id)
        if (author) {
          imageOwnerUserId.set(link.image_id, author)
        }
      }
    }

    const existingMedia = await em.find(Media, {})
    const mediaByLegacy = new Map<string, Media>(
      existingMedia.filter(m => m.legacyId).map(m => [m.legacyId as string, m]),
    )
    const imageIdToMedia = new Map<string, Media>()
    for (const image of legacyImages) {
      const existing = mediaByLegacy.get(image.id)
      if (existing) {
        imageIdToMedia.set(image.id, existing)
        continue
      }

      const prefix = image.url.split('/')[0]
      const hash = sha1(prefix)
      const filePath = join(STORAGE_DIR, hash.slice(0, 2), hash.slice(2))
      let buffer: Buffer
      try {
        buffer = await readFile(filePath)
      }
      catch {
        console.warn(`  ! missing original for image ${image.id} (${image.url}) at ${filePath}`)
        stats.mediaMissing++
        continue
      }

      const fileName = `legacy-${prefix}.jpg`
      await minio.putObject(config.storage.bucket, fileName, buffer, buffer.length, {
        'Content-Type': 'image/jpeg',
      })

      const ownerUserId = imageOwnerUserId.get(image.id)
      const media = em.create(Media, {
        legacyId: image.id,
        type: MediaType.IMAGE,
        bucketName: config.storage.bucket,
        fileName,
        uploadedBy: ownerUserId ? userIdToMember.get(ownerUserId) ?? null : null,
        createdAt: image.created_at,
        updatedAt: image.created_at,
      })
      imageIdToMedia.set(image.id, media)
      stats.media++
    }
    await em.flush()

    // Avatars
    for (const user of legacyUsers) {
      if (!user.image_id) {
        continue
      }
      const member = userIdToMember.get(user.id)
      const media = imageIdToMedia.get(user.image_id)
      if (member && media && member.avatar?.id !== media.id) {
        member.avatar = media
        stats.avatars++
      }
    }
    await em.flush()

    // ---------------------------------------------------------------------
    // Phase 3 - posts (non-skipped, non-deleted events) + attached media
    // ---------------------------------------------------------------------
    const { rows: legacyEvents } = await legacy.query<LegacyEvent>(
      'SELECT * FROM public.events WHERE deleted_at IS NULL',
    )
    const imagesByEvent = new Map<string, string[]>()
    for (const link of eventImageLinks) {
      const list = imagesByEvent.get(link.event_id) ?? []
      list.push(link.image_id)
      imagesByEvent.set(link.event_id, list)
    }

    const existingPosts = await em.find(Post, {}, { populate: ['medias'] })
    const postByLegacy = new Map<string, Post>(
      existingPosts.filter(p => p.legacyId).map(p => [p.legacyId as string, p]),
    )
    const eventIdToPost = new Map<string, Post>()
    for (const event of legacyEvents) {
      if (SKIP_EVENT_TYPES.has(event.type)) {
        continue
      }

      let post = postByLegacy.get(event.id)
      if (!post) {
        post = em.create(Post, {
          legacyId: event.id,
          title: clean(event.title),
          content: htmlToMarkdown(event.body),
          author: event.author_id ? userIdToMember.get(event.author_id) ?? null : null,
          publishedAt: event.begin_at,
          createdAt: event.created_at,
          updatedAt: event.updated_at,
        })
        stats.posts++
      }

      for (const imageId of imagesByEvent.get(event.id) ?? []) {
        const media = imageIdToMedia.get(imageId)
        if (media && !post.medias.getItems().some(m => m.id === media.id)) {
          post.medias.add(media)
        }
      }
      eventIdToPost.set(event.id, post)
    }
    await em.flush()

    // ---------------------------------------------------------------------
    // Phase 4 - comments (only for events that became posts)
    // ---------------------------------------------------------------------
    const { rows: legacyComments } = await legacy.query<LegacyComment>(
      'SELECT * FROM public.comments WHERE deleted_at IS NULL',
    )
    const existingComments = await em.find(Comment, {})
    const commentLegacyIds = new Set(existingComments.map(c => c.legacyId).filter(Boolean))
    for (const comment of legacyComments) {
      if (commentLegacyIds.has(comment.id)) {
        continue
      }
      const post = eventIdToPost.get(comment.event_id)
      if (!post) {
        continue
      }
      em.create(Comment, {
        legacyId: comment.id,
        content: htmlToMarkdown(comment.body) ?? comment.body,
        post,
        author: userIdToMember.get(comment.author_id) ?? null,
        createdAt: comment.created_at,
        updatedAt: comment.updated_at,
      })
      stats.comments++
    }
    await em.flush()

    // ---------------------------------------------------------------------
    // Phase 5 - relations (dedupe by unordered member pair)
    // ---------------------------------------------------------------------
    const { rows: legacyRelationships } = await legacy.query<LegacyRelationship>(
      'SELECT * FROM public.relationships',
    )
    const existingRelations = await em.find(Relation, {}, { populate: ['member1', 'member2'] })
    const relationLegacyIds = new Set(existingRelations.map(r => r.legacyId).filter(Boolean))
    const existingPairs = new Set(existingRelations.map(r => pairKey(r.member1.id, r.member2.id)))
    for (const relationship of legacyRelationships) {
      if (relationLegacyIds.has(relationship.id)) {
        continue
      }
      const member1 = userIdToMember.get(relationship.user1_id)
      const member2 = userIdToMember.get(relationship.user2_id)
      if (!member1 || !member2 || member1.id === member2.id) {
        stats.relationsSkipped++
        continue
      }
      const key = pairKey(member1.id, member2.id)
      if (existingPairs.has(key)) {
        stats.relationsSkipped++
        continue
      }
      em.create(Relation, {
        legacyId: relationship.id,
        type: mapRelationType(relationship.relationship),
        member1,
        member2,
        startedAt: relationship.date,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      existingPairs.add(key)
      stats.relations++
    }
    await em.flush()

    console.info('\nLegacy import complete:')
    console.table(stats)
  }
  finally {
    await orm.close()
    await legacy.end()
  }
}

main().catch((error) => {
  console.error('Legacy import failed:', error)
  process.exit(1)
})
