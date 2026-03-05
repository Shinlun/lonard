import type { CreateAuthUserSchema, MemberSchema } from '@lonestone/openapi-generator'
import type { DialogProps } from '@lonestone/ui/components/primitives/dialog'
import { InputPassword } from '@lonestone/ui/components/layout/inputs/InputPassword'
import { Button } from '@lonestone/ui/components/primitives/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@lonestone/ui/components/primitives/dialog'
import { Form, FormControl, FormItem, FormLabel, FormMessage } from '@lonestone/ui/components/primitives/form'
import { Input } from '@lonestone/ui/components/primitives/input'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { Loader2 } from '@lonestone/ui/icons'
import { useEffect, useMemo } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useUpdateMember } from '@/queries/members'

interface MemberAddAccountFormProps extends DialogProps {
  member: MemberSchema
  onOpenChange: (open: boolean) => void
}

export default function MemberAddAccountForm({ member, onOpenChange, ...props }: MemberAddAccountFormProps) {
  const { t } = useTranslation('translation', { keyPrefix: 'member-add-account-form' })

  const form = useForm<Pick<CreateAuthUserSchema, 'email' | 'password'> & { confirmPassword: string }>({
    defaultValues: {
      email: member.email ?? '',
    },
  })

  const { mutate: updateMember, isPending, isSuccess, isError, error } = useUpdateMember(member.id)

  const handleSubmit = async (data: CreateAuthUserSchema) => {
    await updateMember({
      authUser: {
        email: data.email,
        password: data.password,
      },
    })
  }

  const { watch } = form

  const [email, password, confirmPassword] = watch(['email', 'password', 'confirmPassword'])

  useEffect(() => {
    if (isSuccess) {
      toast.success(t('success', { email }))
      onOpenChange(false)
    }
    if (isError) {
      toast.error(t('error', { error: error instanceof Error ? error.message : 'Unknown error' }))
    }
  }, [isSuccess, isError, error, onOpenChange, email, t])

  const canSubmit = useMemo(() => {
    return form.formState.isValid
      && form.formState.isDirty
      && email.length > 0
      && password
      && confirmPassword
      && password.length >= 8
      && password === confirmPassword
  }, [form.formState.isValid, form.formState.isDirty, email, password, confirmPassword])

  return (
    <Dialog {...props} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description', { name: member.firstName })}</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)}>
            <div className="space-y-4">
              <Controller
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>{t('email')}</FormLabel>
                    <FormControl>
                      <Input type="email" {...field} placeholder={t('email-placeholder')} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Controller
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>{t('password')}</FormLabel>
                    <FormControl>
                      <InputPassword {...field} placeholder={t('password-placeholder')} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Controller
                control={form.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>{t('confirm-password')}</FormLabel>
                    <FormControl>
                      <InputPassword {...field} placeholder={t('confirm-password-placeholder')} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={isPending} type="button">
                  {t('cancel')}
                </Button>
                <Button disabled={isPending || !canSubmit} type="submit">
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
