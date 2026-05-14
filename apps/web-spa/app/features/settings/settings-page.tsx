import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@lonestone/ui/components/primitives/card'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { Settings } from '@lonestone/ui/icons'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { authClient } from '@/lib/auth-client'
import { AuthChangePasswordForm, type AuthChangePasswordFormData } from '../auth/forms/auth-change-password-form'

export const handle = {
  breadcrumb: () => ({
    i18nKey: 'settings',
    href: '/settings',
  }),
}

export default function SettingsPage() {
  const { t } = useTranslation('translation', { keyPrefix: 'settings-page' })

  const { refetch: refetchSession } = authClient.useSession()

  const { mutate: changePasswordMutate, isPending, error } = useMutation({
    mutationFn: async (data: AuthChangePasswordFormData) => {
      const response = await authClient.changePassword({
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
        // `revokeOtherSessions` is enforced server-side by the AuthHooks
        // before-hook, so we intentionally do not send it here.
      })

      if (response.error) {
        throw new Error(response.error.code ?? response.error.message)
      }

      return response.data
    },
    onSuccess: async () => {
      toast.success(t('auth-change-password.success'))
      // Refresh the session so consumers (e.g. the change-password warning
      // banner in the main layout) see the updated `passwordModified` flag
      // without requiring a full page reload.
      await refetchSession()
    },
  })

  const handleChangePassword = (data: AuthChangePasswordFormData) => {
    changePasswordMutate(data)
  }

  const errorMessage = error
    ? error.message === 'INVALID_PASSWORD'
      ? t('auth-change-password.errors.invalid-password')
      : t('auth-change-password.errors.generic')
    : null

  return (
    <div className="space-y-6">
      <h2 className="flex gap-2 text-xl font-bold">
        <Settings />
        {t('title')}
      </h2>

      <Card>
        <CardHeader>
          <CardTitle>{t('auth-change-password.title')}</CardTitle>
          <CardDescription>{t('auth-change-password.description')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <AuthChangePasswordForm
            onSubmit={handleChangePassword}
            isPending={isPending}
          />
          <div className="h-5">
            {errorMessage
              ? <div className="text-sm font-medium text-red-500">{errorMessage}</div>
              : null}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
