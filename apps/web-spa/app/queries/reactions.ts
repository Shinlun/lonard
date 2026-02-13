import type { CommentPaginatedSchema, PostPaginatedSchema } from '@lonestone/openapi-generator'
import type { InfiniteData } from '@tanstack/react-query'
import { reactionsControllerCreate, reactionsControllerRemove, ReactionTypeSchema } from '@lonestone/openapi-generator'
import { useMutation } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'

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

function useReactToComment(postId: string, commentId: string, reactionType: (typeof ReactionTypeSchema)[keyof typeof ReactionTypeSchema]) {
  return useMutation({
    mutationFn: async () => {
      const { data: reaction, error } = await reactionsControllerCreate({ body: { type: reactionType, commentId } })
      if (error)
        throw error
      return reaction
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['posts', postId, 'comments'] })
      updateCommentStatsInCache(postId, commentId, reactionType, 1)
    },
    onError: (_err, _vars) => {
      updateCommentStatsInCache(postId, commentId, reactionType, -1)
    },
  })
}

function useUnreactToComment(postId: string, commentId: string, reactionType: (typeof ReactionTypeSchema)[keyof typeof ReactionTypeSchema]) {
  return useMutation({
    mutationFn: async () => {
      const { error } = await reactionsControllerRemove({ body: { commentId, type: reactionType } })
      if (error)
        throw error
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['posts', postId, 'comments'] })
      updateCommentStatsInCache(postId, commentId, reactionType, -1)
    },
    onError: (_err, _vars) => {
      updateCommentStatsInCache(postId, commentId, reactionType, 1)
    },
  })
}

function useReactToPost(postId: string, reactionType: ReactionTypeSchema) {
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
      const prevData = queryClient.getQueriesData<PostPaginatedSchema>({ queryKey: ['posts', 'search'], type: 'active' })

      queryClient.setQueriesData<InfiniteData<PostPaginatedSchema>>(
        { queryKey: ['posts', 'search'] },
        old =>
          old
            ? {
                ...old,
                pages: old.pages.map(page => ({
                  ...page,
                  data: page.data.map(post =>
                    post.id === postId
                      ? {
                          ...post,
                          stats: {
                            ...post.stats,
                            likes: reactionType === 'like' ? post.stats.likes + 1 : post.stats.likes,
                            loves: reactionType === ReactionTypeSchema.LOVE ? post.stats.loves + 1 : post.stats.loves,
                            smiles: reactionType === ReactionTypeSchema.SMILE ? post.stats.smiles + 1 : post.stats.smiles,
                            frowns: reactionType === ReactionTypeSchema.FROWN ? post.stats.frowns + 1 : post.stats.frowns,
                            hasLiked: reactionType === ReactionTypeSchema.LIKE ? true : post.stats.hasLiked,
                            hasLoved: reactionType === ReactionTypeSchema.LOVE ? true : post.stats.hasLoved,
                            hasSmiled: reactionType === ReactionTypeSchema.SMILE ? true : post.stats.hasSmiled,
                            hasFrowned: reactionType === ReactionTypeSchema.FROWN ? true : post.stats.hasFrowned,
                          },
                        }
                      : post,
                  ),
                })),
              }
            : old,
      )

      return { prevData }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts', 'id', postId] })
    },
    // Revert on error
    onError: (_error, _data, context) => {
      if (context?.prevData) {
        context?.prevData?.forEach(([key, data]) => {
          queryClient.setQueryData(key, data)
        })
      }
    },
  })
}

function useUnreactToPost(postId: string, reactionType: ReactionTypeSchema) {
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

      const prevData = queryClient.getQueriesData<PostPaginatedSchema>({ queryKey: ['posts', 'search'], type: 'active' })

      queryClient.setQueriesData<InfiniteData<PostPaginatedSchema>>(
        { queryKey: ['posts', 'search'] },
        old =>
          old
            ? {
                ...old,
                pages: old.pages.map(page => ({
                  ...page,
                  data: page.data.map(post =>
                    post.id === postId
                      ? {
                          ...post,
                          stats: {
                            ...post.stats,
                            likes: reactionType === ReactionTypeSchema.LIKE ? post.stats.likes - 1 : post.stats.likes,
                            loves: reactionType === ReactionTypeSchema.LOVE ? post.stats.loves - 1 : post.stats.loves,
                            smiles: reactionType === ReactionTypeSchema.SMILE ? post.stats.smiles - 1 : post.stats.smiles,
                            frowns: reactionType === ReactionTypeSchema.FROWN ? post.stats.frowns - 1 : post.stats.frowns,
                            hasLiked: reactionType === ReactionTypeSchema.LIKE ? false : post.stats.hasLiked,
                            hasLoved: reactionType === ReactionTypeSchema.LOVE ? false : post.stats.hasLoved,
                            hasSmiled: reactionType === ReactionTypeSchema.SMILE ? false : post.stats.hasSmiled,
                            hasFrowned: reactionType === ReactionTypeSchema.FROWN ? false : post.stats.hasFrowned,
                          },
                        }
                      : post,
                  ),
                })),
              }
            : old,
      )

      return { prevData }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts', 'id', postId] })
    },
    // Revert on error
    onError: (_error, _data, context) => {
      if (context?.prevData) {
        queryClient.setQueryData(['posts'], context?.prevData)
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
