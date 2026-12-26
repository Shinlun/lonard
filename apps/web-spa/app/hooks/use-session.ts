import { useSyncExternalStore } from 'react'
import { authClient } from '@/lib/auth-client'

type AuthSession = ReturnType<typeof authClient.useSession>

interface SessionState {
  /** The session, kept when a refresh fails. Null while loading, logged out or after a failed load */
  data: AuthSession['data']
  /** No session yet, and a request is running */
  isPending: boolean
  /** No session because the request failed, which says nothing about the user being logged in. Kept during a retry */
  hasLoadFailed: boolean
}

const INITIAL_STATE: SessionState = { data: null, isPending: true, hasLoadFailed: false }

const sessionAtom = authClient.$store.atoms.session

let state = INITIAL_STATE
let stopListening: (() => void) | null = null
const listeners = new Set<() => void>()

function getNextState(previous: SessionState, { data, error, isPending }: AuthSession): SessionState {
  if (data) {
    return data === previous.data ? previous : { data, isPending: false, hasLoadFailed: false }
  }
  // Better Auth clears the session when a request fails: only an answer without session is a logout
  if (previous.data && (error || isPending)) {
    return previous
  }
  return { data: null, isPending, hasLoadFailed: Boolean(error) || (isPending && previous.hasLoadFailed) }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  stopListening ??= sessionAtom.subscribe((value: AuthSession) => {
    state = getNextState(state, value)
    listeners.forEach(notify => notify())
  })

  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      // The user left the app pages: do not keep the session for the next login
      stopListening?.()
      stopListening = null
      state = INITIAL_STATE
    }
  }
}

function refetch(): Promise<unknown> {
  return sessionAtom.get().refetch()
}

/**
 * The session of the logged-in user. Use it instead of `authClient.useSession()`, which clears the
 * session when a refresh fails: the page would lose its user, and the forms that depend on it.
 */
export function useSession() {
  const session = useSyncExternalStore(subscribe, () => state, () => INITIAL_STATE)

  return { ...session, refetch }
}
