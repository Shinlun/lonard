/**
 * One-time demo playground generator.
 *
 * Reads the current LOCAL database (source, read-only) and writes an anonymized
 * clone into a SEPARATE remote demo environment (target Postgres + rustfs S3):
 *   - real names/PII replaced with faker data (gender-aware, dates preserved so
 *     the family tree and birthdays still make sense),
 *   - avatars replaced with realistic random faces (randomuser.me),
 *   - post/gallery images replaced with placeholder photos (picsum.photos),
 *   - post/comment/event text regenerated (with a few re-mapped @mentions),
 *   - an explicit mix of public and private events with guests,
 *   - one admin demo account + a handful of regular demo accounts (shared pwd).
 *
 * The graph structure (relations, authorship, comments, reactions, event links)
 * is preserved 1:1 so the demo feels like the real thing.
 *
 * Target credentials come from a gitignored `lonard-demo.env` at the repo root
 * (see the template documented in that file). The source is the local DB from
 * `apps/api/.env` (DATABASE_*).
 *
 * Run with: pnpm --filter @lonestone/api demo:generate
 */

import { Buffer } from 'node:buffer'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { faker } from '@faker-js/faker'
import { MikroORM } from '@mikro-orm/postgresql'
import { hashPassword } from 'better-auth/crypto'
import * as Minio from 'minio'
import { Client } from 'pg'
import sharp from 'sharp'
import { config } from '../config/env.config'
import createMikroOrmOptions from '../config/mikro-orm.config'
import { Account, Role, User } from '../modules/auth/auth.entity'
import { Event, EventType } from '../modules/events/events.entity'
import { Media, MediaType } from '../modules/media/media.entity'
import { Member, MemberGender } from '../modules/members/members.entity'
import { Comment } from '../modules/posts/entities/comments.entity'
import { Post } from '../modules/posts/entities/posts.entity'
import { Reaction, ReactionType } from '../modules/reactions/entities/reactions.entity'
import { Relation, RelationType } from '../modules/relations/relations.entity'

// Longest edge (px) for each generated image variant (mirrors MediaService).
const THUMBNAIL_MAX_SIZE = 400
const MEDIUM_MAX_SIZE = 1280
const WEBP_QUALITY = 80
// Concurrency for network-bound image work (fetch + sharp + upload).
const IMAGE_CONCURRENCY = 6
// How many regular demo login accounts to create (besides the admin).
const REGULAR_DEMO_ACCOUNTS = 5

interface DemoConfig {
  pg: { host: string, port: number, user: string, password: string, database: string }
  s3: { endPoint: string, port: number, useSSL: boolean, accessKey: string, secretKey: string, bucket: string }
  sharedPassword: string
  wipe: boolean
}

interface SourceMember {
  id: string
  gender: string
  birth_date: Date | null
  death_date: Date | null
  birth_name: string | null
  nickname: string | null
  email: string | null
  address: string | null
  phone_number: string | null
  createdAt: Date
  updatedAt: Date
  has_avatar: boolean
}

