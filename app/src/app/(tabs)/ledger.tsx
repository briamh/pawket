import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import { DashedButton, Segmented } from '@/components/form'
import { LedgerAccounts } from '@/components/ledger-accounts'
import { LedgerStats } from '@/components/ledger-stats'
import { Page } from '@/components/page'
import { Bar, Card, CatBadge, EmptyState, ScreenHeader, T } from '@/components/ui'
import { listEntriesForMonth } from '@/db/ledger'
import { budgetState, listBudgetsForMonth } from '@/db/money'
import { useSync } from '@/db/sync'
import type { EntryRow } from '@/db/types'
import { useLiveQuery } from '@/db/use-live-query'
import { icons } from '@/lib/art'
import { formatCents, MONTHS, WEEKDAYS } from '@/lib/money'
import { useReceiptUrls } from '@/lib/receipts'
import { colors, fonts } from '@/theme'

const totals = (list: EntryRow[]) =>
  list.reduce(
    (acc, e) => {
      if (e.type === 'expense') acc.spent += e.amount_cents
      else acc.income += e.amount_cents
      return acc
    },
    { spent: 0, income: 0 },
  )

const dayKey = (iso: string) => {
  const d = new Date(iso)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

export default function Ledger() {
  const now = new Date()
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() })
  const [tab, setTab] = useState<'records' | 'stats' | 'accounts'>('records')
  const entries = useLiveQuery(`month:${ym.y}-${ym.m}`, ['entries', 'categories'], (db) => listEntriesForMonth(db, ym.y, ym.m))
  const list = useMemo(() => entries.data ?? [], [entries.data])
  const receipts = useReceiptUrls(useMemo(() => list.flatMap((e) => (e.receipt_path ? [e.receipt_path] : [])), [list]))
  const isCurrent = ym.y === now.getFullYear() && ym.m === now.getMonth()

  const days = useMemo(() => {
    const groups = new Map<string, EntryRow[]>()
    for (const e of list) {
      const k = dayKey(e.occurred_at)
      groups.set(k, [...(groups.get(k) ?? []), e])
    }
    return [...groups.values()]
  }, [list])

  const shift = (n: number) =>
    setYm(({ y, m }) => {
      const t = new Date(y, m + n, 1)
      return { y: t.getFullYear(), m: t.getMonth() }
    })

  return (
    <Page
      header={
        <ScreenHeader
          title={
            <View style={styles.monthPicker}>
              <Pressable onPress={() => shift(-1)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Previous month">
                <T style={styles.arrow}>‹</T>
              </Pressable>
              <T variant="title">
                {MONTHS[ym.m]} {ym.y}
              </T>
              <Pressable
                onPress={() => !isCurrent && shift(1)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Next month"
                disabled={isCurrent}
              >
                <T style={[styles.arrow, isCurrent && { color: colors.line }]}>›</T>
              </Pressable>
            </View>
          }
          right={<SyncBadge />}
        />
      }
    >
      <Segmented
        options={[
          { value: 'records', label: 'Records' },
          { value: 'stats', label: 'Stats' },
          { value: 'accounts', label: 'Accounts' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'stats' && <LedgerStats year={ym.y} month={ym.m} />}
      {tab === 'accounts' && <LedgerAccounts />}
      {tab === 'records' && (
        <>
          <MonthSummary list={list} year={ym.y} month={ym.m} />
          {!isCurrent && list.length > 0 && (
            <DashedButton
              label={`See ${MONTHS[ym.m]}’s report card`}
              onPress={() => router.push({ pathname: '/report', params: { ym: `${ym.y}-${String(ym.m + 1).padStart(2, '0')}` } })}
            />
          )}

          <T variant="title" style={styles.section}>
            Records
          </T>
          {entries.data && !list.length ? (
            <Card>
              <EmptyState
                text={isCurrent ? 'No entries yet. Tap + to log your first one. The pups are waiting!' : `Nothing logged in ${MONTHS[ym.m]}.`}
              />
            </Card>
          ) : (
            days.map((day) => <DayCard key={dayKey(day[0].occurred_at)} day={day} receipts={receipts} />)
          )}
        </>
      )}
    </Page>
  )
}

function MonthSummary({ list, year, month }: { list: EntryRow[]; year: number; month: number }) {
  const budgets = useLiveQuery(`budgets:${year}-${month}`, ['budgets', 'entries'], (db) => listBudgetsForMonth(db, year, month)).data
  const overall = budgets?.find((b) => !b.category_id)
  const { spent, income } = totals(list)
  const balance = income - spent
  const max = Math.max(spent, income, 1)
  return (
    <Card style={{ gap: 6 }}>
      <View style={styles.summaryTop}>
        <T variant="small">Month balance</T>
        <T style={[styles.big, { color: balance < 0 ? colors.neg : colors.pos }]}>{formatCents(balance, { sign: true })}</T>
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
      <Pressable
        onPress={() => router.push('/budgets')}
        style={styles.budgetRow}
        accessibilityRole="button"
        accessibilityLabel={overall ? `Budget: ${formatCents(Math.max(0, overall.amount_cents - spent))} left of ${formatCents(overall.amount_cents)}. Open budgets` : 'Set a monthly budget'}
      >
        {overall ? <BudgetLine spent={spent} limit={overall.amount_cents} /> : <T variant="bodyBold" style={{ color: colors.pinkDeep }}>Set a monthly budget ›</T>}
      </Pressable>
    </Card>
  )
}

function BudgetLine({ spent, limit }: { spent: number; limit: number }) {
  const state = budgetState(spent, limit)
  const tone = state === 'over' ? colors.neg : state === 'near' ? colors.butterDeep : colors.blueDeep
  return (
    <View style={{ flex: 1, gap: 5 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T variant="bodyBold" style={{ fontSize: 13 }}>
          Budget
        </T>
        <T variant="small" style={state === 'over' && { color: colors.neg }}>
          {state === 'over' ? `${formatCents(spent - limit)} over ${formatCents(limit)}` : `${formatCents(limit - spent)} left of ${formatCents(limit)}`}
        </T>
      </View>
      <Bar value={spent} max={limit} color={tone} />
    </View>
  )
}

function DayCard({ day, receipts }: { day: EntryRow[]; receipts: Partial<Record<string, string>> }) {
  const d = new Date(day[0].occurred_at)
  const { spent, income } = totals(day)
  return (
    <Card style={styles.dayCard}>
      <View style={styles.dayHead}>
        <T style={styles.dayTitle}>
          {MONTHS[d.getMonth()].slice(0, 3)} {d.getDate()} · {WEEKDAYS[d.getDay()]}
        </T>
        <T variant="small">
          {[spent > 0 && `Spent ${formatCents(spent)}`, income > 0 && `In ${formatCents(income)}`].filter(Boolean).join('  ·  ')}
        </T>
      </View>
      {day.map((e, i) => (
        <Pressable
          key={e.id}
          onPress={() => router.push({ pathname: '/add', params: { id: e.id } })}
          style={({ pressed }) => [styles.row, i > 0 && styles.rowDivider, pressed && { opacity: 0.6 }]}
          accessibilityRole="button"
          accessibilityLabel={`${e.category_name}, ${e.note || 'no note'}, ${e.type === 'expense' ? 'spent' : 'received'} ${formatCents(e.amount_cents)}. Edit`}
        >
          <CatBadge icon={e.category_icon} tint={e.category_tint} size={40} />
          <View style={styles.rowMid}>
            <T variant="bodyBold">{e.category_name}</T>
            {!!e.note && (
              <T variant="small" numberOfLines={1} style={{ color: colors.muted }}>
                {e.note}
              </T>
            )}
          </View>
          {e.receipt_path && (
            <Pressable
              onPress={() => router.push({ pathname: '/receipt', params: { path: e.receipt_path! } })}
              accessibilityRole="button"
              accessibilityLabel="View receipt"
              hitSlop={6}
            >
              <Image
                // cached per edit: a replaced photo keeps its path but bumps updated_at
                source={receipts[e.receipt_path] ? { uri: receipts[e.receipt_path], cacheKey: `${e.receipt_path}@${e.updated_at}` } : icons.receipt}
                style={styles.receipt}
                contentFit="cover"
              />
            </Pressable>
          )}
          <T style={[styles.amount, e.type === 'income' && { color: colors.pos }]}>
            {e.type === 'expense' ? '−' : '+'}
            {formatCents(e.amount_cents)}
          </T>
        </Pressable>
      ))}
    </Card>
  )
}

/** Small cloud showing whether this phone's changes have reached the cloud. */
function SyncBadge() {
  const sync = useSync()
  const waiting = sync.pending > 0
  const tone =
    sync.status === 'error' ? colors.neg : sync.status === 'offline' || waiting ? colors.butterDeep : colors.mintDeep
  const label =
    sync.status === 'syncing'
      ? 'Syncing'
      : sync.status === 'offline'
        ? `Offline${waiting ? `, ${sync.pending} to upload` : ''}`
        : sync.status === 'error'
          ? 'Sync problem'
          : waiting
            ? `${sync.pending} to upload`
            : 'Synced'
  return (
    <Pressable onPress={sync.syncNow} accessibilityRole="button" accessibilityLabel={`${label}. Sync now`} hitSlop={8} style={styles.syncBadge}>
      <Svg viewBox="0 0 24 24" width={26} height={26}>
        <Path
          d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.1 4.5 4.5 0 0 0 7 18Z"
          fill={colors.paper}
          stroke={colors.ink}
          strokeWidth={1.8}
          strokeLinejoin="round"
        />
      </Svg>
      <View style={[styles.syncDot, { backgroundColor: tone }]} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  monthPicker: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  arrow: { fontSize: 24, lineHeight: 26, color: colors.inkSoft, fontFamily: fonts.display },
  section: { marginTop: 4 },
  budgetRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, paddingTop: 10, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line },
  summaryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 2 },
  big: { fontFamily: fonts.display, fontSize: 28 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineLabel: { width: 52 },
  lineValue: { minWidth: 84, textAlign: 'right', fontSize: 14 },
  dayCard: { paddingTop: 10, paddingBottom: 4 },
  dayHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 6,
    borderBottomWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.line,
  },
  dayTitle: { fontFamily: fonts.display, fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  receipt: { width: 34, height: 34, borderRadius: 8, borderWidth: 1.5, borderColor: colors.ink },
  rowDivider: { borderTopWidth: 1, borderColor: '#f3eee4' },
  rowMid: { flex: 1, minWidth: 0 },
  amount: { fontFamily: fonts.display, fontSize: 15 },
  syncBadge: { width: 40, height: 34, alignItems: 'center', justifyContent: 'center' },
  syncDot: { position: 'absolute', right: 4, bottom: 5, width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: colors.paper },
})
