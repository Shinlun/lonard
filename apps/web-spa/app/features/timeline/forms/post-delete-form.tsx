import type { PostSchema } from '@lonestone/openapi-generator'
import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@lonestone/ui/components/primitives/dialog'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { Loader2 } from '@lonestone/ui/icons'
import { useEffect } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useDeletePost } from '@/queries/posts'

interface PostDeleteFormProps extends DialogProps {
  post: PostSchema
  onOpenChange: (open: boolean) => void
  onPostDelete?: () => void
}

export default function PostDeleteForm({ post, onOpenChange, onPostDelete, ...props }: PostDeleteFormProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'post-delete-form' })

  const { mutate: deletePost, isPending, isSuccess, isError, error } = useDeletePost(post.id)

  const handleSubmit = async () => {
    await deletePost()
  }

  useEffect(() => {
    if (isSuccess) {
      toast.success(t('success'))
      onOpenChange(false)
      onPostDelete?.()
    }
    if (isError) {
      toast.error(t('error', { error: error instanceof Error ? error.message : 'Unknown error' }))
    }
  }, [isSuccess, isError, error, onOpenChange, t, onPostDelete])

  const postTitle = post.title && post.title.trim() !== '' ? post.title : t('untitled-post')

  return (
    <Dialog {...props} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>
            <Trans
              i18nKey="post-delete-form.description"
              components={{ b: <b className="text-primary" /> }}
              values={{ title: postTitle }}
            />
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>
            {t('cancel')}
          </Button>
          <Button variant="destructive" onClick={handleSubmit} disabled={isPending}>
            {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            {t('save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
