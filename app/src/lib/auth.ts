import * as Linking from 'expo-linking'
import * as WebBrowser from 'expo-web-browser'

import { supabase } from './supabase'

// Sign-in for Me. Everyone starts as a guest. "save" links Google or email
// to that guest, so the user id and all their data stay the same. (Sign in
// with Apple needs a paid Apple Developer team first; see HANDOFF.md.)
// "signin" switches this phone to an existing account instead; the sync engine
// then clears the guest's local copy and pulls the account's data.

export type AuthMode = 'save' | 'signin'

/** Supabase errors, in words a person can act on. */
function friendly(error: { code?: string; message: string }, provider = 'That sign-in'): Error {
  const messages: Record<string, string> = {
    email_exists: 'That email already has a Pawket account. Choose “I have an account” instead.',
    identity_already_exists: 'That account is already used by another Pawket account. Choose “I have an account” instead.',
    provider_disabled: `${provider} isn’t switched on yet.`,
    manual_linking_disabled: 'Linking accounts isn’t switched on yet.',
    email_address_not_authorized: 'Pawket can’t email that address yet (its own email service isn’t set up).',
    otp_expired: 'That code is wrong or has expired. Send a new one.',
    over_email_send_rate_limit: 'Too many emails for now. Wait a minute and try again.',
    otp_disabled: 'No Pawket account uses that email. Choose “Save this guest” instead.',
    signup_disabled: 'No Pawket account uses that email. Choose “Save this guest” instead.',
  }
  return new Error((error.code && messages[error.code]) || error.message)
}

/** Sign-in providers switched on in Supabase (its public settings), so buttons only show once they work. */
export async function enabledProviders(): Promise<Partial<Record<string, boolean>>> {
  const res = await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
    headers: { apikey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '' },
  })
  return res.ok ? (await res.json()).external : {}
}

// ---------------------------------------------------------------- email (6-digit code)

export async function sendEmailCode(email: string, mode: AuthMode) {
  const { error } =
    mode === 'save'
      ? await supabase.auth.updateUser({ email })
      : await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } })
  if (error) throw friendly(error)
}

export async function verifyEmailCode(email: string, token: string, mode: AuthMode) {
  const { error } = await supabase.auth.verifyOtp({ email, token, type: mode === 'save' ? 'email_change' : 'email' })
  if (error) throw friendly(error)
}

// ---------------------------------------------------------------- Google (secure browser)

/** False if the person closed the browser. */
export async function withGoogle(mode: AuthMode) {
  const redirectTo = Linking.createURL('auth-callback')
  const options = { redirectTo, skipBrowserRedirect: true }
  const { data, error } =
    mode === 'save'
      ? await supabase.auth.linkIdentity({ provider: 'google', options })
      : await supabase.auth.signInWithOAuth({ provider: 'google', options })
  if (error) throw friendly(error, 'Sign in with Google')
  if (!data.url) throw new Error('Google sign-in didn’t start. Try again.')

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo)
  if (result.type !== 'success') return false
  // Tokens (or an error) come back in the URL fragment.
  const params = new URLSearchParams(result.url.split('#')[1] ?? result.url.split('?')[1] ?? '')
  const problem = params.get('error_code') ?? params.get('error')
  if (problem) throw friendly({ code: problem, message: params.get('error_description') ?? problem }, 'Sign in with Google')
  const access_token = params.get('access_token')
  const refresh_token = params.get('refresh_token')
  if (!access_token || !refresh_token) throw new Error('Google sign-in didn’t finish. Try again.')
  const { error: sessionError } = await supabase.auth.setSession({ access_token, refresh_token })
  if (sessionError) throw friendly(sessionError)
  return true
}

/** Back to a fresh guest on this phone. The account's data stays safe on the server. */
export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw friendly(error)
}
