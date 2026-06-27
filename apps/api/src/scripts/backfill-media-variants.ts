/**
 * One-off, idempotent backfill that generates resized WebP variants (thumbnail +
 * medium) and fills in the original dimensions for image media that predate the
 * variant pipeline (e.g. legacy imports).
 *
 * Each image is processed only when its `thumbnailFileName` is still null, so the
 * script is safe to re-run and to interrupt.
 *
 * Run with: pnpm --filter @lonestone/api backfill:media-variants
 */

import { Buffer } from 'node:buffer'
import { MikroORM } from '@mikro-orm/postgresql'
import * as Minio from 'minio'
import sharp from 'sharp'
import { config } from '../config/env.config'
import createMikroOrmOptions from '../config/mikro-orm.config'
import { Media, MediaType } from '../modules/media/media.entity'

const THUMBNAIL_MAX_SIZE = 400
const MEDIUM_MAX_SIZE = 1280
const WEBP_QUALITY = 80
const FLUSH_EVERY = 25

async function streamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of stream) {
    chunks.push(chunk as Buffer)
  }
  return Buffer.concat(chunks)
}

async function main(): Promise<void> {
  const useSSL = config.env === 'production'
  const minio = new Minio.Client({
    endPoint: config.storage.endpoint,
    port: config.storage.port,
    useSSL,
    accessKey: config.storage.accessKey,
    secretKey: config.storage.secretKey,
    region: config.storage.region,
  })

  const orm = await MikroORM.init(createMikroOrmOptions())
  const em = orm.em.fork()

  const stats = { processed: 0, skipped: 0, failed: 0 }

  try {
    const images = await em.find(Media, { type: MediaType.IMAGE, thumbnailFileName: null })
    console.info(`Found ${images.length} image(s) without variants.`)

    let pending = 0
    for (const media of images) {
      try {
        const original = await streamToBuffer(await minio.getObject(media.bucketName, media.fileName))
        const metadata = await sharp(original).metadata()

        const thumbnailFileName = `${media.fileName}.thumb.webp`
        const mediumFileName = `${media.fileName}.medium.webp`

        const [thumbnail, medium] = await Promise.all([
          sharp(original).rotate().resize(THUMBNAIL_MAX_SIZE, THUMBNAIL_MAX_SIZE, { fit: 'inside', withoutEnlargement: true }).webp({ quality: WEBP_QUALITY }).toBuffer(),
          sharp(original).rotate().resize(MEDIUM_MAX_SIZE, MEDIUM_MAX_SIZE, { fit: 'inside', withoutEnlargement: true }).webp({ quality: WEBP_QUALITY }).toBuffer(),
        ])

        await Promise.all([
          minio.putObject(media.bucketName, thumbnailFileName, thumbnail, thumbnail.length, { 'Content-Type': 'image/webp' }),
          minio.putObject(media.bucketName, mediumFileName, medium, medium.length, { 'Content-Type': 'image/webp' }),
        ])

        media.thumbnailFileName = thumbnailFileName
        media.mediumFileName = mediumFileName
        media.width = metadata.width ?? null
        media.height = metadata.height ?? null
        media.updatedAt = new Date()

        stats.processed++
        pending++
        if (pending >= FLUSH_EVERY) {
          await em.flush()
          pending = 0
          console.info(`  ... ${stats.processed} processed`)
        }
      }
      catch (error) {
        stats.failed++
        console.warn(`  ! failed to process media ${media.id} (${media.fileName})`, error instanceof Error ? error.message : error)
      }
    }

    await em.flush()
    console.info('\nMedia variant backfill complete:')
    console.table(stats)
  }
  finally {
    await orm.close()
  }
}

main().catch((error) => {
  console.error('Media variant backfill failed:', error)
  process.exit(1)
})
