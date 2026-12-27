import type { MemberSchema, UpdateMemberSchema } from '@lonestone/openapi-generator'
import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import { MemberGenderSchema } from '@lonestone/openapi-generator'
import { DatePicker } from '@lonestone/ui/components/layout/inputs/DatePicker'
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
import { useUpdateMember } from '@/queries/members'

interface MemberGeneralInfosEditFormProps extends DialogProps {
  member: MemberSchema
  onOpenChange: (open: boolean) => void
}

export default function MemberGeneralInfosEditForm({ member, onOpenChange, ...props }: MemberGeneralInfosEditFormProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'member-general-infos-edit-form' })

  const form = useForm<Pick<UpdateMemberSchema, 'firstName' | 'lastName' | 'birthName' | 'nickname' | 'gender' | 'birthDate' | 'deathDate'>>({
    defaultValues: {
      firstName: member.firstName,
      lastName: member.lastName,
      birthName: member.birthName,
      nickname: member.nickname,
      gender: member.gender,
      birthDate: member.birthDate,
      deathDate: member.deathDate,
    },
  })
  useUnsavedChanges(form.formState.isDirty)

  const { mutate: updateMember, isPending, isSuccess, isError, error } = useUpdateMember(member.id)

  const handleSubmit = async (data: UpdateMemberSchema) => {
    await updateMember(data)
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
            {t('title')}
          </DialogTitle>
          <DialogDescription>
            {t('description', { name: `${member.firstName} ${member.lastName}` })}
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
                      <Input placeholder={t('first-name-placeholder')} {...field} />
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
                      <Input placeholder={t('last-name-placeholder')} {...field} />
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
                    <FormLabel required={false} optionalText={(t('optional'))}>{t('birth-name')}</FormLabel>
                    <FormControl>
                      <Input value={field.value ?? undefined} onChange={field.onChange} placeholder={t('birth-name-placeholder')} />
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
                    <FormLabel required={false} optionalText={(t('optional'))}>{t('nickname')}</FormLabel>
                    <FormControl>
                      <Input value={field.value ?? undefined} onChange={field.onChange} placeholder={t('nickname-placeholder')} />
                    </FormControl>
                  </FormItem>
                )}
              />

              <Controller
                control={form.control}
                name="gender"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required={false} optionalText={(t('optional'))}>{t('gender')}</FormLabel>
                    <FormControl>
                      <RadioGroup value={field.value} onValueChange={field.onChange} className="flex flex-row gap-4">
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

              <Controller
                control={form.control}
                name="birthDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required={false} optionalText={(t('optional'))}>{t('birth-date')}</FormLabel>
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
                name="deathDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required={false} optionalText={(t('optional'))}>
                      {t('death-date')}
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
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
