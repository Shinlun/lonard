import { z } from 'zod'
import { MediaType } from '../media.entity'

export const mediaSchema = z.object({
  id: z.string(),
  type: z.enum(MediaType),
  bucketName: z.string(),
  fileName: z.string(),
  uploadedBy: z.uuid().nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
}).meta({
  title: 'MediaSchema',
  description: 'Schema for a media',
})

export type MediaDto = z.infer<typeof mediaSchema>
