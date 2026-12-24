import type { MemberRelationSchema, UpdateRelationSchema } from '@lonestone/openapi-generator'
import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import { DatePicker } from '@lonestone/ui/components/layout/inputs/DatePicker'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@lonestone/ui/components/primitives/dialog'
import { Form, FormControl, FormItem, FormLabel } from '@lonestone/ui/components/primitives/form'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { Loader2 } from '@lonestone/ui/icons'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes'
import { useUpdateRelation } from '@/queries/relations'

interface MemberEditRelationFormProps extends DialogProps {
  relation: MemberRelationSchema
  title: string
  onOpenChange: (open: boolean) => void
}

export default function MemberEditRelationForm({ relation, title, onOpenChange, ...props }: MemberEditRelationFormProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'member-family-infos-edit-form' })

  const form = useForm<UpdateRelationSchema>({
    defaultValues: {
      startedAt: relation.startedAt,
      endedAt: relation.endedAt,
    },
  })
  useUnsavedChanges(form.formState.isDirty)

  const { mutate: updateRelation, isPending, isSuccess, isError, error } = useUpdateRelation()

  const handleSubmit = async (data: UpdateRelationSchema) => {
    await updateRelation({ id: relation.id, data })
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

  return (
    <Dialog {...props} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {title}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <Controller
              control={form.control}
              name="startedAt"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required={false} optionalText={t('optional')}>
                    {t('started-at')}
                  </FormLabel>
                  <FormControl>
                    <DatePicker
                      value={field.value ? new Date(field.value) : undefined}
                      onChange={date => field.onChange(date ?? null)}
                      clearable
                      clearableTooltip={t('clear-date')}
                      placeholder={t('select-date')}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <Controller
              control={form.control}
              name="endedAt"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required={false} optionalText={t('optional')}>
                    {t('ended-at')}
                  </FormLabel>
                  <FormControl>
                    <DatePicker
                      value={field.value ? new Date(field.value) : undefined}
                      onChange={date => field.onChange(date ?? null)}
                      clearable
                      clearableTooltip={t('clear-date')}
                      placeholder={t('select-date')}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending} type="button">
                {t('cancel')}
              </Button>
              <Button disabled={isPending} type="submit">
                {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                {t('save')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
