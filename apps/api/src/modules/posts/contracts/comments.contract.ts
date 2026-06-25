import { createPaginationQuerySchema, paginatedSchema } from '@lonestone/nzoth/server'
import { z } from 'zod'
import { memberSchema } from '../../members/contracts/members.contract'
import { reactionSchema } from '../../reactions/contracts/reactions.contract'

export const commentAuthorSchema = memberSchema.pick({
  id: true,
  firstName: true,
  lastName: true,
  nickname: true,
  avatar: true,
}).meta({
  title: 'CommentAuthorSchema',
  description: 'Schema for a comment author',
})

export const commentReactionSchema = reactionSchema.pick({
  id: true,
  type: true,
  createdAt: true,
  updatedAt: true,
  member: true,
}).meta({
  title: 'CommentReactionSchema',
  description: 'Schema for a comment reaction',
})

export const commentStatsSchema = z.object({
  likes: z.number().default(0),
  loves: z.number().default(0),
  smiles: z.number().default(0),
  frowns: z.number().default(0),
  hasLiked: z.boolean().default(false),
  hasLoved: z.boolean().default(false),
  hasSmiled: z.boolean().default(false),
  hasFrowned: z.boolean().default(false),
}).meta({
  title: 'CommentStatsSchema',
  description: 'Schema for comment reaction stats',
})

export const commentSchema = z.object({
  id: z.uuid(),
  content: z.string(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date().nullable(),
  author: commentAuthorSchema.nullable(),
  reactions: z.array(commentReactionSchema),
  stats: commentStatsSchema,
}).meta({
  title: 'CommentSchema',
  description: 'Schema for a comment',
})

export const createCommentSchema = z.object({
  content: z.string(),
}).meta({
  title: 'CreateCommentSchema',
  description: 'Schema for creating a comment',
})

export const updateCommentSchema = z.object({
  content: z.string(),
}).meta({
  title: 'UpdateCommentSchema',
  description: 'Schema for updating a comment',
})

export const commentPaginatedSchema = paginatedSchema(commentSchema).meta({
  title: 'CommentPaginatedSchema',
  description: 'Schema for a paginated comment',
})

export const commentPaginationQuerySchema = createPaginationQuerySchema()

export type CommentDto = z.infer<typeof commentSchema>
export type CreateCommentDto = z.infer<typeof createCommentSchema>
export type UpdateCommentDto = z.infer<typeof updateCommentSchema>
export type CommentPaginatedDto = z.infer<typeof commentPaginatedSchema>
export type CommentPaginationQueryDto = z.infer<typeof commentPaginationQuerySchema>
