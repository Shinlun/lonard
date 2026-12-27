import { Buffer } from 'node:buffer'
import { EntityManager } from '@mikro-orm/postgresql'
import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common'
import * as Sentry from '@sentry/node'
import sharp from 'sharp'
import { config } from 'src/config/env.config'
import { Member } from '../members/members.entity'
import { Post } from '../posts/entities/posts.entity'
import { STORAGE_CLIENT, StorageClient } from './clients/storage-client.interface'
import { mediaToDto } from './mappers/media.mapper'
import { Media, MediaType } from './media.entity'

// Longest edge (px) for each generated image variant.
const THUMBNAIL_MAX_SIZE = 400
const MEDIUM_MAX_SIZE = 1280
const WEBP_QUALITY = 80
// Cap concurrent on-demand (lazy) variant jobs so a burst of legacy images on a
// page can't exhaust CPU/memory on a small box; anything skipped is retried on a
// later request or by the backfill script.
const MAX_CONCURRENT_VARIANT_JOBS = 2

interface ImageVariants {
  thumbnailFileName: string | null
  mediumFileName: string | null
  width: number | null
  height: number | null
}

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name)
  private readonly variantJobs = new Set<string>()

  constructor(@Inject(STORAGE_CLIENT) private readonly storageClient: StorageClient, private readonly em: EntityManager) {}

  async getById(id: string) {
    const media = await this.em.findOne(Media, { id })

    if (!media) {
      throw new NotFoundException('Media not found')
    }

    return this.toDto(media)
  }

  async uploadFile(
    file: Express.Multer.File,
    uploadedById: string,
    purpose?: 'avatar' | 'post' | 'gallery',
    entityId?: string,
  ) {
    const fileName = `${Date.now()}-${file.originalname}`
    const bucket = config.storage.bucket
    const type = file.mimetype.startsWith('image/') ? MediaType.IMAGE : file.mimetype.startsWith('video/') ? MediaType.VIDEO : MediaType.AUDIO

    await this.storageClient.uploadFile(file.buffer, fileName, bucket, file.mimetype)

    const variants = type === MediaType.IMAGE
      ? await this.generateImageVariants(file.buffer, fileName, bucket)
      : { thumbnailFileName: null, mediumFileName: null, width: null, height: null }

    try {
      const media = this.em.create(Media, {
        fileName,
        bucketName: bucket,
        type,
        ...variants,
        uploadedBy: uploadedById,
        createdAt: new Date(),
        updatedAt: new Date(),
      })

      if (purpose === 'avatar') {
        const member = await this.em.findOne(Member, { id: entityId ?? uploadedById })
        if (member) {
          member.avatar = media
          await this.em.persistAndFlush(member)
        }
      }

      else if (purpose === 'post') {
        const post = await this.em.findOne(Post, { id: entityId })
        if (post) {
          post.medias.add(media)
          await this.em.persistAndFlush(post)
        }
      }

      await this.em.persistAndFlush(media)

      return media
    }
    catch (error) {
      await this.storageClient.deleteFile(fileName, bucket)
      await this.deleteVariants(variants, bucket)
      throw error
    }
  }

  async uploadFileFromUrl(
    fileUrl: string,
    fileName: string,
    bucket: string = config.storage.bucket,
    type: MediaType,
    uploadedById?: string,
  ): Promise<void> {
    try {
      await this.storageClient.uploadFileFromUrl(fileUrl, fileName, bucket)

      const media = this.em.create(Media, {
        fileName,
        bucketName: bucket,
        type,
        createdAt: new Date(),
        updatedAt: new Date(),
        uploadedBy: uploadedById,
      })

      await this.em.persistAndFlush(media)
    }
    catch (error) {
      this.logger.error(`Failed to upload file ${fileName} from ${fileUrl}`, error)
      Sentry.captureException(error)
    }
  }

  async deleteFile(id: string): Promise<void> {
    const media = await this.em.findOne(Media, { id })
    if (!media) {
      throw new NotFoundException('Media not found')
    }

    await this.storageClient.deleteFile(media.fileName, media.bucketName)
    await this.deleteVariants(media, media.bucketName)
    await this.em.removeAndFlush(media)
  }

  /**
   * Builds a full media DTO (original + variant URLs) from an already-loaded
   * entity, avoiding the extra `findOne` that id-based resolution would require.
   */
  async toDto(media: Media) {
    this.ensureVariants(media)

    const [url, thumbnailUrl, mediumUrl] = await Promise.all([
      this.storageClient.getFileUrl(media.fileName, media.bucketName),
      media.thumbnailFileName ? this.storageClient.getFileUrl(media.thumbnailFileName, media.bucketName) : undefined,
      media.mediumFileName ? this.storageClient.getFileUrl(media.mediumFileName, media.bucketName) : undefined,
    ])

    return mediaToDto(media, { url, thumbnailUrl, mediumUrl })
  }

  /**
   * Resolves a single URL for an already-loaded media entity, optionally
   * preferring a generated variant (falls back to the original when missing).
   */
  async getUrlForMedia(media: Media, variant: 'original' | 'thumbnail' | 'medium' = 'original'): Promise<string> {
    this.ensureVariants(media)

    const fileName
      = variant === 'thumbnail' && media.thumbnailFileName
        ? media.thumbnailFileName
        : variant === 'medium' && media.mediumFileName
          ? media.mediumFileName
          : media.fileName

    return this.storageClient.getFileUrl(fileName, media.bucketName)
  }

  /** Avatars only ever render small, so serve the thumbnail variant when available. */
  async getAvatarUrl(media: Media): Promise<string> {
    return this.getUrlForMedia(media, 'thumbnail')
  }

  /**
   * Generates WebP thumbnail and medium variants for an image and uploads them
   * alongside the original. Failures are non-fatal: the original still serves.
   */
  async generateImageVariants(buffer: Buffer, originalFileName: string, bucket: string): Promise<ImageVariants> {
    try {
      const metadata = await sharp(buffer).metadata()
      const thumbnailFileName = `${originalFileName}.thumb.webp`
      const mediumFileName = `${originalFileName}.medium.webp`

      const [thumbnail, medium] = await Promise.all([
        sharp(buffer).rotate().resize(THUMBNAIL_MAX_SIZE, THUMBNAIL_MAX_SIZE, { fit: 'inside', withoutEnlargement: true }).webp({ quality: WEBP_QUALITY }).toBuffer(),
        sharp(buffer).rotate().resize(MEDIUM_MAX_SIZE, MEDIUM_MAX_SIZE, { fit: 'inside', withoutEnlargement: true }).webp({ quality: WEBP_QUALITY }).toBuffer(),
      ])

      await Promise.all([
        this.storageClient.uploadFile(thumbnail, thumbnailFileName, bucket, 'image/webp'),
        this.storageClient.uploadFile(medium, mediumFileName, bucket, 'image/webp'),
      ])

      return {
        thumbnailFileName,
        mediumFileName,
        width: metadata.width ?? null,
        height: metadata.height ?? null,
      }
    }
    catch (error) {
      this.logger.error(`Failed to generate image variants for ${originalFileName}`, error)
      Sentry.captureException(error)
      return { thumbnailFileName: null, mediumFileName: null, width: null, height: null }
    }
  }

  /**
   * Uploads an image under a fixed name, with its variants, unless all its files
   * are already in the bucket. Unlike `generateImageVariants`, a failure throws.
   */
  async uploadImageIfMissing(buffer: Buffer, fileName: string, bucket: string, contentType: string): Promise<void> {
    const names = [fileName, `${fileName}.thumb.webp`, `${fileName}.medium.webp`]
    const found = await Promise.all(names.map(name => this.storageClient.fileExists(name, bucket)))
    if (found.every(Boolean)) {
      return
    }

    await this.storageClient.uploadFile(buffer, fileName, bucket, contentType)
    const { thumbnailFileName } = await this.generateImageVariants(buffer, fileName, bucket)
    if (!thumbnailFileName) {
      throw new Error(`Failed to generate image variants for ${fileName}`)
    }
  }

  /**
   * Self-healing fallback for images uploaded before the variant pipeline (e.g.
   * legacy imports): when a loaded image entity has no thumbnail, generate its
   * variants in the background so later requests benefit. The current response
   * still serves the original. Per-id and global guards prevent duplicate and
   * excessive concurrent work; failures are non-fatal and simply retried later.
   */
  private ensureVariants(media: Media): void {
    if (
      media.type !== MediaType.IMAGE
      || media.thumbnailFileName
      || this.variantJobs.has(media.id)
      || this.variantJobs.size >= MAX_CONCURRENT_VARIANT_JOBS
    ) {
      return
    }

    this.variantJobs.add(media.id)
    void this.backfillVariants(media.id, media.fileName, media.bucketName)
      .catch((error) => {
        this.logger.error(`Failed to backfill variants for media ${media.id}`, error)
        Sentry.captureException(error)
      })
      .finally(() => this.variantJobs.delete(media.id))
  }

  private async backfillVariants(id: string, fileName: string, bucket: string): Promise<void> {
    const buffer = await this.storageClient.downloadFile(fileName, bucket)
    const variants = await this.generateImageVariants(buffer, fileName, bucket)
    if (!variants.thumbnailFileName) {
      return
    }

    // Use a dedicated EM fork: this runs detached from the request lifecycle.
    const em = this.em.fork()
    const media = await em.findOne(Media, { id })
    if (!media) {
      return
    }

    media.thumbnailFileName = variants.thumbnailFileName
    media.mediumFileName = variants.mediumFileName
    media.width = variants.width
    media.height = variants.height
    media.updatedAt = new Date()
    await em.flush()
  }

  private async deleteVariants(variants: Pick<Media, 'thumbnailFileName' | 'mediumFileName'>, bucket: string): Promise<void> {
    const fileNames = [variants.thumbnailFileName, variants.mediumFileName].filter((name): name is string => !!name)
    await Promise.all(fileNames.map(name => this.storageClient.deleteFile(name, bucket).catch(() => undefined)))
  }
}
