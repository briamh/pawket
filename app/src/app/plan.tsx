import { Image } from 'expo-image'
import { router, useLocalSearchParams } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { AmountField, Chips, DashedButton, PrimaryButton } from '@/components/form'
import { SheetHeader } from '@/components/sheet-header'
import { Bar, Card, T } from '@/components/ui'
import { addDeposit, deleteDeposit, deletePlan, listDeposits, listPlans, PLAN_KINDS, planSlots, slotAmount } from '@/db/money'
import type { SavingsDeposit } from '@/db/types'
import { useLiveQuery } from '@/db/use-live-query'
import { stickers, type DogId } from '@/lib/art'
import { confirm } from '@/lib/confirm'
import { formatCents, MONTHS, parseCents } from '@/lib/money'
import { useSession } from '@/lib/session'
import { border, colors, fonts, radius } from '@/theme'

const SLOT_WORD = { weekly52: 'Week', daily365: 'Day', monthly: 'Month', free: '' } as const

/** One savings plan: progress, tick-off grid (challenges) or free deposits, history. */
export default function PlanDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const db = useSQLiteContext()
  const session = useSession()
  const insets = useSafeAreaInsets()
  const plan = useLiveQuery(`plan:${id}`, ['savings_plans', 'savings_deposits'], async (d) => (await listPlans(d)).find((p) => p.id === id)).data
  const depositRows = useLiveQuery(`deposits:${id}`, ['savings_deposits'], (d) => listDeposits(d, id)).data
  const deposits = useMemo(() => depositRows ?? [], [depositRows])
  const bySlot = useMemo(() => new Map(deposits.filter((d) => d.slot).map((d) => [d.slot as number, d])), [deposits])
  const [amount, setAmount] = useState('')
  const [direction, setDirection] = useState<'in' | 'out'>('in')
  const [hint, setHint] = useState<string | null>(null)

  if (!plan) return <View style={styles.sheet} />
  const userId = session.status === 'ready' ? session.session.user.id : null
  const slots = planSlots(plan)
  const pct = Math.min(100, Math.round((plan.saved_cents / plan.goal_cents) * 100))
  const done = plan.saved_cents >= plan.goal_cents

  const tick = async (n: number) => {
    if (!userId) return setHint('Still signing in… try again in a moment')
    const existing = bySlot.get(n)
    if (existing) {
      if (await confirm(`Undo ${SLOT_WORD[plan.kind].toLowerCase()} ${n}?`, `Removes the ${formatCents(existing.amount_cents)} saved for it.`, 'Undo')) {
        await deleteDeposit(db, existing.id)
      }
      return
    }
    await addDeposit(db, userId, { planId: plan.id, amountCents: slotAmount(plan, n), slot: n })
  }

  const saveMoney = async () => {
    const cents = parseCents(amount)
    if (cents <= 0) return setHint('Enter an amount')
    if (!userId) return setHint('Still signing in… try again in a moment')
    await addDeposit(db, userId, { planId: plan.id, amountCents: direction === 'in' ? cents : -cents })
    setAmount('')
    setHint(direction === 'in' ? `Saved ${formatCents(cents)}. Good pup! 🐾` : `Took out ${formatCents(cents)}`)
  }

  const removeDeposit = async (d: SavingsDeposit) => {
    if (await confirm('Remove this deposit?', formatCents(d.amount_cents), 'Remove')) await deleteDeposit(db, d.id)
  }

  const removePlan = async () => {
    if (await confirm('Delete this plan?', 'Its deposits are deleted too. This can’t be undone.')) {
      await deletePlan(db, plan.id)
      router.back()
    }
  }

  // The first unticked slot, as a friendly "next up" nudge.
  const nextSlot = slots ? Array.from({ length: slots }, (_, i) => i + 1).find((n) => !bySlot.has(n)) : undefined

  return (
    <View style={styles.sheet}>
      <SheetHeader
        title={plan.name}
        right={
          <Pressable onPress={() => router.push({ pathname: '/savings-plan', params: { id: plan.id } })} accessibilityRole="button" hitSlop={10}>
            <T variant="bodyBold" style={{ color: colors.pinkDeep }}>
              Edit
            </T>
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <Card style={styles.hero}>
          <Image source={stickers[plan.dog as DogId] ?? stickers.corgi} style={styles.dog} contentFit="contain" />
          <View style={{ flex: 1, gap: 4 }}>
            <T variant="small">{PLAN_KINDS[plan.kind].title}</T>
            <T style={styles.big}>{formatCents(plan.saved_cents)}</T>
            <T variant="small">
              of {formatCents(plan.goal_cents)} · {done ? 'Goal reached! 🎉' : `${pct}%`}
            </T>
            <Bar value={plan.saved_cents} max={plan.goal_cents} color={done ? colors.mintDeep : colors.butterDeep} />
          </View>
        </Card>

        {slots > 0 ? (
          <Card style={{ gap: 10 }}>
            <View style={styles.gridHead}>
              <T variant="title" style={{ fontSize: 16 }}>
                Tick off as you save
              </T>
              {nextSlot && (
                <T variant="small">
                  Next: {SLOT_WORD[plan.kind]} {nextSlot} · {formatCents(slotAmount(plan, nextSlot))}
                </T>
              )}
            </View>
            <View style={styles.grid}>
              {Array.from({ length: slots }, (_, i) => i + 1).map((n) => {
                const on = bySlot.has(n)
                const label = plan.kind === 'weekly52' ? formatCents(slotAmount(plan, n)).replace(/\.00$/, '') : String(n)
                return (
                  <Pressable
                    key={n}
                    onPress={() => tick(n)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`${SLOT_WORD[plan.kind]} ${n}, ${formatCents(slotAmount(plan, n))}`}
                    style={[plan.kind === 'daily365' ? styles.dayCell : styles.cell, on && styles.cellOn]}
                  >
                    <T style={[plan.kind === 'daily365' ? styles.dayText : styles.cellText, on && { color: '#fff' }]}>{on && plan.kind !== 'daily365' ? '✓' : label}</T>
                  </Pressable>
                )
              })}
            </View>
          </Card>
        ) : (
          <Card style={{ gap: 10 }}>
            <Chips
              options={[
                { value: 'in', label: 'Put money in' },
                { value: 'out', label: 'Take money out' },
              ]}
              value={direction}
              onChange={setDirection}
            />
            <AmountField value={amount} onChangeText={(t) => { setAmount(t); setHint(null) }} />
            <PrimaryButton label={direction === 'in' ? 'Save it' : 'Take it out'} onPress={saveMoney} />
          </Card>
        )}
        {hint && (
          <T variant="small" style={{ textAlign: 'center', color: colors.ink }}>
            {hint}
          </T>
        )}

        <T variant="title" style={{ marginTop: 4 }}>
          History
        </T>
        {deposits.length === 0 ? (
          <T variant="small">Nothing saved yet. Your first deposit is the hardest!</T>
        ) : (
          <Card style={{ paddingVertical: 4 }}>
            {deposits.slice(0, 50).map((d, i) => {
              const at = new Date(d.occurred_at)
              return (
                <Pressable
                  key={d.id}
                  onPress={() => removeDeposit(d)}
                  style={[styles.row, i > 0 && styles.divider]}
                  accessibilityRole="button"
                  accessibilityLabel={`${formatCents(d.amount_cents)} on ${MONTHS[at.getMonth()]} ${at.getDate()}. Remove`}
                >
                  <T variant="bodyBold" style={{ flex: 1 }}>
                    {d.slot ? `${SLOT_WORD[plan.kind]} ${d.slot}` : d.amount_cents < 0 ? 'Taken out' : 'Saved'}
                  </T>
                  <T variant="small">
                    {MONTHS[at.getMonth()].slice(0, 3)} {at.getDate()}
                  </T>
                  <T style={[styles.amount, d.amount_cents < 0 && { color: colors.neg }]}>{formatCents(d.amount_cents, { sign: true })}</T>
                </Pressable>
              )
            })}
          </Card>
        )}
        <View style={{ marginTop: 8 }}>
          <DashedButton label="Delete plan" onPress={removePlan} />
        </View>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.paper },
  body: { paddingHorizontal: 16, gap: 10 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dog: { width: 78, height: 78 },
  big: { fontFamily: fonts.display, fontSize: 28 },
  gridHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  cell: {
    width: 52,
    height: 36,
    borderRadius: radius.sm,
    borderWidth: border.thin,
    borderColor: colors.line,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCell: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellOn: { backgroundColor: colors.mintDeep, borderColor: colors.ink },
  cellText: { fontFamily: fonts.bodyBold, fontSize: 13 },
  dayText: { fontFamily: fonts.bodyBold, fontSize: 10, color: colors.inkSoft },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  divider: { borderTopWidth: 1, borderColor: '#f3eee4' },
  amount: { fontFamily: fonts.display, fontSize: 15, minWidth: 80, textAlign: 'right' },
})
