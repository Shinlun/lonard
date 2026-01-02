import z from 'zod'
import { memberSchema } from '../../members/contracts/members.contract'
import { ReactionType } from '../entities/reactions.entity'

export const reactionTypeSchema = z.enum(ReactionType).meta({
  title: 'ReactionTypeSchema',
  description: 'Schema for a reaction type',
})

export const reactionMemberSchema = memberSchema.pick({
  id: true,
  firstName: true,
  lastName: true,
  nickname: true,
}).meta({
  title: 'ReactionMemberSchema',
  description: 'Schema for a reaction member',
})

export const reactionSchema = z.object({
  id: z.uuid(),
  type: reactionTypeSchema,
  commentId: z.uuid().optional(),
  postId: z.uuid().optional(),
  member: reactionMemberSchema,
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date().nullable(),
}).meta({
  title: 'ReactionSchema',
  description: 'Schema for a reaction',
})

export const createReactionSchema = z.object({
  type: reactionTypeSchema,
  postId: z.uuid().optional(),
  commentId: z.uuid().optional(),
}).meta({
  title: 'CreateReactionSchema',
  description: 'Schema for creating a reaction',
})

export const removeReactionSchema = z.object({
  postId: z.uuid().optional(),
  commentId: z.uuid().optional(),
  type: reactionTypeSchema,
}).meta({
  title: 'RemoveReactionSchema',
  description: 'Schema for removing a reaction',
})

export type ReactionDto = z.infer<typeof reactionSchema>
export type ReactionMemberDto = z.infer<typeof reactionMemberSchema>
export type CreateReactionDto = z.infer<typeof createReactionSchema>
export type RemoveReactionDto = z.infer<typeof removeReactionSchema>
