import { SortingToString } from '@lonestone/nzoth/client'
import { membersControllerGetById, membersControllerGetStats, membersControllerSearch } from '@lonestone/openapi-generator'
import { useQuery } from '@tanstack/react-query'

export function useSearchMembers(search: string, offset: number, pageSize: number) {
  return useQuery({
    queryKey: ['members', search, offset, pageSize],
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
