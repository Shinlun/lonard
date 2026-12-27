import type { PostSchema, UpdatePostSchema } from '@lonestone/openapi-generator'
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
import { CalendarPlus, Clapperboard, Image, Loader2, Music, X } from '@lonestone/ui/icons'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Trans, useTranslation } from 'react-i18next'
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes'
import useDebounce from '@/hooks/useDebounce'
import { useUploadFiles } from '@/queries/media'
import { useSearchMembers } from '@/queries/members'
import { useGetPostById, useUpdatePost } from '@/queries/posts'
import { mapMembersToMentionOptions } from '../components/member-mentions'

interface PostEditFormProps extends DialogProps {
  postId: string
  onOpenChange: (open: boolean) => void
  onPostUpdate?: (post: PostSchema) => void
}

export default function PostEditForm({ postId, onOpenChange, onPostUpdate, ...props }: PostEditFormProps) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'post-edit-form' })

  const { data: post, isLoading: isLoadingPost } = useGetPostById(postId)
  const [mentionSearch, setMentionSearch] = useState('')
  const debouncedMentionSearch = useDebounce(mentionSearch, 250)
  const { data: mentionMembers } = useSearchMembers(debouncedMentionSearch, 0, Number.parseInt(import.meta.env.VITE_AUTOCOMPLETE_SEARCH_RESULTS ?? '10'))
  const mentionOptions = useMemo(() => mapMembersToMentionOptions(mentionMembers?.data), [mentionMembers?.data])

  const form = useForm<UpdatePostSchema>({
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

  const [formLoaded, setFormLoaded] = useState(false)
  useEffect(() => {
    if (isLoadingPost) {
      return
    }

    if (post) {
      form.reset({
        title: post.title ?? '',
        content: post.content ?? '',
        mediaIds: post.medias.map(media => media.id) ?? [],
      })

      if (post.event) {
        setAddEvent(true)
        setEventStartDate(new Date(post.event.startDate))
        setEventEndDate(new Date(post.event.endDate))
      }
    }
    // eslint-disable-next-line react-hooks-extra/no-direct-set-state-in-use-effect
    setFormLoaded(true)
  }, [post, form, isLoadingPost])

  const {
    mutateAsync: updatePost,
    isPending: isUpdatingPost,
    isSuccess: isUpdatingPostSuccess,
    isError: isUpdatingPostError,
    error: updatingPostError,
  } = useUpdatePost(postId)

  const {
    mutate: uploadMultipleFiles,
    isPending: isUploadingMultipleFiles,
    isSuccess: isUploadingMultipleFilesSuccess,
    isError: isUploadingMultipleFilesError,
    error: uploadMultipleFilesError,
    data: uploadedFiles,
  } = useUploadFiles({
    purpose: 'post',
    postId,
  })

  const handleSubmit = async (data: UpdatePostSchema) => {
    const hadEvent = !!post?.event

    let event: UpdatePostSchema['event']
    if (addEvent && eventStartDate && eventEndDate) {
      event = { startDate: eventStartDate.toISOString(), endDate: eventEndDate.toISOString() }
    }
    else if (hadEvent) {
      event = null
    }

    const updatedPost = await updatePost({ ...data, event })
    form.reset({
      title: '',
      content: '',
      mediaIds: [],
    })
    if (updatedPost && onPostUpdate) {
      onPostUpdate(updatedPost)
    }
    setTimeout(() => {
      onOpenChange(false)
    }, 100)
  }

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault()
    const files = e.target.files

    if (!files) {
      return
    }

    await uploadMultipleFiles(Array.from(files))
  }

  useEffect(() => {
    if (uploadedFiles) {
      form.setValue('mediaIds', [
        ...new Set([
          ...(post?.medias.map(media => media.id) ?? []),
          ...uploadedFiles.map(file => file.id),
        ]),
      ])
    }
  }, [uploadedFiles, form, post])

  const postMedias = useMemo(() => {
    if (!post) {
      return []
    }

    return post.medias
  }, [post])

  const loading = isUpdatingPost || isUploadingMultipleFiles

  const isError = isUpdatingPostError || isUploadingMultipleFilesError
  const isSuccess = isUpdatingPostSuccess || isUploadingMultipleFilesSuccess
  const error = updatingPostError || uploadMultipleFilesError

  useEffect(() => {
    if (isSuccess) {
      let messageKey = 'success'

      if (isUpdatingPostSuccess) {
        messageKey = 'update-success'
      }
      if (isUploadingMultipleFilesSuccess) {
        messageKey = 'upload-success'
      }

      toast.success(t(messageKey))
    }
    if (isError) {
      toast.error(t('error', { error: error instanceof Error ? error.message : 'Unknown error' }))
    }
  }, [
    isSuccess,
    isUpdatingPostSuccess,
    isUploadingMultipleFilesSuccess,
    isError,
    error,
    t,
  ])

  return (
    <Dialog {...props} onOpenChange={onOpenChange}>
      <DialogContent className="min-w-3/4">
        {!formLoaded && <Loader2 className="w-4 h-4 animate-spin" />}
        {formLoaded && (
          <>
            <DialogHeader>
              <DialogTitle>{t('title')}</DialogTitle>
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

                    <Button disabled={loading || (addEvent && (!eventStartDate || !eventEndDate))} type="submit">
                      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                      {t('save')}
                    </Button>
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
