import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { DashedButton } from '@/components/form'
import { Page } from '@/components/page'
import { Bar, Card, CatBadge, ScreenHeader, T } from '@/components/ui'
import { entriesBetween } from '@/db/money'
import { listUpcoming } from '@/db/recurring'
import { useLiveQuery } from '@/db/use-live-query'
import { fromDay } from '@/lib/dates'
import { formatCents, MONTHS, WEEKDAYS } from '@/lib/money'
import { colors, fonts } from '@/theme'

/** Whole dollars for the compact table ("1,234"). */
const dollars = (cents: number) => Math.round(Math.abs(cents) / 100).toLocaleString('en-US')

export default function Bills() {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const isThisYear = year === now.getFullYear()

  const months = useLiveQuery(`bills:${year}`, ['entries'], async (db) => {
    const rows = await entriesBetween(db, new Date(year, 0, 1).toISOString(), new Date(year + 1, 0, 1).toISOString())
    const out = Array.from({ length: 12 }, () => ({ spent: 0, income: 0 }))
    for (const e of rows) {
      const m = new Date(e.occurred_at).getMonth()
      if (e.type === 'expense') out[m].spent += e.amount_cents
      else out[m].income += e.amount_cents
    }
    return out
  }).data
  const upcoming = useLiveQuery('upcoming', ['recurring', 'categories'], (db) => listUpcoming(db, 30)).data ?? []

  const spent = months?.reduce((s, m) => s + m.spent, 0) ?? 0
  const income = months?.reduce((s, m) => s + m.income, 0) ?? 0
  const max = Math.max(spent, income, 1)
  const lastMonth = isThisYear ? now.getMonth() : 11
  const rows = (months ?? []).map((m, i) => ({ ...m, m: i })).slice(0, lastMonth + 1).reverse()

  return (
    <Page
      header={
        <ScreenHeader
          title={
            <View style={styles.picker}>
              <Pressable onPress={() => setYear((y) => y - 1)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Previous year">
                <T style={styles.arrow}>‹</T>
              </Pressable>
              <T variant="title">{year} Bills</T>
              <Pressable
                onPress={() => !isThisYear && setYear((y) => y + 1)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Next year"
                disabled={isThisYear}
              >
                <T style={[styles.arrow, isThisYear && { color: colors.line }]}>›</T>
              </Pressable>
            </View>
          }
        />
      }
    >
      <Card style={{ gap: 6 }}>
        <View style={styles.summaryTop}>
          <T variant="small">{year} balance</T>
          <T style={[styles.big, { color: income - spent < 0 ? colors.neg : colors.pos }]}>{formatCents(income - spent, { sign: true })}</T>
        </View>
        <View style={styles.line}>
          <T variant="small" style={styles.lineLabel}>
            Spent
          </T>
          <Bar value={spent} max={max} color={colors.butterDeep} />
          <T variant="bodyBold" style={styles.lineValue}>
            {formatCents(spent)}
          </T>
        </View>
        <View style={styles.line}>
          <T variant="small" style={styles.lineLabel}>
            Income
          </T>
          <Bar value={income} max={max} color={colors.mintDeep} />
          <T variant="bodyBold" style={styles.lineValue}>
            {income ? formatCents(income) : '—'}
          </T>
        </View>
      </Card>

      {isThisYear && (
        <>
          <View style={styles.sectionHead}>
            <T variant="title">Coming up</T>
            <Pressable onPress={() => router.push('/recurring')} accessibilityRole="button" hitSlop={8}>
              <T variant="bodyBold" style={{ color: colors.pinkDeep }}>
                Manage ›
              </T>
            </Pressable>
          </View>
          {upcoming.length === 0 ? (
            <DashedButton label="+ Add rent, subscriptions or paychecks" onPress={() => router.push('/recurring-rule')} />
          ) : (
            <Card style={{ paddingVertical: 4 }}>
              {upcoming.slice(0, 8).map(({ rule, day }, i) => {
                const d = fromDay(day)
                return (
                  <View key={`${rule.id}-${day}`} style={[styles.upRow, i > 0 && styles.divider]}>
                    <CatBadge icon={rule.category_icon} tint={rule.category_tint} size={36} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T variant="bodyBold" numberOfLines={1}>
                        {rule.note || rule.category_name}
                      </T>
                      <T variant="small">
                        {WEEKDAYS[d.getDay()]}, {MONTHS[d.getMonth()].slice(0, 3)} {d.getDate()}
                      </T>
                    </View>
                    <T style={[styles.upAmount, rule.type === 'income' && { color: colors.pos }]}>
                      {rule.type === 'expense' ? '−' : '+'}
                      {formatCents(rule.amount_cents)}
                    </T>
                  </View>
                )
              })}
            </Card>
          )}
        </>
      )}

      <T variant="title" style={{ marginTop: 4 }}>
        Monthly bills
      </T>
      <Card style={{ paddingVertical: 6 }}>
        <View style={[styles.tr, styles.th]}>
          <T variant="small" style={styles.tdMonth}>
            Month
          </T>
          <T variant="small" style={styles.td}>
            Spent
          </T>
          <T variant="small" style={styles.td}>
            Income
          </T>
          <T variant="small" style={styles.td}>
            Balance
          </T>
        </View>
        {rows.map((r) => {
          const bal = r.income - r.spent
          return (
            <View key={r.m} style={[styles.tr, styles.divider]} accessibilityLabel={`${MONTHS[r.m]}: spent ${formatCents(r.spent)}, income ${formatCents(r.income)}`}>
              <T variant="bodyBold" style={styles.tdMonth}>
                {MONTHS[r.m].slice(0, 3)}
              </T>
              <T style={styles.td}>{dollars(r.spent)}</T>
              <T style={styles.td}>{dollars(r.income)}</T>
              <T style={[styles.td, { color: bal < 0 ? colors.neg : bal > 0 ? colors.pos : colors.ink }]}>
                {bal === 0 ? '0' : `${bal < 0 ? '−' : '+'}${dollars(bal)}`}
              </T>
            </View>
          )
        })}
      </Card>
    </Page>
  )
}

const styles = StyleSheet.create({
  picker: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  arrow: { fontSize: 24, lineHeight: 26, color: colors.inkSoft, fontFamily: fonts.display },
  summaryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 2 },
  big: { fontFamily: fonts.display, fontSize: 28 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineLabel: { width: 52 },
  lineValue: { minWidth: 92, textAlign: 'right', fontSize: 14 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  upRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
  upAmount: { fontFamily: fonts.display, fontSize: 15 },
  divider: { borderTopWidth: 1, borderColor: '#f3eee4' },
  tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9 },
  th: { paddingTop: 4 },
  tdMonth: { width: 56 },
  td: { flex: 1, textAlign: 'right', fontFamily: fonts.bodyBold, fontSize: 14 },
})
