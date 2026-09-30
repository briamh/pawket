import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import { PrimaryButton, Segmented, TextField } from '@/components/form'
import { Card, T } from '@/components/ui'
import { useSync } from '@/db/sync'
import { enabledProviders, sendEmailCode, signOut, verifyEmailCode, withGoogle, type AuthMode } from '@/lib/auth'
import { confirm } from '@/lib/confirm'
import { useSession } from '@/lib/session'
import { border, colors, radius } from '@/theme'

// ponytail: sign-in UI only for now; everyone stays a guest. Flip to true once Supabase
// email codes / Google are set up (the real flows are in lib/auth.ts). Apple needs a paid team.
const SIGN_IN_LIVE = false
const SOON = 'Coming soon! For now your pups and ledger stay on this phone as a guest.'

const PROVIDER_NAME: Record<string, string> = { apple: 'Apple', google: 'Google', email: 'Email' }

/** Me → account: save the guest with Google or email, sign in to an existing account, or sign out. */
export function AccountCard() {
  const session = useSession()
  const user = session.status === 'ready' ? session.session.user : null
  if (!user) return null
  return user.is_anonymous ? <GuestCard /> : <SignedInCard email={user.email} providers={(user.identities ?? []).map((i) => i.provider)} />
}

function GuestCard() {
  const [mode, setMode] = useState<AuthMode>('save')
  const [google, setGoogle] = useState(false)
  const [busy, setBusy] = useState(false)
  const [hint, setHint] = useState<string | null>(null)
  const [emailStep, setEmailStep] = useState<'closed' | 'address' | 'code'>('closed')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')

  useEffect(() => {
    if (!SIGN_IN_LIVE) return
    enabledProviders()
      .then((p) => setGoogle(!!p.google))
      .catch(() => {}) // offline: email only
  }, [])

  // Switching accounts replaces this phone's guest data, so ask first.
  const okToSwitch = () =>
    mode === 'save' ||
    confirm('Switch to your account?', 'This phone’s guest pups and entries will be replaced by your account’s.', 'Switch')

  const run = async (step: () => Promise<unknown>) => {
    setHint(null)
    setBusy(true)
    try {
      await step()
    } catch (e) {
      setHint((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const sendCode = () =>
    run(async () => {
      const address = email.trim().toLowerCase()
      if (!/^\S+@\S+\.\S+$/.test(address)) throw new Error('That doesn’t look like an email address.')
      if (!(await okToSwitch())) return
      await sendEmailCode(address, mode)
      setEmail(address)
      setCode('')
      setEmailStep('code')
    })

  const verify = () =>
    run(async () => {
      if (!/^\d{6}$/.test(code.trim())) throw new Error('Type the 6-digit code from the email.')
      await verifyEmailCode(email, code.trim(), mode)
    })

  const provider = (sign: (mode: AuthMode) => Promise<boolean>) => () =>
    run(async () => {
      if (await okToSwitch()) await sign(mode)
    })

  return (
    <Card style={styles.card}>
      <T variant="title">{mode === 'save' ? 'Keep your pups safe' : 'Welcome back'}</T>
      <T variant="small">
        {mode === 'save'
          ? SIGN_IN_LIVE
            ? `You’re a guest. Save this account with ${google ? 'Google or email' : 'email'} so your ledger and pups follow you to a new phone.`
            : 'You’re a guest. Soon you’ll be able to save this account with Apple, Google or email so your ledger and pups follow you to a new phone.'
          : 'Sign in to the account you saved on another phone. This phone’s guest data will be replaced.'}
      </T>
      <Segmented
        options={[
          { value: 'save', label: 'Save this guest' },
          { value: 'signin', label: 'I have an account' },
        ]}
        value={mode}
        onChange={(m) => {
          setMode(m)
          setHint(null)
          setEmailStep('closed')
        }}
      />

      {!SIGN_IN_LIVE && (
        <ProviderButton label={mode === 'save' ? 'Continue with Apple' : 'Sign in with Apple'} icon={<AppleLogo />} onPress={() => setHint(SOON)} dark />
      )}
      {(google || !SIGN_IN_LIVE) && (
        <ProviderButton
          label={mode === 'save' ? 'Continue with Google' : 'Sign in with Google'}
          icon={<GoogleG />}
          onPress={SIGN_IN_LIVE ? provider(withGoogle) : () => setHint(SOON)}
        />
      )}

      {!SIGN_IN_LIVE || emailStep === 'closed' ? (
        <ProviderButton
          label={mode === 'save' ? 'Continue with email' : 'Sign in with email'}
          icon={<Envelope />}
          onPress={() => (SIGN_IN_LIVE ? setEmailStep('address') : setHint(SOON))}
        />
      ) : emailStep === 'address' ? (
        <View style={styles.emailBox}>
          <TextField
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={sendCode}
            accessibilityLabel="Email address"
          />
          <PrimaryButton label="Email me a code" onPress={sendCode} disabled={busy} />
        </View>
      ) : (
        <View style={styles.emailBox}>
          <T variant="small">We sent a 6-digit code to {email}. It can take a minute.</T>
          <TextField
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
            placeholder="123456"
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            returnKeyType="done"
            onSubmitEditing={verify}
            accessibilityLabel="6-digit code"
            style={styles.code}
          />
          <PrimaryButton label={mode === 'save' ? 'Save my account' : 'Sign in'} onPress={verify} disabled={busy} />
          <View style={styles.links}>
            <T variant="small" style={styles.link} onPress={sendCode} accessibilityRole="button">
              Send a new code
            </T>
            <T variant="small" style={styles.link} onPress={() => setEmailStep('address')} accessibilityRole="button">
              Change email
            </T>
          </View>
        </View>
      )}

      {busy && <ActivityIndicator color={colors.ink} />}
      {hint && (
        <T variant="small" style={{ color: hint === SOON ? colors.inkSoft : colors.neg }}>
          {hint}
        </T>
      )}
    </Card>
  )
}

function SignedInCard({ email, providers }: { email?: string; providers: string[] }) {
  const sync = useSync()
  const [hint, setHint] = useState<string | null>(null)
  const names = providers.map((p) => PROVIDER_NAME[p]).filter(Boolean)

  const leave = async () => {
    setHint(null)
    // Signing out clears this phone's copy, so unsent changes would be lost.
    if (sync.pending) return setHint(`${sync.pending} change${sync.pending === 1 ? '' : 's'} haven’t uploaded yet. Connect to the internet, then sign out.`)
    if (!(await confirm('Sign out?', 'Your ledger and pups stay safe in your account. This phone starts over as a new guest.', 'Sign out'))) return
    signOut().catch((e: Error) => setHint(e.message))
  }

  return (
    <Card style={styles.card}>
      <T variant="title">Your account</T>
      <T variant="small">
        Signed in{names.length ? ` with ${names.join(' & ')}` : ''}
        {email ? ` · ${email}` : ''}. Your ledger and pups are backed up and follow you to any phone.
      </T>
      <Pressable onPress={leave} accessibilityRole="button" style={({ pressed }) => [styles.providerBtn, pressed && styles.pressed]}>
        <T variant="bodyBold" style={{ color: colors.neg }}>
          Sign out
        </T>
      </Pressable>
      {hint && (
        <T variant="small" style={{ color: colors.neg }}>
          {hint}
        </T>
      )}
    </Card>
  )
}

function ProviderButton({ label, icon, onPress, dark }: { label: string; icon: React.ReactNode; onPress: () => void; dark?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.providerBtn, dark && styles.darkBtn, pressed && styles.pressed]}
    >
      {icon}
      <T variant="bodyBold" style={dark && { color: '#fff' }}>
        {label}
      </T>
    </Pressable>
  )
}

function AppleLogo() {
  return (
    <Svg width={18} height={20} viewBox="0 0 24 24">
      <Path
        fill="#fff"
        d="M16.37 12.79c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.19-1.73-1.36-.14-2.65.8-3.34.8-.69 0-1.75-.78-2.88-.76-1.48.02-2.85.86-3.61 2.19-1.54 2.67-.39 6.62 1.11 8.79.73 1.06 1.6 2.25 2.75 2.21 1.1-.04 1.52-.71 2.85-.71 1.33 0 1.71.71 2.88.69 1.19-.02 1.94-1.08 2.67-2.14.84-1.23 1.19-2.42 1.21-2.48-.03-.01-2.32-.89-2.33-3.55ZM14.17 6.33c.61-.74 1.02-1.77.91-2.79-.88.04-1.94.59-2.57 1.32-.56.65-1.06 1.7-.93 2.7.98.08 1.98-.5 2.59-1.23Z"
      />
    </Svg>
  )
}

/** Google's four-colour G. */
function GoogleG() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  )
}

function Envelope() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path d="M3.5 6.5h17v11h-17z" fill="none" stroke={colors.ink} strokeWidth={2} strokeLinejoin="round" />
      <Path d="m4 7 8 6 8-6" fill="none" stroke={colors.ink} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  )
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  providerBtn: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
  },
  darkBtn: { backgroundColor: '#111' },
  pressed: { transform: [{ scale: 0.98 }], opacity: 0.8 },
  emailBox: { gap: 8 },
  code: { fontSize: 22, letterSpacing: 6, textAlign: 'center' },
  links: { flexDirection: 'row', justifyContent: 'space-between' },
  link: { color: colors.blueDeep, textDecorationLine: 'underline' },
})
