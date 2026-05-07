import { notificationsControllerArchiveNotification, notificationsControllerArchiveNotifications, notificationsControllerGetNotifications } from '@lonestone/openapi-generator'
import { useMutation, useQuery } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'

export function useGetNotifications() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data: notifications, error } = await notificationsControllerGetNotifications()

      if (error) {
        throw error
      }

      return notifications
    },
  })
}

export function useArchiveNotification(id: string) {
  return useMutation({
    mutationFn: async () => {
      const { error } = await notificationsControllerArchiveNotification({ path: { id } })

      if (error) {
        throw error
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

export function useArchiveNotifications() {
  return useMutation({
    mutationFn: async () => {
      const { error } = await notificationsControllerArchiveNotifications()

      if (error) {
        throw error
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}
