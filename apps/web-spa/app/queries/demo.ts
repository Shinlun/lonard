import { useMutation } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'

interface RestoreDemoResponse {
  success: boolean
  message: string
}

/**
 * Restores the demo environment to its frozen dataset. Admin-only and only
 * enabled server-side when the API runs in the demo environment. Uses a raw
 * fetch (like media uploads) so it works without regenerating the OpenAPI SDK.
 */
export function useRestoreDemo() {
  return useMutation({
    mutationFn: async (): Promise<RestoreDemoResponse> => {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/admin/demo/restore`, {
        method: 'POST',
        credentials: 'include',
      })

      if (!response.ok) {
        throw new Error('Failed to restore demo')
      }

      return (await response.json()) as RestoreDemoResponse
    },
    onSuccess: () => {
      queryClient.clear()
    },
  })
}
