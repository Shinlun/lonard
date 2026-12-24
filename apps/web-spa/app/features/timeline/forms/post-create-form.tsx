import type { CreatePostSchema, PostSchema, PublishPostSchema, UpdatePostSchema } from '@lonestone/openapi-generator'
import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import { DatePicker } from '@lonestone/ui/components/layout/inputs/DatePicker'
import { FileInput } from '@lonestone/ui/components/layout/inputs/FileInput'
import { MarkdownEditor } from '@lonestone/ui/components/layout/MarkdownEditor'
import MediaPreview from '@lonestone/ui/components/layout/MediaPreview'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@lonestone/ui/components/primitives/dialog'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@lonestone/ui/components/primitives/form'
import { Input } from '@lonestone/ui/components/primitives/input'
import { Label } from '@lonestone/ui/components/primitives/label'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { CalendarPlus, Clapperboard, Image, Loader2, Music, Trash2, X } from '@lonestone/ui/icons'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Trans, useTranslation } from 'react-i18next'
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes'
import useDebounce from '@/hooks/useDebounce'
import { queryClient } from '@/lib/query-client'
import { useUploadFiles } from '@/queries/media'
import { useSearchMembers } from '@/queries/members'
import { useCreatePost, useDeletePost, useGetDraft, usePublishPost, useUpdatePost } from '@/queries/posts'
import { mapMembersToMentionOptions } from '../components/member-mentions'

interface PostCreateFormProps extends DialogProps {
  onOpenChange: (open: boolean) => void
  onPostCreate: (post: PostSchema) => void
}

