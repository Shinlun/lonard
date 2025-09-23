import type { CreateRelationSchema } from '@lonestone/openapi-generator'
import { relationsControllerCreate, relationsControllerRemove } from '@lonestone/openapi-generator'
import { useMutation } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'

export function useCreateRelation(memberId: string) {
  return useMutation({
    mutationFn: async (data: CreateRelationSchema) => {
      const { error } = await relationsControllerCreate({ path: { memberId }, body: data })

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

export function useDeleteRelation(memberId: string) {
  return useMutation({
    mutationFn: async (relationId: string) => {
      const { error } = await relationsControllerRemove({ path: { memberId, id: relationId } })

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
