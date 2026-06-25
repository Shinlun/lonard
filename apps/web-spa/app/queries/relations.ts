import type { CreateRelationSchema, UpdateRelationSchema } from '@lonestone/openapi-generator'
import { relationsControllerCreate, relationsControllerRemove, relationsControllerUpdate } from '@lonestone/openapi-generator'
import { useMutation } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'

export function useCreateRelation() {
  return useMutation({
    mutationFn: async (data: CreateRelationSchema) => {
      const { error } = await relationsControllerCreate({ body: data })

      if (error) {
        throw error
      }
    },
    onSuccess: () => {
      // We need to invalidate all members details queries because we don't have both members ids in this callback
      queryClient.invalidateQueries({ queryKey: ['members', 'id'] })
      // We need to invalidate all members because of generation count update
      queryClient.invalidateQueries({ queryKey: ['members'] })
    },
  })
}

interface UpdateRelationVariables {
  id: string
  data: UpdateRelationSchema
}

export function useUpdateRelation() {
  return useMutation({
    mutationFn: async ({ id, data }: UpdateRelationVariables) => {
      const { error } = await relationsControllerUpdate({ path: { id }, body: data })

      if (error) {
        throw error
      }
    },
    onSuccess: () => {
      // We need to invalidate all members details queries because we don't have both members ids in this callback
      queryClient.invalidateQueries({ queryKey: ['members', 'id'] })
    },
  })
}

export function useDeleteRelation() {
  return useMutation({
    mutationFn: async (relationId: string) => {
      const { error } = await relationsControllerRemove({ path: { id: relationId } })

      if (error) {
        throw error
      }
    },
    onSuccess: () => {
      // We need to invalidate all members details queries because we don't have both members ids in this callback
      queryClient.invalidateQueries({ queryKey: ['members', 'id'] })
      // We need to invalidate all members because of generation count update
      queryClient.invalidateQueries({ queryKey: ['members'] })
    },
  })
}
