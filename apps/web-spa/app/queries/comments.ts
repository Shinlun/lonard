import type { CreateCommentSchema, PostPaginatedSchema, UpdateCommentSchema } from '@lonestone/openapi-generator'
import type { InfiniteData } from '@tanstack/react-query'
import {
  commentsControllerCreate,
  commentsControllerFindByPostId,
  commentsControllerRemove,
  commentsControllerUpdate,
} from '@lonestone/openapi-generator'
import { useInfiniteQuery, useMutation } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'

function updateTimelinePostCommentCount(postId: string, delta: 1 | -1, setHasCommented?: boolean) {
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
                    comments: post.stats.comments + delta,
                    ...(setHasCommented !== undefined ? { hasCommented: setHasCommented } : {}),
                  },
                }
              : post,
          ),
        })),
      }
    },
  )
}

const DEFAULT_PAGE_SIZE = 10

export function useCommentsByPostId(postId: string, pageSize: number = DEFAULT_PAGE_SIZE) {
  return useInfiniteQuery({
    queryKey: ['posts', postId, 'comments'],
    queryFn: async ({ pageParam }) => {
      const { data, error } = await commentsControllerFindByPostId({
        path: { postId },
        query: { offset: pageParam?.offset ?? 0, pageSize: pageParam?.pageSize ?? pageSize },
      })
      if (error) {
        throw error
      }
      return data
    },
    initialPageParam: { offset: 0, pageSize },
    getNextPageParam: lastPage =>
      lastPage?.meta?.hasMore
        ? {
            offset: lastPage.meta.offset + lastPage.meta.pageSize,
            pageSize: lastPage.meta.pageSize,
          }
        : undefined,
    enabled: !!postId,
  })
}

export function useCreateComment(postId: string) {
  return useMutation({
    mutationFn: async (body: CreateCommentSchema) => {
      const { data, error } = await commentsControllerCreate({
        path: { postId },
        body,
      })
      if (error) {
        throw error
      }
      return data
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['posts', 'search'] })
      const prevData = queryClient.getQueriesData<PostPaginatedSchema>({ queryKey: ['posts', 'search'], type: 'active' })
      updateTimelinePostCommentCount(postId, 1, true)
      return { prevData }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts', postId, 'comments'] })
      queryClient.invalidateQueries({ queryKey: ['posts', 'id', postId] })
    },
    onError: (_error, _vars, context) => {
      if (context?.prevData) {
        context.prevData.forEach(([key, data]) => {
          queryClient.setQueryData(key, data)
        })
      }
    },
  })
}

export function useUpdateComment(postId: string, commentId: string) {
  return useMutation({
    mutationFn: async (body: UpdateCommentSchema) => {
      const { data, error } = await commentsControllerUpdate({
        path: { postId, id: commentId },
        body,
      })
      if (error) {
        throw error
      }
      return data
    },
    onSuccess: (updated) => {
      queryClient.setQueriesData(
        { queryKey: ['posts', postId, 'comments'] },
        (old: { pages: Array<{ data: Array<{ id: string }> }> } | undefined) => {
          if (!old)
            return old
          return {
            ...old,
            pages: old.pages.map(page => ({
              ...page,
              data: page.data.map(comment =>
                comment.id === commentId ? { ...comment, ...updated } : comment,
              ),
            })),
          }
        },
      )
    },
  })
}

export function useDeleteComment(postId: string) {
  return useMutation({
    mutationFn: async (commentId: string) => {
      const { error } = await commentsControllerRemove({
        path: { postId, id: commentId },
      })
      if (error) {
        throw error
      }
    },
    onMutate: async (commentId) => {
      await queryClient.cancelQueries({ queryKey: ['posts', 'search'] })
      const prevSearchData = queryClient.getQueriesData<PostPaginatedSchema>({ queryKey: ['posts', 'search'], type: 'active' })
      await queryClient.cancelQueries({ queryKey: ['posts', postId, 'comments'] })
      const prevCommentsData = queryClient.getQueriesData({ queryKey: ['posts', postId, 'comments'], type: 'active' })
      updateTimelinePostCommentCount(postId, -1)
      queryClient.setQueriesData(
        { queryKey: ['posts', postId, 'comments'] },
        (old: { pages: Array<{ data: Array<{ id: string }> }> } | undefined) => {
          if (!old)
            return old
          return {
            ...old,
            pages: old.pages.map(page => ({
              ...page,
              data: page.data.filter(comment => comment.id !== commentId),
            })),
          }
        },
      )
      return { prevSearchData, prevCommentsData }
    },
    onSuccess: (_data, _commentId) => {
      queryClient.invalidateQueries({ queryKey: ['posts', 'id', postId] })
    },
    onError: (_error, _commentId, context) => {
      if (context?.prevSearchData) {
        context.prevSearchData.forEach(([key, data]) => {
          queryClient.setQueryData(key, data)
        })
      }
      if (context?.prevCommentsData) {
        context.prevCommentsData.forEach(([key, data]) => {
          queryClient.setQueryData(key, data)
        })
      }
    },
  })
}