interface SourceRelation {
  id: string
  type: string
  member1Id: string
  member2Id: string
  startedAt: Date | null
  endedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

interface SourcePost {
  id: string
  title: string | null
  content: string | null
  publishedAt: Date | null
  createdAt: Date
  updatedAt: Date | null
  authorId: string | null
}

interface SourceComment {
  id: string
  content: string
  postId: string
  authorId: string | null
  createdAt: Date
  updatedAt: Date | null
}

interface SourceReaction {
  id: string
  type: string
  postId: string | null
  commentId: string | null
  memberId: string
  createdAt: Date
  updatedAt: Date | null
}

interface SourceEvent {
  id: string
  title: string
  description: string | null
  startDate: Date
  endDate: Date
  createdAt: Date
  all_day: boolean
  type: string
  recurrence: Record<string, unknown> | null
  public: boolean
  memberId: string
  relationId: string | null
  postId: string | null
}

interface ImageDescriptor {
  fileName: string
  thumbnailFileName: string | null
  mediumFileName: string | null
  width: number | null
  height: number | null
}

/** Minimal KEY=VALUE parser tolerant of `# comments` and quotes. */
function parseEnvFile(path: string): Record<string, string> {
  const result: Record<string, string> = {}
  for (const rawLine of readFileSync(path, 'utf8').split('\n')) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) {
      continue
    }
    const eq = line.indexOf('=')
    if (eq === -1) {
      continue
    }
    const key = line.slice(0, eq).trim()
    let value = line.slice(eq + 1).trim()
    // Strip trailing inline comment (only when preceded by whitespace).
    value = value.replace(/\s+#.*$/, '').trim()
    // Strip surrounding quotes.
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith('\'') && value.endsWith('\''))) {
      value = value.slice(1, -1)
    }
    result[key] = value
  }
  return result
}

function requireVar(vars: Record<string, string>, key: string): string {
  const value = vars[key]
  if (!value) {
    throw new Error(`Missing required variable ${key} in lonard-demo.env`)
  }
  return value
}

/** Parses a full S3 endpoint URL into MinIO client parts. */
function parseS3Endpoint(endpoint: string): { endPoint: string, port: number, useSSL: boolean } {
  const url = new URL(endpoint)
  const useSSL = url.protocol === 'https:'
  const port = url.port ? Number(url.port) : useSSL ? 443 : 80
  return { endPoint: url.hostname, port, useSSL }
}

function loadDemoConfig(): DemoConfig {
  const path = join(process.cwd(), '..', '..', 'lonard-demo.env')
  if (!existsSync(path)) {
    throw new Error(
      `lonard-demo.env not found at ${path}. Create it with DEMO_PG_*, DEMO_S3_* and DEMO_SHARED_PASSWORD variables (see the template in the repo root).`,
    )
  }
  const vars = parseEnvFile(path)
  const s3 = parseS3Endpoint(requireVar(vars, 'DEMO_S3_ENDPOINT'))

  return {
    pg: {
      host: requireVar(vars, 'DEMO_PG_HOST'),
      port: Number(requireVar(vars, 'DEMO_PG_PORT')),
      user: requireVar(vars, 'DEMO_PG_USER'),
      password: requireVar(vars, 'DEMO_PG_PASSWORD'),
      database: requireVar(vars, 'DEMO_PG_DB'),
    },
    s3: {
      ...s3,
      accessKey: requireVar(vars, 'DEMO_S3_ACCESS_KEY'),
      secretKey: requireVar(vars, 'DEMO_S3_SECRET_KEY'),
      bucket: requireVar(vars, 'DEMO_S3_BUCKET'),
    },
    sharedPassword: requireVar(vars, 'DEMO_SHARED_PASSWORD'),
    wipe: (vars.DEMO_WIPE ?? 'true').toLowerCase() !== 'false',
  }
}

/** Refuses to run when the target points at the local source DB. */
function assertDistinctFromSource(demo: DemoConfig): void {
  const sameHost = demo.pg.host === config.database.host && demo.pg.port === config.database.port
  if (sameHost && demo.pg.database === config.database.name) {
    throw new Error(
      'Refusing to run: DEMO_PG_* points at the local source database. The demo target must be a separate environment.',
    )
  }
}

function mapGender(gender: string): MemberGender {
  switch (gender) {
    case 'male': return MemberGender.MALE
    case 'female': return MemberGender.FEMALE
    case 'other': return MemberGender.OTHER
    default: return MemberGender.UNKNOWN
  }
}

function fakerSexFor(gender: MemberGender): 'male' | 'female' {
  if (gender === MemberGender.MALE) {
    return 'male'
  }
  if (gender === MemberGender.FEMALE) {
    return 'female'
  }
  return faker.helpers.arrayElement(['male', 'female'])
}

