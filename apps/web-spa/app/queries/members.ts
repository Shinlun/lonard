import type { CreateMemberSchema, UpdateMemberSchema } from '@lonestone/openapi-generator'
import { SortingToString } from '@lonestone/nzoth/client'
import { membersControllerCreate, membersControllerGetById, membersControllerGetGenealogyTree, membersControllerGetPosts, membersControllerGetStats, membersControllerRemove, membersControllerSearch, membersControllerUpdate } from '@lonestone/openapi-generator'
import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'

export function useSearchMembers(search: string, offset: number, pageSize: number, hasAccount?: boolean) {
  return useQuery({
    queryKey: ['members', search, offset, pageSize, hasAccount],
    queryFn: async () => {
      const { data: members, error } = await membersControllerSearch({
        query: {
          search,
          sort: SortingToString([
            { property: 'firstName', direction: 'asc' },
            { property: 'lastName', direction: 'asc' },
          ]),
          offset,
          pageSize,
          hasAccount,
        },
      })

      if (error) {
        throw error
      }

      return members
    },
  })
}

export function useGetMembersStats() {
  return useQuery({
    queryKey: ['members', 'stats'],
    queryFn: async () => {
      const { data: stats, error } = await membersControllerGetStats()

      if (error) {
        throw error
      }

      return stats
    },
  })
}

export function useGetMemberById(id: string) {
  return useQuery({
    queryKey: ['members', 'id', id],
    queryFn: async () => {
      const { data: member, error } = await membersControllerGetById({ path: { id } })

      if (error) {
        throw error
      }

      return member
    },
  })
}

export function useCreateMember() {
  return useMutation({
    mutationFn: async (data: CreateMemberSchema) => {
      const { data: member, error } = await membersControllerCreate({ body: data })

      if (error) {
        throw error
      }

      return member
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members'] })
      queryClient.invalidateQueries({ queryKey: ['members', 'stats'] })
      queryClient.invalidateQueries({ queryKey: ['events'] })
    },
  })
}

export function useUpdateMember(id: string) {
  return useMutation({
    mutationFn: async (data: UpdateMemberSchema) => {
      const { data: member, error } = await membersControllerUpdate({ path: { id }, body: data })

      if (error) {
        throw error
      }

      return member
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members'] })
      queryClient.invalidateQueries({ queryKey: ['members', 'id', id] })
      queryClient.invalidateQueries({ queryKey: ['events'] })
    },
  })
}

export function useRemoveMember(id: string) {
  return useMutation({
    mutationFn: async () => {
      const { error } = await membersControllerRemove({ path: { id } })

      if (error) {
        throw error
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members', 'id', id] })
      queryClient.invalidateQueries({ queryKey: ['events'] })
    },
  })
}

export function useGetMemberPosts(id: string, offset: number, pageSize: number) {
  return useInfiniteQuery({
    queryKey: ['members', 'id', id, 'posts', offset, pageSize],
    queryFn: async ({ pageParam }) => {
      const { data: posts, error } = await membersControllerGetPosts({ path: { id }, query: { offset: pageParam?.offset, pageSize: pageParam?.pageSize } })

      if (error) {
        throw error
      }

      return posts
    },
    enabled: Boolean(id),
    initialPageParam: { offset, pageSize },
    getNextPageParam: lastPage => lastPage?.meta && lastPage.meta.hasMore ? { offset: lastPage?.meta.offset + lastPage?.meta.pageSize, pageSize: lastPage?.meta.pageSize } : undefined,
  })
}

export function useGetGenealogyTree(rootMemberId: string | undefined) {
  return useQuery({
    queryKey: ['members', 'genealogy-tree', rootMemberId],
    enabled: Boolean(rootMemberId),
    queryFn: async () => {
      if (!rootMemberId) {
        return []
      }

      const { data: genealogyTree, error } = await membersControllerGetGenealogyTree({ path: { id: rootMemberId } })

      if (error) {
        throw error
      }

      return genealogyTree
    },
  })
}
