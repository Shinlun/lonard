import type { AuthLoginFormData } from '../forms/auth-login-form'
import { toast } from '@lonestone/ui/components/primitives/sonner'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router'
import { authClient } from '@/lib/auth-client'
import { queryClient } from '@/lib/query-client'
import { AuthPageHeader } from '../components/auth-page-header'
import { AuthLoginForm } from '../forms/auth-login-form'

export default function Login() {
  const { data: sessionData, refetch: refetchSession } = authClient.useSession()

  const { mutate: loginMutate, isPending: isLoginPending, error } = useMutation({
    mutationFn: async (data: AuthLoginFormData) => {
      const response = await authClient.signIn.email({
        email: data.email,
        password: data.password,
        rememberMe: true,
      })

      if (response.error) {
        throw new Error(response.error.code)
      }

      toast.success('Logged in successfully')
      return response.data
    },
    onSuccess: async () => {
      // The page is not reloaded: drop what the previous user may have left in the cache
      queryClient.removeQueries()
      // Once the session is loaded, the redirect below opens the home page
      await refetchSession()
    },
  })

  const handleLogin = (data: AuthLoginFormData) => {
    loginMutate(data)
  }

  const { t } = useTranslation('translation', { keyPrefix: 'auth-login-page' })

  // The only redirect to the home page, after a login or for a user who is already logged in.
  // Do not add a `callbackURL` to `signIn.email`: its full page load would compete with this one.
  if (sessionData) {
    return <Navigate to="/" replace />
  }

  return (
    <div className="space-y-6">
      <AuthPageHeader title={t('title')} description={t('description')} />
      <AuthLoginForm
        onSubmit={handleLogin}
        isPending={isLoginPending}
      />
      <div className="h-10">
        {error ? <div className="text-sm font-medium text-red-500">{error.message === 'BANNED_USER' ? t('banned-user') : t('bad-credentials')}</div> : null}
      </div>
    </div>
  )
}
