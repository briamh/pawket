import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { useEffect, useState } from 'react'
import { Linking, Platform, Pressable, StyleSheet, Switch, View } from 'react-native'

import { AccountCard } from '@/components/account-card'
import { Page } from '@/components/page'
import { Card, ScreenHeader, T } from '@/components/ui'
import { useSync } from '@/db/sync'
import { useLiveQuery } from '@/db/use-live-query'
import { icons, stickers } from '@/lib/art'
import { getReminder, permissionStatus, requestPermission, setReminder, type Reminder } from '@/lib/reminders'
import { useSession } from '@/lib/session'
import { useYard } from '@/lib/yard'
import { border, colors, radius } from '@/theme'

export default function Me() {
  const session = useSession()
  const yard = useYard()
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
        <T variant="small">{user?.is_anonymous ? 'Guest account' : (user?.email ?? 'Signed in')}</T>
      </View>

      <AccountCard />

      <Card style={styles.rows}>
        <Row icon="doghouse" label="Cloud backup">
          <View style={[styles.dot, { backgroundColor: cloud.tone }]} />
          <T variant="bodyBold">{cloud.label}</T>
        </Row>
        <Row icon="biscuit" label="Biscuits">
          <T variant="bodyBold">{yard.biscuits ?? '…'}</T>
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

      {Platform.OS !== 'web' && <ReminderCard />}

      {(session.status === 'error' || sync.status === 'error') && (
        <Card style={styles.warn}>
          <T variant="bodyBold">Can’t reach Pawket’s cloud</T>
          <T variant="small">{session.status === 'error' ? session.message : sync.error}</T>
          <T variant="small">Your entries are safe on this phone and will upload once it works again.</T>
        </Card>
      )}
      {user && (
        <T variant="small" style={styles.center}>
          Account id {user.id.slice(0, 8)}
        </T>
      )}
    </Page>
  )
}

/** Daily reminder: on/off and the time, in half-hour steps. */
function ReminderCard() {
  const db = useSQLiteContext()
  const [reminder, setLocal] = useState<Reminder | null>(null)
  const [permission, setPermission] = useState<string>('granted')
  useEffect(() => {
    getReminder(db).then(setLocal)
    permissionStatus().then(setPermission)
  }, [db])
  if (!reminder) return null

  const save = (next: Reminder) => {
    setLocal(next)
    setReminder(db, next)
  }
  const allow = async () => {
    await requestPermission()
    setPermission(await permissionStatus())
  }
  const toggle = (on: boolean) => {
    save({ ...reminder, on })
    if (on && permission === 'undetermined') allow()
  }
  const step = (by: number) => save({ ...reminder, minutes: (reminder.minutes + by + 24 * 60) % (24 * 60) })

  return (
    <Card style={styles.rows}>
      <Row icon="calendar" label="Daily reminder">
        <Switch
          value={reminder.on}
          onValueChange={toggle}
          trackColor={{ true: colors.mintDeep, false: colors.line }}
          accessibilityLabel="Daily reminder"
        />
      </Row>
      {reminder.on && (
        <View style={styles.row}>
          <T style={{ flex: 1, paddingLeft: 42 }}>Remind me at</T>
          <Pressable onPress={() => step(-30)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Earlier" style={styles.stepBtn}>
            <T variant="bodyBold">−</T>
          </Pressable>
          <T variant="bodyBold" style={styles.time}>
            {clock(reminder.minutes)}
          </T>
          <Pressable onPress={() => step(30)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Later" style={styles.stepBtn}>
            <T variant="bodyBold">+</T>
          </Pressable>
        </View>
      )}
      {reminder.on && permission !== 'granted' ? (
        <T
          variant="small"
          style={[styles.note, { color: colors.neg }]}
          onPress={permission === 'denied' ? () => Linking.openSettings() : allow}
          accessibilityRole="button"
        >
          {permission === 'denied' ? 'Notifications are off for Pawket. Tap to open Settings.' : 'Tap to allow notifications.'}
        </T>
      ) : (
        <T variant="small" style={styles.note}>
          At most one a day, only if you haven’t logged yet. They take a break after a quiet week.
        </T>
      )}
    </Card>
  )
}

/** 1200 → "8:00 PM". */
const clock = (minutes: number) => {
  const h = Math.floor(minutes / 60)
  return `${h % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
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
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: border.thin,
    borderColor: colors.ink,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: { paddingBottom: 8 },
  time: { minWidth: 72, textAlign: 'center', fontVariant: ['tabular-nums'] },
  dot: { width: 9, height: 9, borderRadius: 5 },
  warn: { backgroundColor: colors.pink, gap: 4, borderRadius: radius.md },
  center: { textAlign: 'center' },
})
