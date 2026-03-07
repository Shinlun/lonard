import type { CommentPaginatedSchema, PostPaginatedSchema, ReactionMemberSchema, ReactionTypeSchema as ReactionTypeSchemaType } from '@lonestone/openapi-generator'
import type { InfiniteData } from '@tanstack/react-query'
import { reactionsControllerCreate, reactionsControllerRemove, ReactionTypeSchema } from '@lonestone/openapi-generator'
import { useMutation } from '@tanstack/react-query'
import { authClient } from '@/lib/auth-client'
import { queryClient } from '@/lib/query-client'

interface OptimisticReaction {
  id: string
  type: ReactionTypeSchemaType
  createdAt: string
  updatedAt: null
  member: ReactionMemberSchema
}

function createOptimisticReaction(
  reactionType: ReactionTypeSchemaType,
  member: ReactionMemberSchema,
  parentId: string,
): OptimisticReaction {
  return {
    id: `optimistic-reaction-${parentId}-${member.id}-${reactionType}`,
    type: reactionType,
    createdAt: new Date().toISOString(),
    updatedAt: null,
    member,
  }
}

function updateCommentStatsInCache(
  postId: string,
  commentId: string,
  reactionType: (typeof ReactionTypeSchema)[keyof typeof ReactionTypeSchema],
  delta: 1 | -1,
) {
  queryClient.setQueriesData<InfiniteData<CommentPaginatedSchema>>(
    { queryKey: ['posts', postId, 'comments'] },
    (old) => {
      if (!old)
        return old
      return {
        ...old,
        pages: old.pages.map(page => ({
          ...page,
          data: page.data.map(comment =>
            comment.id === commentId
              ? {
                  ...comment,
                  stats: {
                    ...comment.stats,
                    likes: reactionType === ReactionTypeSchema.LIKE ? comment.stats.likes + delta : comment.stats.likes,
                    loves: reactionType === ReactionTypeSchema.LOVE ? comment.stats.loves + delta : comment.stats.loves,
                    smiles: reactionType === ReactionTypeSchema.SMILE ? comment.stats.smiles + delta : comment.stats.smiles,
                    frowns: reactionType === ReactionTypeSchema.FROWN ? comment.stats.frowns + delta : comment.stats.frowns,
                    hasLiked: reactionType === ReactionTypeSchema.LIKE ? delta === 1 : comment.stats.hasLiked,
                    hasLoved: reactionType === ReactionTypeSchema.LOVE ? delta === 1 : comment.stats.hasLoved,
                    hasSmiled: reactionType === ReactionTypeSchema.SMILE ? delta === 1 : comment.stats.hasSmiled,
                    hasFrowned: reactionType === ReactionTypeSchema.FROWN ? delta === 1 : comment.stats.hasFrowned,
                  },
                }
              : comment,
          ),
        })),
      }
    },
  )
}

function updateCommentReactionsInCache(
  postId: string,
  commentId: string,
  reaction: OptimisticReaction,
) {
  queryClient.setQueriesData<InfiniteData<CommentPaginatedSchema>>(
    { queryKey: ['posts', postId, 'comments'] },
    (old) => {
      if (!old)
        return old
      return {
        ...old,
        pages: old.pages.map(page => ({
          ...page,
          data: page.data.map((comment) => {
            if (comment.id !== commentId) {
              return comment
            }

            const hasMatchingReaction = comment.reactions.some(existingReaction =>
              existingReaction.member.id === reaction.member.id && existingReaction.type === reaction.type,
            )

            const reactionsWithoutMatching = comment.reactions.filter(existingReaction =>
              !(existingReaction.member.id === reaction.member.id && existingReaction.type === reaction.type),
            )

            const nextReactions = hasMatchingReaction
              ? reactionsWithoutMatching
              : [reaction, ...reactionsWithoutMatching]

            return {
              ...comment,
              reactions: nextReactions,
            }
          }),
        })),
      }
    },
  )
}

