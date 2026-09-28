import { router } from 'expo-router'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { DashedButton } from '@/components/form'
import { SheetHeader } from '@/components/sheet-header'
import { Bar, Card, CatBadge, EmptyState, T } from '@/components/ui'
import { budgetState, listBudgetsForMonth, type BudgetRow } from '@/db/money'
import { useLiveQuery } from '@/db/use-live-query'
import { formatCents, MONTHS } from '@/lib/money'
import { colors, fonts } from '@/theme'

const tone = (spent: number, limit: number) => {
  const s = budgetState(spent, limit)
  return s === 'over' ? colors.neg : s === 'near' ? colors.butterDeep : colors.blueDeep
}

/** This month's overall budget and per-category limits. */
export default function Budgets() {
  const insets = useSafeAreaInsets()
  const now = new Date()
  const rows = useLiveQuery('budgets:now', ['budgets', 'entries', 'categories'], (db) => listBudgetsForMonth(db, now.getFullYear(), now.getMonth())).data
  const overall = rows?.find((b) => !b.category_id)
  const perCategory = rows?.filter((b) => b.category_id) ?? []

  return (
    <View style={styles.sheet}>
      <SheetHeader title={`${MONTHS[now.getMonth()]} budget`} />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 24 }]}>
        {overall ? (
          <BudgetCard row={overall} big />
        ) : (
          <Card>
            <EmptyState dog="pug" text="Set one amount for the whole month and Pawket will tell you how much is left." />
            <DashedButton label="+ Set a monthly budget" onPress={() => router.push({ pathname: '/budget', params: { overall: '1' } })} />
          </Card>
        )}

        <T variant="title" style={{ marginTop: 6 }}>
          Category limits
        </T>
        {perCategory.map((b) => (
          <BudgetCard key={b.id} row={b} />
        ))}
        <DashedButton label="+ Add a category limit" onPress={() => router.push('/budget')} />
        <T variant="small" style={styles.tip}>
          Bars turn yellow at 80% and red once you go over.
        </T>
      </ScrollView>
    </View>
  )
}

function BudgetCard({ row, big }: { row: BudgetRow; big?: boolean }) {
  const left = row.amount_cents - row.spent_cents
  const over = left < 0
  const pct = Math.round((row.spent_cents / row.amount_cents) * 100)
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/budget', params: { id: row.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${row.category_name ?? 'Monthly budget'}: spent ${formatCents(row.spent_cents)} of ${formatCents(row.amount_cents)}. Edit`}
    >
      <Card style={{ gap: 8 }}>
        <View style={styles.row}>
          {row.category_id ? (
            <CatBadge icon={row.category_icon ?? 'other'} tint={row.category_tint ?? 'cream'} size={36} />
          ) : null}
          <View style={{ flex: 1 }}>
            <T variant="bodyBold">{row.category_name ?? 'Whole month'}</T>
            <T variant="small">
              {formatCents(row.spent_cents)} of {formatCents(row.amount_cents)} · {pct}%
            </T>
          </View>
          <T style={[big ? styles.big : styles.amount, over && { color: colors.neg }]}>
            {over ? `−${formatCents(-left)}` : formatCents(left)}
          </T>
        </View>
        <Bar value={row.spent_cents} max={row.amount_cents} color={tone(row.spent_cents, row.amount_cents)} />
        <T variant="small" style={{ textAlign: 'right', color: over ? colors.neg : colors.inkSoft }}>
          {over ? 'over budget' : 'left'}
        </T>
      </Card>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.paper },
  body: { paddingHorizontal: 16, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  big: { fontFamily: fonts.display, fontSize: 26 },
  amount: { fontFamily: fonts.display, fontSize: 18 },
  tip: { textAlign: 'center' },
})
