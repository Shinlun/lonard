import { useCallback } from 'react'
import { useNavigate } from 'react-router'
import { authClient } from '@/lib/auth-client'
import { useSession } from './use-session'

/**
 * Signs out and opens the login page. The session is refreshed first: the login page sends a
 * logged-in user to the home page, so it must not read the old session.
 */
export function useLogout() {
  const navigate = useNavigate()
  const { refetch: refetchSession } = useSession()

  return useCallback(async () => {
    await authClient.signOut()
    await refetchSession()
    navigate('/login')
  }, [navigate, refetchSession])
}
