import { z } from 'zod'

export const relationSchema = z.object({
  id: z.uuid(),
  type: z.enum(['parent', 'spouse', 'partner']),
  createdAt: z.date(),
  updatedAt: z.date(),
  user: z.object({
    id: z.uuid(),
    firstName: z.string(),
    lastName: z.string(),
  }),
  targetUser: z.object({
    id: z.uuid(),
    firstName: z.string(),
    lastName: z.string(),
  }),
}).meta({
  title: 'RelationSchema',
  description: 'Schema for a relation',
})

export type RelationDTO = z.infer<typeof relationSchema>
