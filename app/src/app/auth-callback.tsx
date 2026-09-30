import { Redirect } from 'expo-router'

/** Google sign-in returns here on Android; the browser session already handled the tokens. */
export default function AuthCallback() {
  return <Redirect href="/me" />
}
