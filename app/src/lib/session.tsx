import type { Session } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

import { supabase } from './supabase'

type SessionState =
  | { status: 'loading' }
  | { status: 'ready'; session: Session }
  | { status: 'error'; message: string }

const SessionContext = createContext<SessionState>({ status: 'loading' })
export const useSession = () => useContext(SessionContext)

/**
 * Keeps the person signed in. First launch signs them in as a guest (no email
 * needed); they can link Apple, Google or email later without losing data.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false

    const startGuest = async () => {
      const guest = await supabase.auth.signInAnonymously()
      if (cancelled) return
      if (guest.error || !guest.data.session) {
        setState({ status: 'error', message: guest.error?.message ?? 'Could not start a guest session' })
      } else {
        setState({ status: 'ready', session: guest.data.session })
      }
    }

    const start = async () => {
      const { data, error } = await supabase.auth.getSession()
      if (cancelled) return
      if (error) return setState({ status: 'error', message: error.message })
      if (data.session) return setState({ status: 'ready', session: data.session })
      await startGuest()
    }
    start()

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) setState({ status: 'ready', session })
      // Signing out leaves this phone as a fresh guest.
      else if (event === 'SIGNED_OUT') {
        setState({ status: 'loading' })
        setTimeout(startGuest, 0) // auth calls inside this callback can deadlock
      }
    })
    return () => {
      cancelled = true
      sub.subscription.unsubscribe()
    }
  }, [])

  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>
}
