import { notificationsControllerGetNotifications } from '@lonestone/openapi-generator'
import { useQuery } from '@tanstack/react-query'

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
