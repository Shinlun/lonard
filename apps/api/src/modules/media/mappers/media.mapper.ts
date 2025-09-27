import { MediaDto } from '../contracts/media.contract'
import { Media } from '../media.entity'

export function mediaToDto(media: Media, url: string): MediaDto {
  return {
    id: media.id,
    type: media.type,
    url,
    uploadedBy: media.uploadedBy?.id ?? null,
    createdAt: media.createdAt,
    updatedAt: media.updatedAt,
  }
}
