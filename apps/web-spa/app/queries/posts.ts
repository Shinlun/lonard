import type { CreatePostSchema, PostPaginatedSchema, PublishPostSchema, UpdatePostSchema } from '@lonestone/openapi-generator'
import type { InfiniteData } from '@tanstack/react-query'
import type { ApiError } from '@/types/errors'
import { postsControllerCreate, postsControllerGetById, postsControllerGetDraft, postsControllerGetPosts, postsControllerPublish, postsControllerRemove, postsControllerSearch, postsControllerUpdate } from '@lonestone/openapi-generator'
import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'

function removePostFromTimelineCache(id: string): void {
  queryClient.setQueriesData<InfiniteData<PostPaginatedSchema>>(
    { queryKey: ['posts', 'search'] },
    (old) => {
      if (!old) {
        return old
      }

      return {
        ...old,
        pages: old.pages.map(page =>
          page
            ? { ...page, data: page.data.filter(post => post.id !== id) }
            : page,
        ),
      }
    },
  )
}

export function useGetPosts(offset: number, pageSize: number) {
  return useQuery({
    queryKey: ['posts', offset, pageSize],
    queryFn: async () => {
      const { data: posts, error } = await postsControllerGetPosts({ query: { offset, pageSize } })

      if (error) {
        throw error
      }

      return posts
    },
  })
}

export function useSearchPosts(search: string, offset: number, pageSize: number) {
  return useInfiniteQuery({
    queryKey: ['posts', 'search', search],
    queryFn: async ({ pageParam }) => {
      const { data: posts, error } = await postsControllerSearch({ query: { offset: pageParam?.offset, pageSize: pageParam?.pageSize, search } })
      if (error) {
        throw error
      }
      return posts
    },
    initialPageParam: { offset, pageSize },
    getNextPageParam: lastPage => lastPage?.meta && lastPage.meta.hasMore ? { offset: lastPage?.meta.offset + lastPage?.meta.pageSize, pageSize: lastPage?.meta.pageSize } : undefined,
  })
}

export function useGetPostById(id: string) {
  return useQuery({
    queryKey: ['posts', 'id', id],
    queryFn: async () => {
      const { data: post, error } = await postsControllerGetById({ path: { id } })

      if (error && (error as ApiError).statusCode === 404) {
        return null
      }

      if (error) {
        throw error
      }

      return post
    },
    enabled: !!id,
  })
}

export function useCreatePost() {
  return useMutation({
    mutationFn: async (data: CreatePostSchema) => {
      const { data: post, error } = await postsControllerCreate({ body: data })

      if (error) {
        throw error
      }

      return post
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] })
      queryClient.invalidateQueries({ queryKey: ['posts', 'draft'] })
    },
  })
}

export function useUpdatePost(id: string) {
  return useMutation({
    mutationFn: async (data: UpdatePostSchema) => {
      const { data: post, error } = await postsControllerUpdate({ path: { id }, body: data })

      if (error) {
        throw error
      }

      return post
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] })
      queryClient.invalidateQueries({ queryKey: ['posts', 'id', id] })
      queryClient.invalidateQueries({ queryKey: ['posts', 'draft'] })
    },
  })
}

interface PublishPostParams {
  postId: string
  event?: PublishPostSchema['event']
}

export function usePublishPost() {
  return useMutation({
    mutationFn: async ({ postId, event }: PublishPostParams) => {
      const { data: post, error } = await postsControllerPublish({ path: { id: postId }, body: { event } })

      if (error) {
        throw error
      }

      return post
    },
    onSuccess: (_, { postId }) => {
      queryClient.invalidateQueries({ queryKey: ['posts'] })
      queryClient.invalidateQueries({ queryKey: ['posts', 'id', postId] })
      queryClient.invalidateQueries({ queryKey: ['posts', 'draft'] })
      queryClient.invalidateQueries({ queryKey: ['events'] })
    },
  })
}

export function useDeletePost(id: string) {
  return useMutation({
    mutationFn: async () => {
      const { error } = await postsControllerRemove({ path: { id } })

      if (error) {
        throw error
      }
    },
    onSuccess: () => {
      removePostFromTimelineCache(id)
      queryClient.invalidateQueries({ queryKey: ['posts'] })
      queryClient.invalidateQueries({ queryKey: ['posts', 'id', id] })
      queryClient.invalidateQueries({ queryKey: ['posts', 'draft'] })
    },
  })
}

export function useGetDraft() {
  return useQuery({
    queryKey: ['posts', 'draft'],
    queryFn: async () => {
      const { data: draft, error } = await postsControllerGetDraft()

      if (error && (error as ApiError).statusCode === 404) {
        return null
      }

      if (error) {
        throw error
      }

      return draft
    },
  })
}
