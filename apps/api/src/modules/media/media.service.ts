import { EntityManager } from '@mikro-orm/postgresql'
import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common'
import { config } from 'src/config/env.config'
import { Member } from '../members/members.entity'
import { Post } from '../posts/entities/posts.entity'
import { STORAGE_CLIENT, StorageClient } from './clients/storage-client.interface'
import { mediaToDto } from './mappers/media.mapper'
import { Media, MediaType } from './media.entity'

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name)

  constructor(@Inject(STORAGE_CLIENT) private readonly storageClient: StorageClient, private readonly em: EntityManager) {}

  async getById(id: string) {
    const media = await this.em.findOne(Media, { id })

    if (!media) {
      throw new NotFoundException('Media not found')
    }

    return mediaToDto(media, await this.getFileUrl(media.id))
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

    await this.storageClient.uploadFile(file.buffer, fileName, bucket)

    try {
      const media = this.em.create(Media, {
        fileName,
        bucketName: bucket,
        type,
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
    }
  }

  async deleteFile(id: string): Promise<void> {
    const media = await this.em.findOne(Media, { id })
    if (!media) {
      throw new NotFoundException('Media not found')
    }

    await this.storageClient.deleteFile(media.fileName, media.bucketName)
    await this.em.removeAndFlush(media)
  }

  async getFileUrl(id: string): Promise<string> {
    const media = await this.em.findOne(Media, { id })
    if (!media) {
      throw new NotFoundException('Media not found')
    }

    return this.storageClient.getFileUrl(media.fileName, media.bucketName)
  }
}
