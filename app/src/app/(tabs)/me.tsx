import { Image } from 'expo-image'
import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { Page } from '@/components/page'
import { Card, ScreenHeader, T } from '@/components/ui'
import { useSync } from '@/db/sync'
import { useLiveQuery } from '@/db/use-live-query'
import { icons, stickers } from '@/lib/art'
import { useWallet } from '@/lib/queries'
import { useSession } from '@/lib/session'
import { border, colors, radius } from '@/theme'

export default function Me() {
  const session = useSession()
  const wallet = useWallet()
  const sync = useSync()
  const categoryCount = useLiveQuery('catcount', ['categories'], async (db) =>
    (await db.getFirstAsync<{ n: number }>('select count(*) as n from categories where deleted_at is null'))?.n ?? 0,
  ).data
  const user = session.status === 'ready' ? session.session.user : null

  const cloud =
    session.status === 'loading' || (sync.status === 'syncing' && !sync.lastSyncedAt)
      ? { label: 'Connecting…', tone: colors.butterDeep }
      : session.status === 'error' || sync.status === 'offline'
        ? { label: sync.pending ? `Offline · ${sync.pending} waiting` : 'Offline', tone: colors.butterDeep }
        : sync.status === 'error'
          ? { label: 'Sync problem', tone: colors.neg }
          : sync.pending
            ? { label: `${sync.pending} waiting`, tone: colors.butterDeep }
            : { label: `Synced${sync.lastSyncedAt ? ` · ${ago(sync.lastSyncedAt)}` : ''}`, tone: colors.mintDeep }

  return (
    <Page header={<ScreenHeader title="Me" />}>
      <View style={styles.hero}>
        <View style={styles.avatar}>
          <Image source={stickers.samoyed} style={styles.avatarImg} contentFit="contain" />
        </View>
        <T variant="title" style={{ fontSize: 20 }}>
          Pup Parent
        </T>
        <T variant="small">{user?.is_anonymous ? 'Guest account' : (user?.email ?? '—')}</T>
      </View>

      <Card style={styles.rows}>
        <Row icon="doghouse" label="Cloud backup">
          <View style={[styles.dot, { backgroundColor: cloud.tone }]} />
          <T variant="bodyBold">{cloud.label}</T>
        </Row>
        <Row icon="biscuit" label="Biscuits">
          <T variant="bodyBold">{wallet.data?.biscuits ?? '…'}</T>
        </Row>
        <Row icon="notebook" label="Categories">
          <T variant="bodyBold">{categoryCount ?? '…'}</T>
        </Row>
      </Card>

      <Card style={styles.rows}>
        <LinkRow icon="savings" label="Budgets" onPress={() => router.push('/budgets')} />
        <LinkRow icon="refund" label="Repeating entries" onPress={() => router.push('/recurring')} />
        <LinkRow icon="notebook" label="Categories" onPress={() => router.push('/categories')} />
      </Card>

      {(session.status === 'error' || sync.status === 'error') && (
        <Card style={styles.warn}>
          <T variant="bodyBold">Can’t reach Pawket’s cloud</T>
          <T variant="small">{session.status === 'error' ? session.message : sync.error}</T>
          <T variant="small">Your entries are safe on this phone and will upload once it works again.</T>
        </Card>
      )}
      {user && (
        <T variant="small" style={styles.center}>
          Account id {user.id.slice(0, 8)} · sign in with Apple, Google or email comes later
        </T>
      )}
    </Page>
  )
}

/** "just now", "5 min ago", "2 h ago". */
function ago(iso: string) {
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  return `${Math.round(mins / 60)} h ago`
}

function LinkRow({ icon, label, onPress }: { icon: keyof typeof icons; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      <Image source={icons[icon]} style={styles.rowIcon} contentFit="contain" />
      <T style={{ flex: 1 }}>{label}</T>
      <T style={{ color: colors.muted, fontSize: 20 }}>›</T>
    </Pressable>
  )
}

function Row({ icon, label, children }: { icon: keyof typeof icons; label: string; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <Image source={icons[icon]} style={styles.rowIcon} contentFit="contain" />
      <T style={{ flex: 1 }}>{label}</T>
      <View style={styles.rowRight}>{children}</View>
    </View>
  )
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: 2, paddingVertical: 6 },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: border.thick,
    borderColor: colors.ink,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: 6,
  },
  avatarImg: { width: 84, height: 84, marginTop: 14 },
  rows: { paddingVertical: 4, gap: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  rowIcon: { width: 32, height: 32 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  warn: { backgroundColor: colors.pink, gap: 4, borderRadius: radius.md },
  center: { textAlign: 'center' },
})
