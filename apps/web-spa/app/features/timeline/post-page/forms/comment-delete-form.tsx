import type { CommentSchema } from '@lonestone/openapi-generator'
import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@lonestone/ui/components/primitives/dialog'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { Loader2 } from '@lonestone/ui/icons'
import { useEffect } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { useDeleteComment } from '@/queries/comments'
import { getMarkdownTextPreview } from '../../components/member-mentions'

interface CommentDeleteFormProps extends DialogProps {
  comment: CommentSchema
  postId: string
  onOpenChange: (open: boolean) => void
}

export default function CommentDeleteForm({ comment, postId, onOpenChange, ...props }: CommentDeleteFormProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'comment-delete-form' })
  const { mutate: deleteComment, isPending, isSuccess, isError, error } = useDeleteComment(postId)

  const handleSubmit = () => {
    deleteComment(comment.id)
  }

  useEffect(() => {
    if (isSuccess) {
      toast.success(t('success'))
      onOpenChange(false)
    }
    if (isError) {
      toast.error(t('error', { error: error instanceof Error ? error.message : 'Unknown error' }))
    }
  }, [isSuccess, isError, error, onOpenChange, t])

  const commentPreview = getMarkdownTextPreview(comment.content, 50)
  const descriptionContent = commentPreview || t('this-comment')

  return (
    <Dialog {...props} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>
            <Trans
              i18nKey="comment-delete-form.description"
              components={{ b: <span className="font-bold text-primary" /> }}
              values={{ content: descriptionContent }}
            />
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending}>
            {t('cancel')}
          </Button>
          <Button variant="destructive" onClick={handleSubmit} disabled={isPending}>
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {t('save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
