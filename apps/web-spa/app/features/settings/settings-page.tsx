import type { AuthChangePasswordFormData } from '../auth/forms/auth-change-password-form'
import { Separator } from '@lonestone/ui/components/primitives/separator'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { KeyRound, Settings } from '@lonestone/ui/icons'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { authClient } from '@/lib/auth-client'
import { AuthChangePasswordForm } from '../auth/forms/auth-change-password-form'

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
    <div className="flex flex-col gap-12">
      <h2 className="flex items-center gap-2 text-xl font-bold">
        <Settings />
        {t('title')}
      </h2>

      <div className="flex flex-col gap-2 text-foreground">
        <h2 className="text-lg flex items-center gap-2">
          <KeyRound className="w-4 h-4" />
          {t('auth-change-password.title')}
        </h2>
        <Separator className="mb-4" />
        <p className="text-sm text-muted-foreground mb-2">
          {t('auth-change-password.description')}
        </p>
        <AuthChangePasswordForm
          onSubmit={handleChangePassword}
          isPending={isPending}
        />
        {errorMessage && (
          <div className="h-5">
            <div className="text-sm font-medium text-red-500">{errorMessage}</div>
          </div>
        )}
      </div>
    </div>
  )
}