function updatePostStatsInCache(
  postId: string,
  reactionType: (typeof ReactionTypeSchema)[keyof typeof ReactionTypeSchema],
  delta: 1 | -1,
) {
  queryClient.setQueriesData<InfiniteData<PostPaginatedSchema>>(
    { queryKey: ['posts', 'search'] },
    (old) => {
      if (!old)
        return old
      return {
        ...old,
        pages: old.pages.map(page => ({
          ...page,
          data: page.data.map(post =>
            post.id === postId
              ? {
                  ...post,
                  stats: {
                    ...post.stats,
                    likes: reactionType === ReactionTypeSchema.LIKE ? post.stats.likes + delta : post.stats.likes,
                    loves: reactionType === ReactionTypeSchema.LOVE ? post.stats.loves + delta : post.stats.loves,
                    smiles: reactionType === ReactionTypeSchema.SMILE ? post.stats.smiles + delta : post.stats.smiles,
                    frowns: reactionType === ReactionTypeSchema.FROWN ? post.stats.frowns + delta : post.stats.frowns,
                    hasLiked: reactionType === ReactionTypeSchema.LIKE ? delta === 1 : post.stats.hasLiked,
                    hasLoved: reactionType === ReactionTypeSchema.LOVE ? delta === 1 : post.stats.hasLoved,
                    hasSmiled: reactionType === ReactionTypeSchema.SMILE ? delta === 1 : post.stats.hasSmiled,
                    hasFrowned: reactionType === ReactionTypeSchema.FROWN ? delta === 1 : post.stats.hasFrowned,
                  },
                }
              : post,
          ),
        })),
      }
    },
  )
}

function updatePostReactionsInCache(
  postId: string,
  reaction: OptimisticReaction,
) {
  queryClient.setQueriesData<InfiniteData<PostPaginatedSchema>>(
    { queryKey: ['posts', 'search'] },
    (old) => {
      if (!old)
        return old
      return {
        ...old,
        pages: old.pages.map(page => ({
          ...page,
          data: page.data.map((post) => {
            if (post.id !== postId) {
              return post
            }

            const hasMatchingReaction = post.reactions.some(existingReaction =>
              existingReaction.member.id === reaction.member.id && existingReaction.type === reaction.type,
            )

            const reactionsWithoutMatching = post.reactions.filter(existingReaction =>
              !(existingReaction.member.id === reaction.member.id && existingReaction.type === reaction.type),
            )

            const nextReactions = hasMatchingReaction
              ? reactionsWithoutMatching
              : [reaction, ...reactionsWithoutMatching]

            return {
              ...post,
              reactions: nextReactions,
            }
          }),
        })),
      }
    },
  )
}

function useReactToComment(postId: string, commentId: string, reactionType: (typeof ReactionTypeSchema)[keyof typeof ReactionTypeSchema]) {
  const { data: sessionData } = authClient.useSession()
  const currentMember = sessionData?.user?.member as ReactionMemberSchema | undefined

  return useMutation({
    mutationFn: async () => {
      const { data: reaction, error } = await reactionsControllerCreate({ body: { type: reactionType, commentId } })
      if (error)
        throw error
      return reaction
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['posts', postId, 'comments'] })
      const optimisticReaction = currentMember ? createOptimisticReaction(reactionType, currentMember, commentId) : undefined
      updateCommentStatsInCache(postId, commentId, reactionType, 1)
      if (optimisticReaction) {
        updateCommentReactionsInCache(postId, commentId, optimisticReaction)
      }
      return { optimisticReaction }
    },
    onError: (_err, _vars, context) => {
      updateCommentStatsInCache(postId, commentId, reactionType, -1)
      if (context?.optimisticReaction) {
        updateCommentReactionsInCache(postId, commentId, context.optimisticReaction)
      }
    },
  })
}

function useUnreactToComment(postId: string, commentId: string, reactionType: (typeof ReactionTypeSchema)[keyof typeof ReactionTypeSchema]) {
  const { data: sessionData } = authClient.useSession()
  const currentMember = sessionData?.user?.member as ReactionMemberSchema | undefined

  return useMutation({
    mutationFn: async () => {
      const { error } = await reactionsControllerRemove({ body: { commentId, type: reactionType } })
      if (error)
        throw error
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['posts', postId, 'comments'] })
      const optimisticReaction = currentMember ? createOptimisticReaction(reactionType, currentMember, commentId) : undefined
      updateCommentStatsInCache(postId, commentId, reactionType, -1)
      if (optimisticReaction) {
        updateCommentReactionsInCache(postId, commentId, optimisticReaction)
      }
      return { optimisticReaction }
    },
    onError: (_err, _vars, context) => {
      updateCommentStatsInCache(postId, commentId, reactionType, 1)
      if (context?.optimisticReaction) {
        updateCommentReactionsInCache(postId, commentId, context.optimisticReaction)
      }
    },
  })
}

