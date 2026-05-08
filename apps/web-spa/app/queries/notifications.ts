import type { NotificationSchema } from '@lonestone/openapi-generator'
import { notificationsControllerArchiveNotification, notificationsControllerArchiveNotifications, notificationsControllerGetNotifications } from '@lonestone/openapi-generator'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { io } from 'socket.io-client'
import { queryClient } from '@/lib/query-client'

// Keep in sync with NotificationsWebsocketEvents in
// apps/api/src/modules/notifications/notifications.websocket.ts
const NEW_NOTIFICATION_EVENT = 'newNotification'
const DELETE_NOTIFICATION_EVENT = 'deleteNotification'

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

export function useNotificationsSocket(memberId: string | undefined) {
  useEffect(() => {
    if (!memberId) {
      return
    }

    // Authentication is performed server-side from the better-auth session cookie
    // that the browser attaches via withCredentials.
    const socket = io(`${import.meta.env.VITE_API_URL}/notifications`, {
      withCredentials: true,
    })

    socket.on(NEW_NOTIFICATION_EVENT, (notification: NotificationSchema) => {
      queryClient.setQueryData<NotificationSchema[]>(['notifications'], (prev) => {
        const next = prev ?? []
        if (next.some(existing => existing.id === notification.id)) {
          return next
        }
        return [notification, ...next]
      })
    })

    socket.on(DELETE_NOTIFICATION_EVENT, (notificationId: string) => {
      queryClient.setQueryData<NotificationSchema[]>(['notifications'], (prev) => {
        if (!prev) {
          return prev
        }
        return prev.filter(existing => existing.id !== notificationId)
      })
    })

    return () => {
      socket.off(NEW_NOTIFICATION_EVENT)
      socket.off(DELETE_NOTIFICATION_EVENT)
      socket.disconnect()
    }
  }, [memberId])
}