function portraitUrl(sex: 'male' | 'female'): string {
  const folder = sex === 'male' ? 'men' : 'women'
  return `https://randomuser.me/api/portraits/${folder}/${faker.number.int({ min: 0, max: 99 })}.jpg`
}

function placeholderPhotoUrl(): string {
  return `https://picsum.photos/seed/${faker.string.alphanumeric(10)}/1200/800`
}

/** Runs an async worker over items with a bounded concurrency. */
async function runWithConcurrency<T, R>(items: T[], limit: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = Array.from({ length: items.length })
  let cursor = 0
  async function runNext(): Promise<void> {
    const index = cursor++
    if (index >= items.length) {
      return
    }
    results[index] = await worker(items[index])
    await runNext()
  }
  const runners = Array.from({ length: Math.min(limit, items.length) }, () => runNext())
  await Promise.all(runners)
  return results
}

/**
 * Fetches an image URL, uploads the original plus WebP thumbnail/medium variants
 * to the demo bucket, and returns the DB descriptor. Throws on fetch failure.
 */
async function buildAndUploadImage(
  minio: Minio.Client,
  bucket: string,
  sourceUrl: string,
  baseName: string,
): Promise<ImageDescriptor> {
  const response = await fetch(sourceUrl)
  if (!response.ok) {
    throw new Error(`Failed to fetch ${sourceUrl}: ${response.status} ${response.statusText}`)
  }
  const buffer = Buffer.from(await response.arrayBuffer())
  const contentType = response.headers.get('content-type') ?? 'image/jpeg'
  const fileName = `demo-${randomUUID()}-${baseName}`

  await minio.putObject(bucket, fileName, buffer, buffer.length, { 'Content-Type': contentType })

  try {
    const metadata = await sharp(buffer).metadata()
    const thumbnailFileName = `${fileName}.thumb.webp`
    const mediumFileName = `${fileName}.medium.webp`
    const [thumbnail, medium] = await Promise.all([
      sharp(buffer).rotate().resize(THUMBNAIL_MAX_SIZE, THUMBNAIL_MAX_SIZE, { fit: 'inside', withoutEnlargement: true }).webp({ quality: WEBP_QUALITY }).toBuffer(),
      sharp(buffer).rotate().resize(MEDIUM_MAX_SIZE, MEDIUM_MAX_SIZE, { fit: 'inside', withoutEnlargement: true }).webp({ quality: WEBP_QUALITY }).toBuffer(),
    ])
    await Promise.all([
      minio.putObject(bucket, thumbnailFileName, thumbnail, thumbnail.length, { 'Content-Type': 'image/webp' }),
      minio.putObject(bucket, mediumFileName, medium, medium.length, { 'Content-Type': 'image/webp' }),
    ])
    return { fileName, thumbnailFileName, mediumFileName, width: metadata.width ?? null, height: metadata.height ?? null }
  }
  catch {
    // Variant generation is non-fatal: the original still serves.
    return { fileName, thumbnailFileName: null, mediumFileName: null, width: null, height: null }
  }
}

function anonymizeName(sex: 'male' | 'female'): { firstName: string, lastName: string } {
  return { firstName: faker.person.firstName(sex), lastName: faker.person.lastName() }
}

/** Builds anonymized post content, occasionally injecting a re-mapped @mention. */
function anonymizePostContent(members: Member[]): string {
  const paragraphs = faker.lorem.paragraphs({ min: 1, max: 3 }, '\n\n')
  if (members.length > 0 && faker.datatype.boolean({ probability: 0.3 })) {
    const mentioned = faker.helpers.arrayElement(members)
    return `${paragraphs}\n\n[@${mentioned.firstName} ${mentioned.lastName}](/members/${mentioned.id})`
  }
  return paragraphs
}

