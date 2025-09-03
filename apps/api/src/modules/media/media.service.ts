import { EntityManager } from '@mikro-orm/postgresql'
import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common'
import { config } from 'src/config/env.config'
import { Member } from '../members/members.entity'
import { STORAGE_CLIENT, StorageClient } from './clients/storage-client.interface'
import { Media, MediaType } from './media.entity'

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name)

  constructor(@Inject(STORAGE_CLIENT) private readonly storageClient: StorageClient, private readonly em: EntityManager) {}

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
