import { createFilterQueryStringSchema, createPaginationQuerySchema, createSortingQueryStringSchema, paginatedSchema } from '@lonestone/nzoth/server'
import { z } from 'zod'
import { mediaSchema } from '../../media/contracts/media.contract'
import { memberSchema } from '../../members/contracts/members.contract'
import { reactionSchema } from '../../reactions/contracts/reactions.contract'
import { commentSchema } from './comments.contract'

export const postAuthorSchema = memberSchema.pick({
  id: true,
  firstName: true,
  lastName: true,
  nickname: true,
  avatar: true,
}).meta({
  title: 'PostAuthorSchema',
  description: 'Schema for a post author',
})

export const postCommentSchema = commentSchema.pick({
  id: true,
  content: true,
  createdAt: true,
  updatedAt: true,
  author: true,
  reactions: true,
  stats: true,
}).meta({
  title: 'PostCommentSchema',
  description: 'Schema for a post comment',
})

export const postReactionSchema = reactionSchema.pick({
  id: true,
  type: true,
  createdAt: true,
  updatedAt: true,
  member: true,
}).meta({
  title: 'PostReactionSchema',
  description: 'Schema for a post reaction',
})

export const postMediaSchema = mediaSchema.pick({
  id: true,
  type: true,
  url: true,
  thumbnailUrl: true,
  mediumUrl: true,
  width: true,
  height: true,
}).meta({
  title: 'PostMediaSchema',
  description: 'Schema for a post media',
})

export const postStatsSchema = z.object({
  likes: z.number().default(0),
  loves: z.number().default(0),
  smiles: z.number().default(0),
  frowns: z.number().default(0),
  comments: z.number().default(0),
  hasLiked: z.boolean().default(false),
  hasLoved: z.boolean().default(false),
  hasSmiled: z.boolean().default(false),
  hasFrowned: z.boolean().default(false),
  hasCommented: z.boolean().default(false),
}).meta({
  title: 'PostStatsSchema',
  description: 'Schema for a post stats',
})

export const postEventSchema = z.object({
  id: z.uuid(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
}).meta({
  title: 'PostEventSchema',
  description: 'Schema for an event linked to a post',
})

export const postSchema = z.object({
  id: z.uuid(),
  title: z.string().nullable(),
  content: z.string().nullable(),
  publishedAt: z.coerce.date().nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date().nullable(),
  author: postAuthorSchema.nullable(),
  comments: z.array(postCommentSchema),
  reactions: z.array(postReactionSchema),
  medias: z.array(postMediaSchema),
  stats: postStatsSchema,
  event: postEventSchema.nullable(),
}).meta({
  title: 'PostSchema',
  description: 'Schema for a post',
})

export const createPostSchema = z.object({
  title: z.string().optional(),
  content: z.string().optional(),
  mediaIds: z.array(z.uuid()).optional(),
  draft: z.boolean().optional(),
}).meta({
  title: 'CreatePostSchema',
  description: 'Schema for creating a post',
})

export const updatePostSchema = createPostSchema.pick({
  title: true,
  content: true,
  mediaIds: true,
  draft: true,
}).extend({
  event: z.object({
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
  }).nullish(),
}).meta({
  title: 'UpdatePostSchema',
  description: 'Schema for updating a post',
})

export const publishPostSchema = z.object({
  event: z.object({
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
  }).nullish(),
}).meta({
  title: 'PublishPostSchema',
  description: 'Schema for publishing a post with an optional linked event',
})

export const postPaginatedSchema = paginatedSchema(postSchema).meta({
  title: 'PostPaginatedSchema',
  description: 'Schema for a paginated list of posts',
})

export const postPaginationQuerySchema = createPaginationQuerySchema()

// Sorting & filtering
export const enabledPostSortingKey = [
  'createdAt',
] as const

export const postSortingSchema = createSortingQueryStringSchema(
  enabledPostSortingKey,
)

export const enabledPostFilteringKeys = [
  'title',
  'content',
] as const

export const postFilteringSchema = createFilterQueryStringSchema(
  enabledPostFilteringKeys,
)

export type PostPagination = z.infer<typeof postPaginationQuerySchema>
export type PostSorting = z.infer<typeof postSortingSchema>
export type PostFiltering = z.infer<typeof postFilteringSchema>

export type CreatePostDto = z.infer<typeof createPostSchema>
export type UpdatePostDto = z.infer<typeof updatePostSchema>
export type PublishPostDto = z.infer<typeof publishPostSchema>
export type PostDto = z.infer<typeof postSchema>
export type PaginatedPostDto = z.infer<typeof postPaginatedSchema>
