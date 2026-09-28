import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { CHART_COLORS, CHART_OTHER, DailyBars, Donut, type Slice } from '@/components/charts'
import { Segmented } from '@/components/form'
import { Bar, Card, CatBadge, EmptyState, T } from '@/components/ui'
import { categoryTotals, entriesBetween } from '@/db/money'
import type { EntryType } from '@/db/types'
import { useLiveQuery } from '@/db/use-live-query'
import { formatCents, MONTHS } from '@/lib/money'
import { colors } from '@/theme'

/** Stats tab of the Ledger: where the month's money went (or came from). */
export function LedgerStats({ year, month }: { year: number; month: number }) {
  const [type, setType] = useState<EntryType>('expense')
  const data = useLiveQuery(`stats:${year}-${month}-${type}`, ['entries', 'categories'], async (db) => {
    const cats = await categoryTotals(db, year, month, type)
    const days = new Date(year, month + 1, 0).getDate()
    const daily = Array<number>(days).fill(0)
    for (const e of await entriesBetween(db, new Date(year, month, 1).toISOString(), new Date(year, month + 1, 1).toISOString())) {
      if (e.type === type) daily[new Date(e.occurred_at).getDate() - 1] += e.amount_cents
    }
    const prev = await entriesBetween(db, new Date(year, month - 1, 1).toISOString(), new Date(year, month, 1).toISOString())
    const lastMonth = prev.filter((e) => e.type === type).reduce((s, e) => s + e.amount_cents, 0)
    return { cats, daily, lastMonth }
  }).data

  const now = new Date()
  const isCurrent = year === now.getFullYear() && month === now.getMonth()
  const cats = data?.cats ?? []
  const total = cats.reduce((s, c) => s + c.cents, 0)
  const slices: Slice[] = cats.slice(0, 5).map((c, i) => ({ key: c.category_id, label: c.name, cents: c.cents, color: CHART_COLORS[i] }))
  const rest = cats.slice(5).reduce((s, c) => s + c.cents, 0)
  if (rest > 0) slices.push({ key: 'other', label: 'Other', cents: rest, color: CHART_OTHER })

  const change = data && data.lastMonth > 0 ? Math.round(((total - data.lastMonth) / data.lastMonth) * 100) : null
  const word = type === 'expense' ? 'spending' : 'income'

  return (
    <View style={{ gap: 12 }}>
      <Segmented
        small
        options={[
          { value: 'expense', label: 'Spending' },
          { value: 'income', label: 'Income' },
        ]}
        value={type}
        onChange={setType}
      />
      {data && total === 0 ? (
        <Card>
          <EmptyState dog="shiba" text={`No ${word} logged in ${MONTHS[month]} yet.`} />
        </Card>
      ) : data ? (
        <>
          <Card style={{ gap: 10 }}>
            <View style={styles.head}>
              <T variant="title" style={{ fontSize: 16 }}>
                By category
              </T>
              {change != null && (
                <T variant="small" style={{ color: (type === 'expense' ? change > 0 : change < 0) ? colors.neg : colors.pos }}>
                  {change === 0 ? 'Same as' : `${change > 0 ? '▲' : '▼'} ${Math.abs(change)}% vs`} {MONTHS[(month + 11) % 12].slice(0, 3)}
                </T>
              )}
            </View>
            <Donut slices={slices} total={total} />
          </Card>

          <Card style={{ gap: 6 }}>
            <T variant="title" style={{ fontSize: 16 }}>
              Daily {word}
            </T>
            <DailyBars values={data.daily} highlightDay={isCurrent ? now.getDate() : undefined} />
          </Card>

          <Card style={{ gap: 10 }}>
            <T variant="title" style={{ fontSize: 16 }}>
              Top categories
            </T>
            {cats.slice(0, 5).map((c) => (
              <View key={c.category_id} style={styles.rank}>
                <CatBadge icon={c.icon} tint={c.tint} size={36} />
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.rankTop}>
                    <T variant="bodyBold">{c.name}</T>
                    <T variant="bodyBold">{formatCents(c.cents)}</T>
                  </View>
                  <Bar value={c.cents} max={cats[0].cents} color={colors.butterDeep} />
                </View>
              </View>
            ))}
          </Card>
        </>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  rank: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rankTop: { flexDirection: 'row', justifyContent: 'space-between' },
})
