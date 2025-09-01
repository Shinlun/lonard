import { z } from 'zod'
import { RelationType } from '../relations.entity'

export const relationSchema = z.object({
  id: z.uuid(),
  type: z.enum(RelationType),
  createdAt: z.date(),
  updatedAt: z.date(),
  user1: z.object({
    id: z.uuid(),
    name: z.string(),
    firstName: z.string().nullable(),
    lastName: z.string().nullable(),
  }),
  user2: z.object({
    id: z.uuid(),
    name: z.string(),
    firstName: z.string().nullable(),
    lastName: z.string().nullable(),
  }),
}).meta({
  title: 'RelationSchema',
  description: 'Schema for a relation',
})

export const createRelationSchema = relationSchema.pick({
  type: true,
}).extend({
  user1Id: z.uuid(),
  user2Id: z.uuid(),
}).meta({
  title: 'CreateRelationSchema',
  description: 'Schema for creating a relation',
})

export type RelationDto = z.infer<typeof relationSchema>
export type CreateRelationDto = z.infer<typeof createRelationSchema>
