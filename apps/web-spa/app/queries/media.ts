import type { MediaSchema } from '@lonestone/openapi-generator'
import { useMutation } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'

export function useUploadFile(options?: { purpose?: 'avatar' | 'post' | 'gallery', entityId?: string }) {
  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData()
      formData.append('file', file, file.name)

      if (options?.purpose) {
        formData.append('purpose', options.purpose)
      }
      if (options?.entityId) {
        formData.append('entityId', options.entityId)
      }

      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/media/single`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      })

      if (!response.ok) {
        throw new Error('Failed to upload file')
      }

      return (await response.json()) as MediaSchema
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['media', data?.id] })
      queryClient.invalidateQueries({ queryKey: ['members', 'id', options?.entityId ?? data?.uploadedBy] })
    },
  })
}
