import { Image } from 'expo-image'
import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { DashedButton } from '@/components/form'
import { Card, T } from '@/components/ui'
import { listAccountsWithBalances } from '@/db/money'
import { useLiveQuery } from '@/db/use-live-query'
import { icons, type IconName } from '@/lib/art'
import { formatCents } from '@/lib/money'
import { border, colors, fonts, radius } from '@/theme'

/** Accounts tab of the Ledger: net worth and each account's balance. */
export function LedgerAccounts() {
  const accounts = useLiveQuery('balances', ['accounts', 'entries', 'transfers'], listAccountsWithBalances).data ?? []
  const active = accounts.filter((a) => !a.archived)
  const assets = active.filter((a) => a.balance_cents > 0).reduce((s, a) => s + a.balance_cents, 0)
  const owed = active.filter((a) => a.balance_cents < 0).reduce((s, a) => s - a.balance_cents, 0)

  return (
    <View style={{ gap: 12 }}>
      <Card style={{ gap: 4 }}>
        <T variant="small">Net worth</T>
        <T style={[styles.big, assets - owed < 0 && { color: colors.neg }]}>{formatCents(assets - owed, { sign: assets - owed < 0 })}</T>
        <View style={styles.nwRow}>
          <T variant="small">
            Assets <T variant="bodyBold">{formatCents(assets)}</T>
          </T>
          <T variant="small">
            Owed <T variant="bodyBold" style={{ color: owed ? colors.neg : colors.ink }}>{formatCents(owed)}</T>
          </T>
        </View>
      </Card>

      {accounts.map((a) => (
        <Pressable
          key={a.id}
          onPress={() => router.push({ pathname: '/account', params: { id: a.id } })}
          accessibilityRole="button"
          accessibilityLabel={`${a.name}, ${a.balance_cents < 0 ? 'owed' : 'available'} ${formatCents(Math.abs(a.balance_cents))}`}
          style={({ pressed }) => [styles.acct, !!a.archived && { opacity: 0.5 }, pressed && { opacity: 0.7 }]}
        >
          <View style={styles.acctIcon}>
            <Image source={icons[a.icon as IconName] ?? icons.salary} style={{ width: 30, height: 30 }} />
          </View>
          <View style={{ flex: 1 }}>
            <T variant="bodyBold">{a.name}</T>
            <T variant="small">{a.archived ? 'Archived' : a.balance_cents < 0 ? 'Balance owed' : 'Available'}</T>
          </View>
          <T style={[styles.bal, a.balance_cents < 0 && { color: colors.neg }]}>{formatCents(a.balance_cents, { sign: a.balance_cents < 0 })}</T>
        </Pressable>
      ))}

      <View style={styles.buttons}>
        <View style={{ flex: 1 }}>
          <DashedButton label="⇄ Transfer" onPress={() => router.push('/transfer')} />
        </View>
        <View style={{ flex: 1 }}>
          <DashedButton label="+ Add account" onPress={() => router.push('/account-edit')} />
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  big: { fontFamily: fonts.display, fontSize: 30 },
  nwRow: { flexDirection: 'row', gap: 18 },
  acct: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.lg,
  },
  acctIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.blue, borderWidth: border.thin, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  bal: { fontFamily: fonts.display, fontSize: 17 },
  buttons: { flexDirection: 'row', gap: 10 },
})
