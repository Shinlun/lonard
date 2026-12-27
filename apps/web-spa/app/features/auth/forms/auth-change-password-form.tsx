import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@lonestone/ui/components/primitives/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@lonestone/ui/components/primitives/form'
import { Input } from '@lonestone/ui/components/primitives/input'
import React, { useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes'

const baseChangePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6),
  confirmPassword: z.string(),
})

export type AuthChangePasswordFormData = z.infer<typeof baseChangePasswordSchema>

interface AuthChangePasswordFormProps {
  onSubmit: (data: AuthChangePasswordFormData) => void
  isPending: boolean
}

export const AuthChangePasswordForm: React.FC<AuthChangePasswordFormProps> = ({ onSubmit, isPending }) => {
  const { t } = useTranslation('translation', { keyPrefix: 'auth-change-password-form' })

  const schema = useMemo(
    () =>
      baseChangePasswordSchema.refine(data => data.newPassword === data.confirmPassword, {
        message: t('passwords-do-not-match'),
        path: ['confirmPassword'],
      }),
    [t],
  )

  const form = useForm<AuthChangePasswordFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  })
  useUnsavedChanges(form.formState.isDirty)

  return (
    <Form {...form}>
      <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
        <FormField
          control={form.control}
          name="currentPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel htmlFor="currentPassword">{t('current-password')}</FormLabel>
              <FormControl>
                <Input id="currentPassword" {...field} type="password" autoComplete="current-password" placeholder="••••••••" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="newPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel htmlFor="newPassword">{t('new-password')}</FormLabel>
              <FormControl>
                <Input id="newPassword" {...field} type="password" autoComplete="new-password" placeholder="••••••••" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="confirmPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel htmlFor="confirmPassword">{t('confirm-password')}</FormLabel>
              <FormControl>
                <Input id="confirmPassword" {...field} type="password" autoComplete="new-password" placeholder="••••••••" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" disabled={isPending}>
          {t('submit')}
        </Button>
      </form>
    </Form>
  )
}