function mapReactionType(type: string): ReactionType {
  switch (type) {
    case 'love': return ReactionType.LOVE
    case 'smile': return ReactionType.SMILE
    case 'frown': return ReactionType.FROWN
    default: return ReactionType.LIKE
  }
}

function mapEventType(type: string): EventType {
  switch (type) {
    case 'BIRTHDAY': return EventType.BIRTHDAY
    case 'ANNIVERSARY': return EventType.ANNIVERSARY
    default: return EventType.EVENT
  }
}

function mapRelationType(type: string): RelationType {
  switch (type) {
    case 'spouse': return RelationType.SPOUSE
    case 'partner': return RelationType.PARTNER
    default: return RelationType.PARENT
  }
}

async function main(): Promise<void> {
  const demo = loadDemoConfig()
  assertDistinctFromSource(demo)

  console.info(`Source (local): ${config.database.host}:${config.database.port}/${config.database.name}`)
  console.info(`Target (demo):  ${demo.pg.host}:${demo.pg.port}/${demo.pg.database}`)
  console.info(`Target storage: ${demo.s3.endPoint}:${demo.s3.port} (bucket ${demo.s3.bucket})`)
  console.info(`Wipe target first: ${demo.wipe}\n`)

  // Source connection (read-only, local).
  const source = new Client({
    host: config.database.host,
    port: config.database.port,
    user: config.database.user,
    password: config.database.password,
    database: config.database.name,
  })
  await source.connect()

  // Target storage.
  const minio = new Minio.Client({
    endPoint: demo.s3.endPoint,
    port: demo.s3.port,
    useSSL: demo.s3.useSSL,
    accessKey: demo.s3.accessKey,
    secretKey: demo.s3.secretKey,
  })
  if (!(await minio.bucketExists(demo.s3.bucket))) {
    await minio.makeBucket(demo.s3.bucket)
  }

  // Target ORM.
  const orm = await MikroORM.init(createMikroOrmOptions({
    dbName: demo.pg.database,
    host: demo.pg.host,
    port: demo.pg.port,
    user: demo.pg.user,
    password: demo.pg.password,
    debug: false,
  }))
  const em = orm.em.fork()

  const stats = {
    demoAccounts: 0,
    members: 0,
    avatars: 0,
    relations: 0,
    posts: 0,
    postImages: 0,
    comments: 0,
    reactions: 0,
    events: 0,
    eventsPrivate: 0,
    imageFailures: 0,
  }

  try {
    // -------------------------------------------------------------------
    // Phase 0 - schema (clean slate on wipe, else create missing tables)
    // -------------------------------------------------------------------
    const generator = orm.getSchemaGenerator()
    if (demo.wipe) {
      console.info('Refreshing target schema (drop + create)...')
      await generator.refreshDatabase()
    }
    else {
      console.info('Ensuring target schema (safe update)...')
      await generator.updateSchema({ safe: true })
    }

    // -------------------------------------------------------------------
    // Phase 1 - demo login accounts (admin + regulars)
    // -------------------------------------------------------------------
    const hashedPassword = await hashPassword(demo.sharedPassword)
    const createAccount = (user: User): Account => em.create(Account, {
      user,
      providerId: 'credential',
      accountId: randomUUID(),
      password: hashedPassword,
      createdAt: new Date(),
      updatedAt: new Date(),
    })

    const userDefaults = {
      emailVerified: true,
      passwordModified: true,
      banned: false,
      banReason: null,
      banExpires: null,
      uiPreferences: { theme: 'dark', language: 'fr', primaryColor: 'emerald' },
      emailPreferences: { newContent: true, eventsReminders: true, recaps: true },
    } as const

    const adminUser = em.create(User, {
      name: 'Demo Admin',
      email: 'admin@demo.lonard.fr',
      role: Role.ADMIN,
      ...userDefaults,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    createAccount(adminUser)
    stats.demoAccounts++

    const regularUsers: User[] = []
    for (let i = 1; i <= REGULAR_DEMO_ACCOUNTS; i++) {
      const user = em.create(User, {
        name: faker.person.fullName(),
        email: `demo${i}@demo.lonard.fr`,
        role: Role.USER,
        ...userDefaults,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      createAccount(user)
      regularUsers.push(user)
      stats.demoAccounts++
    }
    await em.flush()

    // -------------------------------------------------------------------
    // Phase 2 - members (anonymized, structure preserved)
    // -------------------------------------------------------------------
    const { rows: sourceMembers } = await source.query<SourceMember>(`
      SELECT id, gender, birth_date, death_date, birth_name, nickname, email,
             address, phone_number, "createdAt", "updatedAt",
             (avatar_id IS NOT NULL) AS has_avatar
      FROM member
    `)

    const memberMap = new Map<string, Member>()
    for (const src of sourceMembers) {
      const gender = mapGender(src.gender)
      const sex = fakerSexFor(gender)
      const { firstName, lastName } = anonymizeName(sex)
      const member = em.create(Member, {
        firstName,
        lastName,
        birthName: src.birth_name ? faker.person.lastName(sex) : null,
        nickname: src.nickname ? faker.person.firstName(sex) : null,
        birthDate: src.birth_date,
        deathDate: src.death_date,
        gender,
        email: src.email ? faker.internet.email({ firstName, lastName, provider: 'example.com' }).toLowerCase() : null,
        address: src.address ? faker.location.streetAddress() : null,
        city: src.address ? faker.location.city() : null,
        zip: src.address ? faker.location.zipCode() : null,
        country: src.address ? faker.location.country() : null,
        phoneNumber: src.phone_number ? faker.phone.number() : null,
        createdBy: adminUser,
        createdAt: src.createdAt,
        updatedAt: src.updatedAt,
      })
      memberMap.set(src.id, member)
      stats.members++
    }
    await em.flush()

    const allMembers = [...memberMap.values()]

    // Link demo login accounts to distinct anonymized members so they have a
    // real presence in the family. Admin gets the first, regulars the next.
    const linkTargets = faker.helpers.shuffle(allMembers).slice(0, 1 + regularUsers.length)
    if (linkTargets[0]) {
      adminUser.member = linkTargets[0]
      adminUser.name = `${linkTargets[0].firstName} ${linkTargets[0].lastName}`
    }
    regularUsers.forEach((user, index) => {
      const member = linkTargets[index + 1]
      if (member) {
        user.member = member
        user.name = `${member.firstName} ${member.lastName}`
      }
    })
    await em.flush()

    // -------------------------------------------------------------------
    // Phase 3 - avatars (realistic random faces)
    // -------------------------------------------------------------------
    const membersNeedingAvatar = sourceMembers.filter(src => src.has_avatar)
    const avatarResults = await runWithConcurrency(membersNeedingAvatar, IMAGE_CONCURRENCY, async (src) => {
      const member = memberMap.get(src.id)!
      try {
        const image = await buildAndUploadImage(minio, demo.s3.bucket, portraitUrl(fakerSexFor(member.gender)), 'avatar.jpg')
        return { srcId: src.id, image }
      }
      catch (error) {
        console.warn(`  ! avatar failed for member ${src.id}: ${(error as Error).message}`)
        return { srcId: src.id, image: null }
      }
    })
    for (const result of avatarResults) {
      if (!result.image) {
        stats.imageFailures++
        continue
      }
      const member = memberMap.get(result.srcId)!
      const media = em.create(Media, {
        type: MediaType.IMAGE,
        bucketName: demo.s3.bucket,
        ...result.image,
        uploadedBy: member,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      member.avatar = media
      stats.avatars++
    }
    await em.flush()

    // -------------------------------------------------------------------
    // Phase 4 - relations (copied 1:1 to preserve the family graph)
    // -------------------------------------------------------------------
    const { rows: sourceRelations } = await source.query<SourceRelation>(`
      SELECT id, type, "member1Id", "member2Id", "startedAt", "endedAt", "createdAt", "updatedAt"
      FROM relation
    `)
    const relationMap = new Map<string, Relation>()
    for (const src of sourceRelations) {
      const member1 = memberMap.get(src.member1Id)
      const member2 = memberMap.get(src.member2Id)
      if (!member1 || !member2) {
        continue
      }
      const relation = em.create(Relation, {
        type: mapRelationType(src.type),
        member1,
        member2,
        startedAt: src.startedAt,
        endedAt: src.endedAt,
        createdAt: src.createdAt,
        updatedAt: src.updatedAt,
      })
      relationMap.set(src.id, relation)
      stats.relations++
    }
    await em.flush()

    // -------------------------------------------------------------------
    // Phase 5 - posts (anonymized text) + placeholder images
    // -------------------------------------------------------------------
    const { rows: sourcePosts } = await source.query<SourcePost>(`
      SELECT id, title, content, "publishedAt", "createdAt", "updatedAt", "authorId"
      FROM post
    `)
    const postMap = new Map<string, Post>()
    for (const src of sourcePosts) {
      const post = em.create(Post, {
        title: src.title ? faker.lorem.sentence({ min: 3, max: 7 }) : null,
        content: src.content ? anonymizePostContent(allMembers) : null,
        publishedAt: src.publishedAt,
        author: src.authorId ? memberMap.get(src.authorId) ?? null : null,
        createdAt: src.createdAt,
        updatedAt: src.updatedAt,
      })
      postMap.set(src.id, post)
      stats.posts++
    }
    await em.flush()

    // Replace attached images per post with placeholder photos.
    const { rows: postImageLinks } = await source.query<{ post_id: string }>(`
      SELECT pm.post_id
      FROM post_medias pm
      JOIN media m ON m.id = pm.media_id
      WHERE m.type = 'image'
    `)
    const imageTasks = postImageLinks
      .filter(link => postMap.has(link.post_id))
      .map(link => ({ postSrcId: link.post_id }))
    const imageResults = await runWithConcurrency(imageTasks, IMAGE_CONCURRENCY, async (task) => {
      try {
        const image = await buildAndUploadImage(minio, demo.s3.bucket, placeholderPhotoUrl(), 'photo.jpg')
        return { postSrcId: task.postSrcId, image }
      }
      catch (error) {
        console.warn(`  ! post image failed for post ${task.postSrcId}: ${(error as Error).message}`)
        return { postSrcId: task.postSrcId, image: null }
      }
    })
    for (const result of imageResults) {
      if (!result.image) {
        stats.imageFailures++
        continue
      }
      const post = postMap.get(result.postSrcId)!
      const author = post.author ?? null
      const media = em.create(Media, {
        type: MediaType.IMAGE,
        bucketName: demo.s3.bucket,
        ...result.image,
        uploadedBy: author,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      post.medias.add(media)
      stats.postImages++
    }
    await em.flush()

    // -------------------------------------------------------------------
    // Phase 6 - comments (anonymized text)
    // -------------------------------------------------------------------
    const { rows: sourceComments } = await source.query<SourceComment>(`
      SELECT id, content, "postId", "authorId", "createdAt", "updatedAt"
      FROM comment
    `)
    const commentMap = new Map<string, Comment>()
    for (const src of sourceComments) {
      const post = postMap.get(src.postId)
      if (!post) {
        continue
      }
      const comment = em.create(Comment, {
        content: faker.lorem.sentences({ min: 1, max: 3 }),
        post,
        author: src.authorId ? memberMap.get(src.authorId) ?? null : null,
        createdAt: src.createdAt,
        updatedAt: src.updatedAt,
      })
      commentMap.set(src.id, comment)
      stats.comments++
    }
    await em.flush()

    // -------------------------------------------------------------------
    // Phase 7 - reactions (copied with re-mapped FKs)
    // -------------------------------------------------------------------
    const { rows: sourceReactions } = await source.query<SourceReaction>(`
      SELECT id, type, "postId", "commentId", "memberId", "createdAt", "updatedAt"
      FROM reaction
    `)
    for (const src of sourceReactions) {
      const member = memberMap.get(src.memberId)
      const post = src.postId ? postMap.get(src.postId) ?? null : null
      const comment = src.commentId ? commentMap.get(src.commentId) ?? null : null
      if (!member || (!post && !comment)) {
        continue
      }
      em.create(Reaction, {
        type: mapReactionType(src.type),
        member,
        post,
        comment,
        createdAt: src.createdAt,
        updatedAt: src.updatedAt,
      })
      stats.reactions++
    }
    await em.flush()

    // -------------------------------------------------------------------
    // Phase 8 - events (anonymized) + public/private mix + guests
    // -------------------------------------------------------------------
    const { rows: sourceEvents } = await source.query<SourceEvent>(`
      SELECT id, title, description, "startDate", "endDate", "createdAt",
             all_day, type, recurrence, public, "memberId", "relationId", "postId"
      FROM event
    `)
    const { rows: guestLinks } = await source.query<{ event_id: string, member_id: string }>(`
      SELECT event_id, member_id FROM event_guests
    `)
    const guestsByEvent = new Map<string, string[]>()
    for (const link of guestLinks) {
      const list = guestsByEvent.get(link.event_id) ?? []
      list.push(link.member_id)
      guestsByEvent.set(link.event_id, list)
    }

    for (const src of sourceEvents) {
      const createdBy = memberMap.get(src.memberId)
      if (!createdBy) {
        continue
      }
      const type = mapEventType(src.type)
      // Birthdays/anniversaries stay public and titled after the person; general
      // events get a randomized public/private split for a lifelike demo.
      const isGeneral = type === EventType.EVENT
      const isPublic = isGeneral ? faker.datatype.boolean({ probability: 0.6 }) : true
      const title = type === EventType.BIRTHDAY
        ? `${createdBy.firstName} ${createdBy.lastName}`
        : faker.lorem.words({ min: 2, max: 5 })

      const event = em.create(Event, {
        title,
        description: src.description ? faker.lorem.paragraph() : null,
        startDate: src.startDate,
        endDate: src.endDate,
        allDay: src.all_day,
        type,
        recurrence: src.recurrence as Event['recurrence'],
        public: isPublic,
        createdBy,
        relation: src.relationId ? relationMap.get(src.relationId) ?? null : null,
        post: src.postId ? postMap.get(src.postId) ?? null : null,
        createdAt: src.createdAt,
      })

      // Preserve source guests, and ensure private general events have a couple.
      const guestMembers = (guestsByEvent.get(src.id) ?? [])
        .map(id => memberMap.get(id))
        .filter((m): m is Member => !!m)
      if (isGeneral && !isPublic && guestMembers.length === 0) {
        const invited = faker.helpers.shuffle(allMembers.filter(m => m !== createdBy)).slice(0, faker.number.int({ min: 2, max: 5 }))
        guestMembers.push(...invited)
      }
      guestMembers.forEach(member => event.guests.add(member))

      if (!isPublic) {
        stats.eventsPrivate++
      }
      stats.events++
    }
    await em.flush()

    console.info('\nDemo generation complete:')
    console.table(stats)
    console.info(`\nAdmin login: admin@demo.lonard.fr / ${demo.sharedPassword}`)
    console.info(`Regular logins: demo1..demo${REGULAR_DEMO_ACCOUNTS}@demo.lonard.fr / ${demo.sharedPassword}`)
  }
  finally {
    await orm.close()
    await source.end()
  }
}

main().catch((error) => {
  console.error('Demo generation failed:', error)
  process.exit(1)
})
