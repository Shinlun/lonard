import type { CreatePostSchema, PostSchema, UpdatePostSchema } from '@lonestone/openapi-generator'
import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import { MarkdownEditor } from '@lonestone/ui/components/layout/MarkdownEditor'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@lonestone/ui/components/primitives/dialog'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@lonestone/ui/components/primitives/form'
import { Input } from '@lonestone/ui/components/primitives/input'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { Loader2, Trash2 } from '@lonestone/ui/icons'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useUploadFiles } from '@/queries/media'
import { useCreatePost, useDeletePost, useGetDraft, useUpdatePost } from '@/queries/posts'

interface PostCreateFormProps extends DialogProps {
  onOpenChange: (open: boolean) => void
  onPostCreate: (post: PostSchema) => void
}

export default function PostCreateForm({ onOpenChange, onPostCreate, ...props }: PostCreateFormProps) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'post-create-form' })

  const { data: draftPost } = useGetDraft()

  const form = useForm<CreatePostSchema | UpdatePostSchema>({
    defaultValues: {
      title: '',
      content: '',
      mediaIds: [],
    },
  })

  useEffect(() => {
    if (draftPost) {
      form.reset({
        title: draftPost?.title ?? '',
        content: draftPost?.content ?? '',
        mediaIds: draftPost?.medias.map(media => media.id) ?? [],
      })
    }
  }, [draftPost, form])

  const {
    mutate: createPost,
    isPending: isCreatingPost,
    isSuccess: isCreatingPostSuccess,
    isError: isCreatingPostError,
    error: creatingPostError,
    data: newPost,
  } = useCreatePost()

  const {
    mutate: updatePost,
    isPending: isUpdatingPost,
    isSuccess: isUpdatingPostSuccess,
    isError: isUpdatingPostError,
    error: updatingPostError,
    data: updatedPost,
  } = useUpdatePost(draftPost?.id ?? '')

  const {
    mutate: uploadMultipleFiles,
    isPending: isUploadingMultipleFiles,
    isSuccess: isUploadingMultipleFilesSuccess,
    isError: isUploadingMultipleFilesError,
    error: uploadMultipleFilesError,
  } = useUploadFiles({
    purpose: draftPost ? 'post' : 'gallery',
    postId: draftPost?.id,
  })

  const {
    mutate: deletePost,
    isPending: isDeletingPost,
    isSuccess: isDeletingPostSuccess,
    isError: isDeletingPostError,
    error: deletingPostError,
  } = useDeletePost(draftPost?.id ?? '')

  const handleSubmit = async (data: CreatePostSchema) => {
    // eslint-disable-next-line no-console
    console.log(data)
    // await createPost(data)
  }

  const handleDiscardDraft = async () => {
    await deletePost()
  }

  const loading = isCreatingPost || isUploadingMultipleFiles || isUpdatingPost || isDeletingPost

  const isError = isCreatingPostError || isUploadingMultipleFilesError || isUpdatingPostError || isDeletingPostError
  const isSuccess = isCreatingPostSuccess || isUploadingMultipleFilesSuccess || isUpdatingPostSuccess || isDeletingPostSuccess
  const error = creatingPostError || uploadMultipleFilesError || updatingPostError || deletingPostError

  useEffect(() => {
    if (isSuccess) {
      let messageKey = 'success'

      if (isCreatingPostSuccess) {
        messageKey = 'create-success'
      }
      if (isUpdatingPostSuccess) {
        messageKey = 'update-success'
      }
      if (isUploadingMultipleFilesSuccess) {
        messageKey = 'upload-success'
      }
      if (isDeletingPostSuccess) {
        messageKey = 'discard-success'
      }

      toast.success(t(messageKey))
      onOpenChange(false)
      form.reset({
        title: '',
        content: '',
        mediaIds: [],
      })
    }
    if (isError) {
      toast.error(t('error', { error: error instanceof Error ? error.message : 'Unknown error' }))
    }
  }, [
    isSuccess,
    isCreatingPostSuccess,
    isUpdatingPostSuccess,
    isUploadingMultipleFilesSuccess,
    isDeletingPostSuccess,
    isError,
    error,
    onOpenChange,
    t,
    form,
  ])

  return (
    <Dialog {...props} onOpenChange={onOpenChange}>
      <DialogContent className="min-w-3/4">
        <DialogHeader>
          <DialogTitle>{draftPost ? t('draft-title') : t('title')}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)}>
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required={false} optionalText={t('optional')}>{t('post-title')}</FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value ?? undefined} placeholder={t('post-title-placeholder')} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="content"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required={false} optionalText={t('optional')}>{t('post-content')}</FormLabel>
                    <FormControl>
                      <MarkdownEditor
                        onChange={field.onChange}
                        placeholder={t('post-content-placeholder')}
                        defaultValue={draftPost?.content ?? undefined}
                        language={i18n.language as 'fr' | 'en' | 'it' | 'kr' | 'pl' || 'fr'}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </form>
        </Form>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={loading} type="button">
            {t('cancel')}
          </Button>

          <div className="flex flex-row gap-2">
            {draftPost && (
              <Button variant="destructive" onClick={handleDiscardDraft} disabled={loading} type="button">
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {!loading && <Trash2 className="w-4 h-4" />}
                {t('discard')}
              </Button>
            )}

            <Button disabled={loading} type="submit">
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {t('save')}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
