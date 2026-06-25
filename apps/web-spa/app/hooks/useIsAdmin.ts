import { AuthUserRoleSchema } from '@lonestone/openapi-generator'
import { useMemo } from 'react'
import { authClient } from '@/lib/auth-client'

export default function useIsAdmin() {
  const { data: sessionData } = authClient.useSession()

  const isAdmin = useMemo(() => {
    if (!sessionData) {
      return false
    }

    return sessionData?.user.role === AuthUserRoleSchema.ADMIN
  }, [sessionData])

  return isAdmin
}
