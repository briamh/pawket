import { Image } from 'expo-image'
import { router, useLocalSearchParams } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { DashedButton } from '@/components/form'
import { SheetHeader } from '@/components/sheet-header'
import { Card, CatBadge, EmptyState, T } from '@/components/ui'
import { accountActivity, deleteTransfer, listAccountsWithBalances } from '@/db/money'
import { useLiveQuery } from '@/db/use-live-query'
import { icons, type IconName } from '@/lib/art'
import { confirm } from '@/lib/confirm'
import { formatCents, MONTHS } from '@/lib/money'
import { border, colors, fonts } from '@/theme'

/** One account: balance, recent money in and out, transfer and edit. */
export default function AccountDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const db = useSQLiteContext()
  const insets = useSafeAreaInsets()
  const account = useLiveQuery(`acct:${id}`, ['accounts', 'entries', 'transfers'], async (d) =>
    (await listAccountsWithBalances(d)).find((a) => a.id === id),
  ).data
  const activity = useLiveQuery(`activity:${id}`, ['entries', 'transfers', 'categories', 'accounts'], (d) => accountActivity(d, id)).data ?? []

  const openRow = async (row: (typeof activity)[number]) => {
    if (row.kind === 'entry') return router.push({ pathname: '/add', params: { id: row.id } })
    if (await confirm('Delete this transfer?', `${row.label}: ${formatCents(Math.abs(row.cents))}`)) await deleteTransfer(db, row.id)
  }

  return (
    <View style={styles.sheet}>
      <SheetHeader
        title={account?.name ?? 'Account'}
        right={
          <Pressable onPress={() => router.push({ pathname: '/account-edit', params: { id } })} accessibilityRole="button" hitSlop={10}>
            <T variant="bodyBold" style={{ color: colors.pinkDeep }}>
              Edit
            </T>
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 24 }]}>
        {account && (
          <Card style={styles.hero}>
            <View style={styles.heroIcon}>
              <Image source={icons[account.icon as IconName] ?? icons.salary} style={{ width: 40, height: 40 }} />
            </View>
            <T variant="small">{account.balance_cents < 0 ? 'Balance owed' : 'Available'}</T>
            <T style={[styles.big, account.balance_cents < 0 && { color: colors.neg }]}>
              {formatCents(account.balance_cents, { sign: account.balance_cents < 0 })}
            </T>
            <T variant="small">Started at {formatCents(account.starting_balance_cents, { sign: account.starting_balance_cents < 0 })}</T>
          </Card>
        )}

        <DashedButton label="⇄ Transfer money" onPress={() => router.push({ pathname: '/transfer', params: { from: id } })} />

        <T variant="title" style={{ marginTop: 4 }}>
          Recent activity
        </T>
        {activity.length === 0 ? (
          <Card>
            <EmptyState dog="corgi" text="Nothing has gone in or out of this account yet." />
          </Card>
        ) : (
          <Card style={{ paddingVertical: 4 }}>
            {activity.map((a, i) => {
              const d = new Date(a.occurred_at)
              return (
                <Pressable
                  key={`${a.kind}-${a.id}`}
                  onPress={() => openRow(a)}
                  style={[styles.row, i > 0 && styles.divider]}
                  accessibilityRole="button"
                  accessibilityLabel={`${a.label}, ${a.cents < 0 ? 'out' : 'in'} ${formatCents(Math.abs(a.cents))}`}
                >
                  <CatBadge icon={a.icon} tint={a.tint} size={36} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T variant="bodyBold">{a.label}</T>
                    <T variant="small" numberOfLines={1}>
                      {MONTHS[d.getMonth()].slice(0, 3)} {d.getDate()}
                      {a.note ? ` · ${a.note}` : ''}
                    </T>
                  </View>
                  <T style={[styles.amount, a.cents > 0 && { color: colors.pos }]}>{formatCents(a.cents, { sign: true })}</T>
                </Pressable>
              )
            })}
          </Card>
        )}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.paper },
  body: { paddingHorizontal: 16, gap: 10 },
  hero: { alignItems: 'center', gap: 2 },
  heroIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.blue,
    borderWidth: border.thin,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  big: { fontFamily: fonts.display, fontSize: 32 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
  divider: { borderTopWidth: 1, borderColor: '#f3eee4' },
  amount: { fontFamily: fonts.display, fontSize: 15 },
})
