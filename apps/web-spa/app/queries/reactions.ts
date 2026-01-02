import type { PostPaginatedSchema } from '@lonestone/openapi-generator'
import type { InfiniteData } from '@tanstack/react-query'
import { reactionsControllerCreate, reactionsControllerRemove, ReactionTypeSchema } from '@lonestone/openapi-generator'
import { useMutation } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'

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
