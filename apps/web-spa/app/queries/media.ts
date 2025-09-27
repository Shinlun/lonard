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

export function useUploadFiles(options?: { purpose?: 'post' | 'gallery', postId?: string }) {
  return useMutation({
    mutationFn: async (files: File[]) => {
      const formData = new FormData()
      files.forEach(file => formData.append('files', file))

      if (options?.purpose) {
        formData.append('purpose', options.purpose)
      }
      if (options?.postId) {
        formData.append('postId', options.postId)
      }

      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/media/multiple`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      })

      if (!response.ok) {
        throw new Error('Failed to upload files')
      }

      return (await response.json()) as MediaSchema[]
    },
    onSuccess: (data) => {
      data.forEach((media) => {
        queryClient.invalidateQueries({ queryKey: ['media', media.id] })
      })
      queryClient.invalidateQueries({ queryKey: ['posts', 'id', options?.postId] })
    },
  })
}
