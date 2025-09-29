import type { CreatePostSchema } from '@lonestone/openapi-generator'
import { postsControllerCreate } from '@lonestone/openapi-generator'
import { useMutation } from '@tanstack/react-query'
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
    },
  })
}
