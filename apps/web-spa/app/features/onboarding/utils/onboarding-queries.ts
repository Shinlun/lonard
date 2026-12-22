import type { TourId } from './tours'
import { usersControllerCompleteTour, usersControllerResetTours } from '@lonestone/openapi-generator'
import { useMutation } from '@tanstack/react-query'
import { authClient } from '@/lib/auth-client'

export function useCompleteTour() {
  const { refetch: refetchSession } = authClient.useSession()

  return useMutation({
    mutationFn: async (tourId: TourId) => {
      const { response } = await usersControllerCompleteTour({ path: { tourId } })

      if (!response.ok) {
        throw new Error('Failed to complete tour')
      }
    },
    onSuccess: async () => {
      await refetchSession()
    },
  })
}

export function useResetTours() {
  const { refetch: refetchSession } = authClient.useSession()

  return useMutation({
    mutationFn: async () => {
      const { response } = await usersControllerResetTours()

      if (!response.ok) {
        throw new Error('Failed to reset tours')
      }
    },
    onSuccess: async () => {
      await refetchSession()
    },
  })
}
