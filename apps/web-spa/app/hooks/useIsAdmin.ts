import { AuthUserRoleSchema } from '@lonestone/openapi-generator'
import { useMemo } from 'react'
import { useSession } from '@/hooks/use-session'

export default function useIsAdmin() {
  const { data: sessionData } = useSession()

  const isAdmin = useMemo(() => {
    if (!sessionData) {
      return false
    }

    return sessionData?.user.role === AuthUserRoleSchema.ADMIN
  }, [sessionData])

  return isAdmin
}
