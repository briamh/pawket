import { Image } from 'expo-image'
import { router, useLocalSearchParams } from 'expo-router'
import { ScrollView, StyleSheet, View } from 'react-native'
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated'

import { Bouncy } from '@/components/bouncy'
import { CatBadge, T } from '@/components/ui'
import { categoryTotals, entriesBetween, listBudgetsForMonth } from '@/db/money'
import { useLiveQuery } from '@/db/use-live-query'
import { stickers } from '@/lib/art'
import { formatCents, MONTHS } from '@/lib/money'
import { dogsForDay } from '@/lib/pups'
import { gradeLine, gradeMonth, GRADE_TITLE, type Grade } from '@/lib/report-card'
import { useSession } from '@/lib/session'
import { border, colors, fonts, radius, shadow } from '@/theme'

const GRADE_COLOR: Record<Grade, string> = { A: colors.pos, B: colors.blueDeep, C: colors.butterDeep, D: colors.pinkDeep }

/** Month-end report card (opened with ?ym=2026-09): how the month went, graded by the pup of the month. */
export default function ReportCard() {
  const { ym = '' } = useLocalSearchParams<{ ym?: string }>()
  const [y, m] = ym.split('-').map(Number)
  const year = y || new Date().getFullYear()
  const month = (m || new Date().getMonth() + 1) - 1
  const session = useSession()
  const userId = session.status === 'ready' ? session.session.user.id : ''

  const data = useLiveQuery(`report:${year}-${month}`, ['entries', 'categories', 'budgets'], async (db) => {
    const iso = (mm: number) => new Date(year, mm, 1).toISOString()
    const [entries, prev, cats, budgets] = await Promise.all([
      entriesBetween(db, iso(month), iso(month + 1)),
      entriesBetween(db, iso(month - 1), iso(month)),
      categoryTotals(db, year, month, 'expense'),
      listBudgetsForMonth(db, year, month),
    ])
    const sum = (list: typeof entries, type: string) => list.filter((e) => e.type === type).reduce((s, e) => s + e.amount_cents, 0)
    const overall = budgets.find((b) => !b.category_id)
    const catBudgets = budgets.filter((b) => b.category_id).map((b) => ({ spent: b.spent_cents, limit: b.amount_cents }))
    return {
      spent: sum(entries, 'expense'),
      income: sum(entries, 'income'),
      lastSpent: sum(prev, 'expense'),
      daysLogged: new Set(entries.map((e) => new Date(e.occurred_at).getDate())).size,
      daysInMonth: new Date(year, month + 1, 0).getDate(),
      budget: overall?.amount_cents ?? null,
      categoryBudgets: catBudgets,
      top: cats.slice(0, 3),
    }
  }).data

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'))
  if (!data) return <View style={styles.screen} />

  const grade = gradeMonth(data)
  const pup = dogsForDay(userId, `${year}-${String(month + 1).padStart(2, '0')}-01`)[0] // the pup of the month
  const saved = data.income - data.spent
  const change = data.lastSpent > 0 ? Math.round(((data.spent - data.lastSpent) / data.lastSpent) * 100) : null
  const kept = data.categoryBudgets.filter((b) => b.spent <= b.limit).length

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.card}>
          <View style={styles.ribbon}>
            <T variant="title">{MONTHS[month]} report card</T>
          </View>

          <View style={styles.hero}>
            <Animated.View entering={FadeInDown.delay(150).springify().damping(14)}>
              <Image source={stickers[pup.id]} style={styles.pup} contentFit="contain" />
            </Animated.View>
            <Animated.View entering={ZoomIn.delay(500).springify().damping(8)} style={[styles.stamp, { borderColor: GRADE_COLOR[grade] }]}>
              <T style={[styles.grade, { color: GRADE_COLOR[grade] }]}>{grade}</T>
            </Animated.View>
          </View>
          <T variant="title" style={{ color: GRADE_COLOR[grade] }}>
            {GRADE_TITLE[grade]}
          </T>
          <Animated.View entering={FadeInDown.delay(750)} style={styles.bubble}>
            <T variant="small" style={styles.bubbleName}>
              {pup.name}
            </T>
            <T>{gradeLine(grade, data)}</T>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(950)} style={styles.rows}>
            <Row label="Spent" value={formatCents(data.spent)} />
            <Row label="Came in" value={formatCents(data.income)} />
            <Row label={saved >= 0 ? 'Saved' : 'Over income'} value={formatCents(Math.abs(saved))} tone={saved >= 0 ? colors.pos : colors.neg} />
            {data.budget != null && (
              <Row
                label="Budget"
                value={data.spent <= data.budget ? `${formatCents(data.budget - data.spent)} left` : `${formatCents(data.spent - data.budget)} over`}
                tone={data.spent <= data.budget ? colors.pos : colors.neg}
              />
            )}
            {data.categoryBudgets.length > 0 && <Row label="Category budgets kept" value={`${kept} of ${data.categoryBudgets.length}`} />}
            <Row label="Days logged" value={`${data.daysLogged} of ${data.daysInMonth}`} />
            {change != null && (
              <Row
                label="vs last month"
                value={change === 0 ? 'Same' : `${change > 0 ? '+' : '−'}${Math.abs(change)}% spent`}
                tone={change > 0 ? colors.neg : colors.pos}
              />
            )}
          </Animated.View>

          {data.top.length > 0 && (
            <Animated.View entering={FadeInDown.delay(1150)} style={styles.top}>
              <T variant="bodyBold">Where it went</T>
              {data.top.map((c) => (
                <View key={c.category_id} style={styles.topRow}>
                  <CatBadge icon={c.icon} tint={c.tint} size={32} />
                  <T style={{ flex: 1 }}>{c.name}</T>
                  <T variant="bodyBold">{formatCents(c.cents)}</T>
                </View>
              ))}
            </Animated.View>
          )}

          <Bouncy onPress={close} accessibilityRole="button" style={styles.btn}>
            <T variant="title">Woof! On to {MONTHS[(month + 1) % 12]}</T>
          </Bouncy>
        </View>
      </ScrollView>
    </View>
  )
}

