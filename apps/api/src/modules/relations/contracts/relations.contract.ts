import { z } from 'zod'
import { RelationType } from '../relations.entity'

export const relationTypeSchema = z.enum(RelationType).meta({
  title: 'RelationTypeSchema',
  description: 'Schema for a relation type',
})

export const relationSchema = z.object({
  id: z.uuid(),
  type: relationTypeSchema,
  startedAt: z.coerce.date().nullable().optional(),
  endedAt: z.coerce.date().nullable().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
  member1: z.object({
    id: z.uuid(),
    firstName: z.string().nullable(),
    lastName: z.string().nullable(),
  }),
  member2: z.object({
    id: z.uuid(),
    firstName: z.string().nullable(),
    lastName: z.string().nullable(),
  }),
}).meta({
  title: 'RelationSchema',
  description: 'Schema for a relation',
})

export const createRelationSchema = relationSchema.pick({
  type: true,
  startedAt: true,
  endedAt: true,
}).extend({
  member1Id: z.uuid(),
  member2Id: z.uuid(),
}).meta({
  title: 'CreateRelationSchema',
  description: 'Schema for creating a relation',
})

export const updateRelationSchema = relationSchema.pick({
  startedAt: true,
  endedAt: true,
}).partial().meta({
  title: 'UpdateRelationSchema',
  description: 'Schema for updating a relation (dates only)',
})

export type RelationDto = z.infer<typeof relationSchema>
export type CreateRelationDto = z.infer<typeof createRelationSchema>
export type UpdateRelationDto = z.infer<typeof updateRelationSchema>
