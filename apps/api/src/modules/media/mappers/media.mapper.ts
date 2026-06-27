import { MediaDto } from '../contracts/media.contract'
import { Media } from '../media.entity'

export interface MediaUrls {
  url: string
  thumbnailUrl?: string
  mediumUrl?: string
}

export function mediaToDto(media: Media, urls: MediaUrls): MediaDto {
  return {
    id: media.id,
    type: media.type,
    url: urls.url,
    thumbnailUrl: urls.thumbnailUrl,
    mediumUrl: urls.mediumUrl,
    width: media.width,
    height: media.height,
    uploadedBy: media.uploadedBy?.id ?? null,
    createdAt: media.createdAt,
    updatedAt: media.updatedAt,
  }
}