function Row({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <View style={styles.row}>
      <T variant="small" style={{ flex: 1 }}>
        {label}
      </T>
      <T variant="bodyBold" style={tone ? { color: tone } : undefined}>
        {value}
      </T>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  body: { padding: 18, paddingTop: 40, paddingBottom: 40 },
  card: {
    alignItems: 'center',
    gap: 10,
    paddingTop: 30,
    paddingBottom: 18,
    paddingHorizontal: 18,
    backgroundColor: colors.paper,
    borderWidth: border.thick,
    borderColor: colors.ink,
    borderRadius: radius.xl,
    ...shadow,
  },
  ribbon: {
    position: 'absolute',
    top: -20,
    paddingVertical: 6,
    paddingHorizontal: 18,
    backgroundColor: colors.butterDeep,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
  },
  hero: { width: 220, height: 150, alignItems: 'center', justifyContent: 'flex-end' },
  pup: { width: 140, height: 140 },
  stamp: {
    position: 'absolute',
    right: 0,
    top: 4,
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-12deg' }],
  },
  grade: { fontFamily: fonts.handBold, fontSize: 52, lineHeight: 60 },
  bubble: {
    alignSelf: 'stretch',
    gap: 2,
    padding: 12,
    backgroundColor: colors.cream,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
  },
  bubbleName: { color: colors.pinkDeep, fontFamily: fonts.displayBold },
  rows: { alignSelf: 'stretch', gap: 6, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, borderBottomWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line },
  top: { alignSelf: 'stretch', gap: 8 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  btn: {
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 4,
    backgroundColor: colors.butter,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
    ...shadow,
  },
})
