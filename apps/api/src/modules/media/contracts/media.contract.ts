import { z } from 'zod'
import { MediaType } from '../media.entity'

export const mediaTypeSchema = z.enum(MediaType).meta({
  title: 'MediaTypeSchema',
  description: 'Schema for a media type',
})

export const mediaSchema = z.object({
  id: z.string(),
  type: mediaTypeSchema,
  url: z.string(),
  uploadedBy: z.uuid().nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
}).meta({
  title: 'MediaSchema',
  description: 'Schema for a media',
})

export type MediaDto = z.infer<typeof mediaSchema>
