import { useMutation } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'

/** Languages of the demo content: a subset of the interface languages. */
export type DemoLanguage = 'fr' | 'en' | 'kr'

interface RestoreDemoResponse {
  success: boolean
  message: string
}

/**
 * Restores the demo environment to its frozen dataset, in the given language. Admin-only and only
 * enabled server-side when the API runs in the demo environment. Uses a raw
 * fetch (like media uploads) so it works without regenerating the OpenAPI SDK.
 */
export function useRestoreDemo() {
  return useMutation({
    mutationFn: async (language: DemoLanguage): Promise<RestoreDemoResponse> => {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/admin/demo/restore?language=${language}`, {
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
