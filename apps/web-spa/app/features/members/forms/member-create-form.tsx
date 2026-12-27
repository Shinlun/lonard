import type { CreateMemberSchema, MemberSchema } from '@lonestone/openapi-generator'
import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import { MemberGenderSchema } from '@lonestone/openapi-generator'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@lonestone/ui/components/primitives/dialog'
import { Form, FormControl, FormItem, FormLabel, FormMessage } from '@lonestone/ui/components/primitives/form'
import { Input } from '@lonestone/ui/components/primitives/input'
import { Label } from '@lonestone/ui/components/primitives/label'
import { RadioGroup, RadioGroupItem } from '@lonestone/ui/components/primitives/radio-group'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { Loader2, Mars, NonBinary, Venus, VenusAndMars } from '@lonestone/ui/icons'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes'
import { useCreateMember } from '@/queries/members'

interface MemberCreateFormProps extends DialogProps {
  onOpenChange: (open: boolean) => void
  onMemberCreate: (member: MemberSchema) => void
}

export default function MemberCreateForm({ onOpenChange, onMemberCreate, ...props }: MemberCreateFormProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'member-create-form' })

  const form = useForm<CreateMemberSchema>({
    defaultValues: {
      firstName: '',
      lastName: '',
      gender: MemberGenderSchema.UNKNOWN,
    },
  })
  useUnsavedChanges(form.formState.isDirty)

  const { mutate: createMember, isPending, isSuccess, isError, error, data: newMember } = useCreateMember()

  const handleSubmit = async (data: CreateMemberSchema) => {
    await createMember(data)
  }

  useEffect(() => {
    if (isSuccess) {
      toast.success(t('success'))
      onOpenChange(false)

      if (newMember) {
        onMemberCreate(newMember)
      }
    }
    if (isError) {
      toast.error(t('error', { error: error instanceof Error ? error.message : 'Unknown error' }))
    }
  }, [isSuccess, isError, error, onOpenChange, t, newMember, onMemberCreate])

  return (
    <Dialog {...props} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t('title')}
          </DialogTitle>
          <DialogDescription>
            {t('description')}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)}>
            <div className="space-y-4">
              <Controller
                control={form.control}
                name="firstName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>{t('first-name')}</FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value ?? undefined} placeholder={t('first-name-placeholder')} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Controller
                control={form.control}
                name="lastName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>{t('last-name')}</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder={t('last-name-placeholder')} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Controller
                control={form.control}
                name="birthName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required={false} optionalText={t('optional')}>{t('birth-name')}</FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value ?? undefined} placeholder={t('birth-name-placeholder')} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Controller
                control={form.control}
                name="nickname"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required={false} optionalText={t('optional')}>{t('nickname')}</FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value ?? undefined} placeholder={t('nickname-placeholder')} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Controller
                control={form.control}
                name="gender"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required={false} optionalText={t('optional')}>{t('gender')}</FormLabel>
                    <FormControl>
                      <RadioGroup value={field.value ?? MemberGenderSchema.UNKNOWN} onValueChange={field.onChange} className="flex flex-row gap-4">
                        <div className="flex flex-row gap-1 items-center">
                          <RadioGroupItem value={MemberGenderSchema.FEMALE} id="edit-gender-female" />
                          <Label htmlFor="edit-gender-female" className="flex items-center gap-1">
                            <Venus className="w-4 h-4" />
                            {t('female')}
                          </Label>
                        </div>

                        <div className="flex flex-row gap-1 items-center">
                          <RadioGroupItem value={MemberGenderSchema.MALE} id="edit-gender-male" />
                          <Label htmlFor="edit-gender-male" className="flex items-center gap-1">
                            <Mars className="w-4 h-4" />
                            {t('male')}
                          </Label>
                        </div>

                        <div className="flex flex-row gap-1 items-center">
                          <RadioGroupItem value={MemberGenderSchema.OTHER} id="edit-gender-other" />
                          <Label htmlFor="edit-gender-other" className="flex items-center gap-1">
                            <NonBinary className="w-4 h-4" />
                            {t('other')}
                          </Label>
                        </div>

                        <div className="flex flex-row gap-1 items-center">
                          <RadioGroupItem value={MemberGenderSchema.UNKNOWN} id="edit-gender-unknown" />
                          <Label htmlFor="edit-gender-unknown" className="flex items-center gap-1">
                            <VenusAndMars className="w-4 h-4" />
                            {t('unknown')}
                          </Label>
                        </div>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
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
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
