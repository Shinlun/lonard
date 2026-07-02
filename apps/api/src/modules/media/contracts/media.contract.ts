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
  thumbnailUrl: z.string().optional(),
  mediumUrl: z.string().optional(),
  width: z.number().int().nullable().optional(),
  height: z.number().int().nullable().optional(),
  uploadedBy: z.uuid().nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
}).meta({
  title: 'MediaSchema',
  description: 'Schema for a media',
})

export type MediaDto = z.infer<typeof mediaSchema>
