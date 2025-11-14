import type { CreatePostSchema, UpdatePostSchema } from '@lonestone/openapi-generator'
import type { ApiError } from '@/types/errors'
import { postsControllerCreate, postsControllerGetDraft, postsControllerPublish, postsControllerRemove, postsControllerUpdate } from '@lonestone/openapi-generator'
import { useMutation, useQuery } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'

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

export function usePublishPost(id: string) {
  return useMutation({
    mutationFn: async () => {
      const { data: post, error } = await postsControllerPublish({ path: { id } })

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

export function useDeletePost(id: string) {
  return useMutation({
    mutationFn: async () => {
      const { error } = await postsControllerRemove({ path: { id } })

      if (error) {
        throw error
      }
    },
    onSuccess: () => {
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
