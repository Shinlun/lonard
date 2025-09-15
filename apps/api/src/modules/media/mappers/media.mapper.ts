import { MediaDto } from '../contracts/media.contract'
import { Media } from '../media.entity'

export function mediaToDto(media: Media): MediaDto {
  return {
    id: media.id,
    type: media.type,
    bucketName: media.bucketName,
    fileName: media.fileName,
    uploadedBy: media.uploadedBy?.id ?? null,
    createdAt: media.createdAt,
    updatedAt: media.updatedAt,
  }
}
