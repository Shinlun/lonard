import type { CreatePostSchema } from '@lonestone/openapi-generator'
import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@lonestone/ui/components/primitives/dialog'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@lonestone/ui/components/primitives/form'
import { Input } from '@lonestone/ui/components/primitives/input'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useCreatePost } from '@/queries/posts'

interface PostCreateFormProps extends DialogProps {}

export default function PostCreateForm({ ...props }: PostCreateFormProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'post-create-form' })

  const form = useForm<CreatePostSchema>()

  const { mutate: createPost, isPending, isSuccess, isError, error, data: newPost } = useCreatePost()

  const handleSubmit = async (data: CreatePostSchema) => {
    await createPost(data)
  }

  return (
    <Dialog {...props}>
      <DialogContent className="min-w-3/4">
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
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
