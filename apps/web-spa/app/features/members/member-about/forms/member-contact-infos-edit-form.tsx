import type { MemberSchema, UpdateMemberSchema } from '@lonestone/openapi-generator'
import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@lonestone/ui/components/primitives/dialog'
import { Form, FormControl, FormDescription, FormItem, FormLabel } from '@lonestone/ui/components/primitives/form'
import { Input } from '@lonestone/ui/components/primitives/input'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { Loader2 } from '@lonestone/ui/icons'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes'
import { useUpdateMember } from '@/queries/members'

interface MemberContactInfosEditFormProps extends DialogProps {
  member: MemberSchema
  onOpenChange: (open: boolean) => void
}

export default function MemberContactInfosEditForm({ member, onOpenChange, ...props }: MemberContactInfosEditFormProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'member-contact-infos-edit-form' })

  const form = useForm<Pick<UpdateMemberSchema, 'email' | 'phoneNumber' | 'address' | 'city' | 'zip' | 'country'>>({
    defaultValues: {
      email: member.email,
      phoneNumber: member.phoneNumber,
      address: member.address,
      city: member.city,
      zip: member.zip,
      country: member.country,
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
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required={false} optionalText={(t('optional'))}>{t('email')}</FormLabel>
                    <FormControl>
                      <Input type="email" value={field.value ?? undefined} onChange={field.onChange} placeholder={t('email-placeholder')} />
                    </FormControl>
                    <FormDescription>
                      {t('email-description')}
                    </FormDescription>
                  </FormItem>
                )}
              />

              <Controller
                control={form.control}
                name="phoneNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required={false} optionalText={(t('optional'))}>{t('phone-number')}</FormLabel>
                    <FormControl>
                      <Input value={field.value ?? undefined} onChange={field.onChange} placeholder={t('phone-number-placeholder')} />
                    </FormControl>
                  </FormItem>
                )}
              />

              <Controller
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required={false} optionalText={(t('optional'))}>{t('address')}</FormLabel>
                    <FormControl>
                      <Input value={field.value ?? undefined} onChange={field.onChange} placeholder={t('address-placeholder')} />
                    </FormControl>
                  </FormItem>
                )}
              />

              <div className="flex gap-4 w-full">
                <div className="flex-1">
                  <Controller
                    control={form.control}
                    name="zip"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel required={false} optionalText={(t('optional'))}>{t('zip')}</FormLabel>
                        <FormControl>
                          <Input value={field.value ?? undefined} onChange={field.onChange} placeholder={t('zip-placeholder')} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>

                <div className="flex-2">
                  <Controller
                    control={form.control}
                    name="city"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel required={false} optionalText={(t('optional'))}>
                          {t('city')}
                        </FormLabel>
                        <FormControl>
                          <Input value={field.value ?? undefined} onChange={field.onChange} placeholder={t('city-placeholder')} />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              <Controller
                control={form.control}
                name="country"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required={false} optionalText={(t('optional'))}>{t('country')}</FormLabel>
                    <FormControl>
                      <Input value={field.value ?? undefined} onChange={field.onChange} placeholder={t('country-placeholder')} />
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
