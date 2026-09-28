import { router } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { DashedButton } from '@/components/form'
import { SheetHeader } from '@/components/sheet-header'
import { Card, CatBadge, EmptyState, T } from '@/components/ui'
import { listRecurring, setRecurringPaused } from '@/db/recurring'
import { useLiveQuery } from '@/db/use-live-query'
import { FREQUENCY_LABEL, fromDay } from '@/lib/dates'
import { formatCents, MONTHS } from '@/lib/money'
import { colors, fonts } from '@/theme'

const shortDay = (day: string) => {
  const d = fromDay(day)
  return `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`
}

/** Repeating entries: rent, subscriptions, paychecks. */
export default function RecurringList() {
  const db = useSQLiteContext()
  const insets = useSafeAreaInsets()
  const rules = useLiveQuery('recurring', ['recurring', 'categories'], listRecurring).data

  return (
    <View style={styles.sheet}>
      <SheetHeader title="Repeating" />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 24 }]}>
        {rules && rules.length === 0 && (
          <Card>
            <EmptyState dog="dachshund" text="Rent, subscriptions, paychecks… set them up once and Pawket logs them for you on the day." />
          </Card>
        )}
        {rules?.map((r) => (
          <Card key={r.id} style={[styles.card, !!r.paused && { opacity: 0.6 }]}>
            <Pressable
              style={styles.main}
              onPress={() => router.push({ pathname: '/recurring-rule', params: { id: r.id } })}
              accessibilityRole="button"
              accessibilityLabel={`${r.note || r.category_name}, ${formatCents(r.amount_cents)} ${FREQUENCY_LABEL[r.frequency].toLowerCase()}. Edit`}
            >
              <CatBadge icon={r.category_icon} tint={r.category_tint} size={42} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T variant="bodyBold" numberOfLines={1}>
                  {r.note || r.category_name}
                </T>
                <T variant="small">
                  {FREQUENCY_LABEL[r.frequency]} · {r.paused ? 'Paused' : `next ${shortDay(r.next_date)}`}
                </T>
              </View>
              <T style={[styles.amount, r.type === 'income' && { color: colors.pos }]}>
                {r.type === 'expense' ? '−' : '+'}
                {formatCents(r.amount_cents)}
              </T>
            </Pressable>
            <Switch
              value={!r.paused}
              onValueChange={(on) => setRecurringPaused(db, r.id, !on)}
              trackColor={{ true: colors.mintDeep, false: colors.line }}
              accessibilityLabel={`${r.paused ? 'Resume' : 'Pause'} ${r.note || r.category_name}`}
            />
          </Card>
        ))}
        <DashedButton label="+ New repeating entry" onPress={() => router.push('/recurring-rule')} />
        <T variant="small" style={styles.tip}>
          Entries are added on their day, even if Pawket wasn’t open. Pause one to skip it for a while.
        </T>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.paper },
  body: { paddingHorizontal: 16, gap: 10 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  amount: { fontFamily: fonts.display, fontSize: 16 },
  tip: { textAlign: 'center', paddingHorizontal: 10 },
})