export default function PostCreateForm({ onOpenChange, onPostCreate, ...props }: PostCreateFormProps) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'post-create-form' })

  const { data: draftPost, isLoading: isLoadingDraftPost } = useGetDraft()
  const [mentionSearch, setMentionSearch] = useState('')
  const debouncedMentionSearch = useDebounce(mentionSearch, 250)
  const { data: mentionMembers } = useSearchMembers(debouncedMentionSearch, 0, Number.parseInt(import.meta.env.VITE_AUTOCOMPLETE_SEARCH_RESULTS ?? '10'))
  const mentionOptions = useMemo(() => mapMembersToMentionOptions(mentionMembers?.data), [mentionMembers?.data])

  const form = useForm<CreatePostSchema | UpdatePostSchema>({
    defaultValues: {
      title: '',
      content: '',
      mediaIds: [],
    },
  })
  useUnsavedChanges(form.formState.isDirty)

  const [addEvent, setAddEvent] = useState(false)
  const [eventStartDate, setEventStartDate] = useState<Date | undefined>(undefined)
  const [eventEndDate, setEventEndDate] = useState<Date | undefined>(undefined)

  const isFirstRender = useRef(true)
  const lastSavedState = useRef<string>(JSON.stringify({
    title: form.getValues('title'),
    content: form.getValues('content'),
    mediaIds: form.getValues('mediaIds'),
    draft: true,
  }))

  const [formLoaded, setFormLoaded] = useState(false)
  useEffect(() => {
    if (isLoadingDraftPost) {
      return
    }

    if (draftPost && lastSavedState.current !== JSON.stringify({
      title: draftPost?.title ?? '',
      content: draftPost?.content ?? '',
      mediaIds: draftPost?.medias.map(media => media.id) ?? [],
      draft: true,
    })) {
      form.reset({
        title: draftPost?.title ?? '',
        content: draftPost?.content ?? '',
        mediaIds: draftPost?.medias.map(media => media.id) ?? [],
      })
    }
    // eslint-disable-next-line react-hooks-extra/no-direct-set-state-in-use-effect
    setFormLoaded(true)
  }, [draftPost, form, isLoadingDraftPost])

  const {
    mutate: createPost,
    mutateAsync: createPostAsync,
    isPending: isCreatingPost,
    isSuccess: isCreatingPostSuccess,
    isError: isCreatingPostError,
    error: creatingPostError,
  } = useCreatePost()

  const {
    mutate: updatePost,
    isPending: isUpdatingPost,
    isSuccess: isUpdatingPostSuccess,
    isError: isUpdatingPostError,
    error: updatingPostError,
  } = useUpdatePost(draftPost?.id ?? '')

  const {
    mutate: uploadMultipleFiles,
    isPending: isUploadingMultipleFiles,
    isSuccess: isUploadingMultipleFilesSuccess,
    isError: isUploadingMultipleFilesError,
    error: uploadMultipleFilesError,
    data: uploadedFiles,
  } = useUploadFiles({
    purpose: draftPost ? 'post' : 'gallery',
    postId: draftPost?.id,
  })

  const {
    mutateAsync: publishPostAsync,
    isPending: isPublishingPost,
    isSuccess: isPublishingPostSuccess,
    isError: isPublishingPostError,
    error: publishingPostError,
  } = usePublishPost()

  const {
    mutateAsync: deletePostAsync,
    isPending: isDeletingPost,
    isSuccess: isDeletingPostSuccess,
    isError: isDeletingPostError,
    error: deletingPostError,
  } = useDeletePost(draftPost?.id ?? '')

  const handleSubmit = useCallback(async (data: CreatePostSchema | UpdatePostSchema) => {
    try {
      let postId = draftPost?.id
      if (!postId) {
        const created = await createPostAsync(data as CreatePostSchema)
        postId = created?.id
      }

      if (!postId) {
        return
      }

      const event: PublishPostSchema['event'] = addEvent && eventStartDate && eventEndDate
        ? { startDate: eventStartDate.toISOString(), endDate: eventEndDate.toISOString() }
        : undefined

      await publishPostAsync({ postId, event })

      queryClient.setQueryData(['posts', 'draft'], null)
      lastSavedState.current = JSON.stringify({
        title: '',
        content: '',
        mediaIds: [],
        draft: true,
      })
      form.reset({
        title: '',
        content: '',
        mediaIds: [],
      })
      setAddEvent(false)
      setEventStartDate(undefined)
      setEventEndDate(undefined)
      onOpenChange(false)
    }
    catch {
      // Errors are surfaced through the toast effect via isError flags.
    }
  }, [draftPost, createPostAsync, publishPostAsync, form, onOpenChange, addEvent, eventStartDate, eventEndDate])

  const handleAutoSave = useCallback(async (data: CreatePostSchema | UpdatePostSchema) => {
    if (draftPost) {
      await updatePost(data as UpdatePostSchema)
    }
    else {
      await createPost(data as CreatePostSchema)
    }
  }, [draftPost, updatePost, createPost])

  const handleDiscardDraft = async () => {
    try {
      await deletePostAsync()

      queryClient.setQueryData(['posts', 'draft'], null)
      lastSavedState.current = JSON.stringify({
        title: '',
        content: '',
        mediaIds: [],
        draft: true,
      })
      form.reset({
        title: '',
        content: '',
        mediaIds: [],
      })
      onOpenChange(false)
    }
    catch {
      // Errors are surfaced through the toast effect via isError flags.
    }
  }

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault()
    const files = e.target.files

    if (!files) {
      return
    }

    if (!draftPost) {
      await createPost({
        title: form.getValues('title'),
        content: form.getValues('content'),
        mediaIds: uploadedFiles?.map(file => file.id) ?? [],
        draft: true,
      })
    }

    await uploadMultipleFiles(Array.from(files))
  }

  useEffect(() => {
    if (uploadedFiles) {
      form.setValue('mediaIds', [
        ...new Set([
          ...(draftPost?.medias.map(media => media.id) ?? []),
          ...uploadedFiles.map(file => file.id),
        ]),
      ])
    }
  }, [uploadedFiles, form, draftPost])

  const postMedias = useMemo(() => {
    if (!draftPost) {
      return []
    }

    return draftPost.medias
  }, [draftPost])

  const loading = isCreatingPost || isUploadingMultipleFiles || isUpdatingPost || isDeletingPost || isPublishingPost

  const isError = isCreatingPostError || isUploadingMultipleFilesError || isUpdatingPostError || isDeletingPostError || isPublishingPostError
  const isSuccess = isCreatingPostSuccess || isUploadingMultipleFilesSuccess || isUpdatingPostSuccess || isDeletingPostSuccess || isPublishingPostSuccess
  const error = creatingPostError || uploadMultipleFilesError || updatingPostError || deletingPostError || publishingPostError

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
      if (isPublishingPostSuccess) {
        messageKey = 'publish-success'
      }

      toast.success(t(messageKey))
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
    isPublishingPostSuccess,
    isError,
    error,
    t,
  ])

  const debouncedTitle = useDebounce(form.watch('title'), 1500)
  const debouncedContent = useDebounce(form.watch('content'), 1500)
  const debouncedMediaIds = useDebounce(form.watch('mediaIds'), 1500)

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }

    const payload = {
      title: debouncedTitle,
      content: debouncedContent,
      mediaIds: debouncedMediaIds,
      draft: true,
    }

    if (lastSavedState.current === JSON.stringify(payload)) {
      return
    }

    lastSavedState.current = JSON.stringify(payload)

    if (debouncedContent || debouncedMediaIds?.length) {
      handleAutoSave(payload)
    }
  }, [debouncedTitle, debouncedContent, debouncedMediaIds, handleAutoSave])

  return (
    <Dialog {...props} onOpenChange={onOpenChange}>
      <DialogContent className="min-w-3/4">
        {!formLoaded && <Loader2 className="w-4 h-4 animate-spin" />}
        {formLoaded && (
          <>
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
                            value={field.value}
                            language={i18n.language as 'fr' | 'en' | 'it' | 'kr' | 'pl' || 'fr'}
                            mentionOptions={mentionOptions}
                            onMentionSearchChange={query => setMentionSearch(query ?? '')}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FileInput
                    mediaTypes={['image', 'video', 'audio']}
                    onChange={handleUploadFiles}
                    className="w-fit p-3 bg-muted-foreground/10"
                    multiple
                  >
                    <span className="text-sm flex items-center gap-2">
                      <Trans
                        i18nKey="post-create-form.post-media-subtitle"
                        components={{
                          imageIcon: <Image className="w-4 h-4" />,
                          videoIcon: <Clapperboard className="w-4 h-4" />,
                          musicIcon: <Music className="w-4 h-4" />,
                        }}
                      />
                    </span>
                  </FileInput>

                  {postMedias.length > 0 && (
                    <MediaPreview medias={postMedias} className="mx-auto" />
                  )}

                  <div className="space-y-3">
                    {!addEvent && (
                      <Button
                        type="button"
                        variant="outline"
                        className="w-fit"
                        onClick={() => {
                          const now = new Date()
                          setEventStartDate(now)
                          setEventEndDate(new Date(now.getTime() + 2 * 60 * 60 * 1000))
                          setAddEvent(true)
                        }}
                      >
                        <CalendarPlus className="w-4 h-4" />
                        {t('add-calendar-event')}
                      </Button>
                    )}

                    {addEvent && (
                      <div className="space-y-4 rounded-md border p-3">
                        <div className="flex items-center justify-between">
                          <Label>{t('calendar-event')}</Label>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setAddEvent(false)
                              setEventStartDate(undefined)
                              setEventEndDate(undefined)
                            }}
                            aria-label={t('remove-calendar-event')}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md">
                          <div className="space-y-2">
                            <Label>{t('event-start-date')}</Label>
                            <DatePicker
                              value={eventStartDate}
                              pickerMode="datetime"
                              clearable
                              onChange={setEventStartDate}
                            />
                          </div>

                          <div className="space-y-2">
                            <Label>{t('event-end-date')}</Label>
                            <DatePicker
                              value={eventEndDate}
                              pickerMode="datetime"
                              clearable
                              onChange={setEventEndDate}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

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

                      <Button
                        disabled={loading || (!form.getValues('title') && !form.getValues('content') && !form.getValues('mediaIds')?.length) || (addEvent && (!eventStartDate || !eventEndDate))}
                        type="submit"
                        className="bg-gradient-to-br from-primary to-primary/80 hover:from-primary/80 hover:to-primary"
                      >
                        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                        {t('save')}
                      </Button>
                    </div>
                  </DialogFooter>
                </div>
              </form>
            </Form>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
