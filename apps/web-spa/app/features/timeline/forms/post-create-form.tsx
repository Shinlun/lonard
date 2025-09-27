import type { CreatePostSchema } from '@lonestone/openapi-generator'
import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@lonestone/ui/components/primitives/dialog'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

interface PostCreateFormProps extends DialogProps {}

export default function PostCreateForm({ ...props }: PostCreateFormProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'post-create-form' })

  const form = useForm<CreatePostSchema>()

  return (
    <Dialog {...props}>
      <DialogContent className="min-w-3/4">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  )
}