function useReactToPost(postId: string, reactionType: ReactionTypeSchema) {
  const { data: sessionData } = authClient.useSession()
  const currentMember = sessionData?.user?.member as ReactionMemberSchema | undefined

  return useMutation({
    mutationFn: async () => {
      const { data: reaction, error } = await reactionsControllerCreate({ body: { type: reactionType, postId } })

      if (error) {
        throw error
      }

      return reaction
    },
    // Optimistic update
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['posts', 'search'] })
      const optimisticReaction = currentMember ? createOptimisticReaction(reactionType, currentMember, postId) : undefined
      updatePostStatsInCache(postId, reactionType, 1)
      if (optimisticReaction) {
        updatePostReactionsInCache(postId, optimisticReaction)
      }
      return { optimisticReaction }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts', 'id', postId] })
    },
    // Revert on error
    onError: (_error, _body, context) => {
      updatePostStatsInCache(postId, reactionType, -1)
      if (context?.optimisticReaction) {
        updatePostReactionsInCache(postId, context.optimisticReaction)
      }
    },
  })
}

function useUnreactToPost(postId: string, reactionType: ReactionTypeSchema) {
  const { data: sessionData } = authClient.useSession()
  const currentMember = sessionData?.user?.member as ReactionMemberSchema | undefined

  return useMutation({
    mutationFn: async () => {
      const { error } = await reactionsControllerRemove({ body: { postId, type: reactionType } })

      if (error) {
        throw error
      }
    },
    // Optimistic update
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['posts', 'search'] })
      const optimisticReaction = currentMember ? createOptimisticReaction(reactionType, currentMember, postId) : undefined
      updatePostStatsInCache(postId, reactionType, -1)
      if (optimisticReaction) {
        updatePostReactionsInCache(postId, optimisticReaction)
      }
      return { optimisticReaction }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts', 'id', postId] })
    },
    // Revert on error
    onError: (_error, _body, context) => {
      updatePostStatsInCache(postId, reactionType, 1)
      if (context?.optimisticReaction) {
        updatePostReactionsInCache(postId, context.optimisticReaction)
      }
    },
  })
}

export const useLikePost = (postId: string) => useReactToPost(postId, ReactionTypeSchema.LIKE)
export const useUnlikePost = (postId: string) => useUnreactToPost(postId, ReactionTypeSchema.LIKE)

export const useLovePost = (postId: string) => useReactToPost(postId, ReactionTypeSchema.LOVE)
export const useUnLovePost = (postId: string) => useUnreactToPost(postId, ReactionTypeSchema.LOVE)

export const useSmilePost = (postId: string) => useReactToPost(postId, ReactionTypeSchema.SMILE)
export const useUnSmilePost = (postId: string) => useUnreactToPost(postId, ReactionTypeSchema.SMILE)

export const useFrownPost = (postId: string) => useReactToPost(postId, ReactionTypeSchema.FROWN)
export const useUnFrownPost = (postId: string) => useUnreactToPost(postId, ReactionTypeSchema.FROWN)

export const useLikeComment = (postId: string, commentId: string) => useReactToComment(postId, commentId, ReactionTypeSchema.LIKE)
export const useUnlikeComment = (postId: string, commentId: string) => useUnreactToComment(postId, commentId, ReactionTypeSchema.LIKE)

export const useLoveComment = (postId: string, commentId: string) => useReactToComment(postId, commentId, ReactionTypeSchema.LOVE)
export const useUnLoveComment = (postId: string, commentId: string) => useUnreactToComment(postId, commentId, ReactionTypeSchema.LOVE)

export const useSmileComment = (postId: string, commentId: string) => useReactToComment(postId, commentId, ReactionTypeSchema.SMILE)
export const useUnSmileComment = (postId: string, commentId: string) => useUnreactToComment(postId, commentId, ReactionTypeSchema.SMILE)

export const useFrownComment = (postId: string, commentId: string) => useReactToComment(postId, commentId, ReactionTypeSchema.FROWN)
export const useUnFrownComment = (postId: string, commentId: string) => useUnreactToComment(postId, commentId, ReactionTypeSchema.FROWN)
