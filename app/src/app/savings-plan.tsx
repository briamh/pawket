import { Image } from 'expo-image'
import { router, useLocalSearchParams } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { useEffect, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { AmountField, Chips, Label, PrimaryButton, TextField } from '@/components/form'
import { FormSheet } from '@/components/form-sheet'
import { Card, T } from '@/components/ui'
import { challengeGoal, getPlan, PLAN_KINDS, savePlan } from '@/db/money'
import type { PlanKind } from '@/db/types'
import { stickers, type DogId } from '@/lib/art'
import { centsToInput, formatCents, parseCents } from '@/lib/money'
import { useSession } from '@/lib/session'
import { border, colors, radius } from '@/theme'

const DOGS = Object.keys(stickers) as DogId[]
const DEFAULT_NAME: Record<PlanKind, string> = {
  free: '',
  weekly52: '52-Week Challenge',
  daily365: '365-Day Challenge',
  monthly: 'Monthly savings',
}

/** Start a plan from a template (?kind=…) or edit one (?id=…). */
export default function SavingsPlanForm() {
  const params = useLocalSearchParams<{ id?: string; kind?: PlanKind }>()
  const db = useSQLiteContext()
  const session = useSession()
  const [kind, setKind] = useState<PlanKind>(params.kind && params.kind in PLAN_KINDS ? params.kind : 'free')
  const [name, setName] = useState(DEFAULT_NAME[kind])
  const [goal, setGoal] = useState('')
  const [step, setStep] = useState(kind === 'monthly' ? '100' : '1')
  const [months, setMonths] = useState('12')
  const [dog, setDog] = useState<DogId>('corgi')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!params.id) return
    getPlan(db, params.id).then((p) => {
      if (!p) return router.back()
      setKind(p.kind)
      setName(p.name)
      setGoal(centsToInput(p.goal_cents))
      setStep(centsToInput(p.step_cents))
      setMonths(String(Math.max(1, Math.round(p.goal_cents / p.step_cents))))
      setDog((p.dog in stickers ? p.dog : 'corgi') as DogId)
    })
  }, [db, params.id])

  const stepCents = parseCents(step)
  const goalCents = kind === 'free' ? parseCents(goal) : challengeGoal(kind, stepCents, Math.max(1, parseInt(months, 10) || 0))

  const save = async () => {
    if (!name.trim()) return setError('Give your plan a name')
    if (stepCents <= 0 && kind !== 'free') return setError('Enter an amount')
    if (goalCents <= 0) return setError('Enter a goal')
    if (session.status !== 'ready') return setError('Still signing in… try again in a moment')
    const id = await savePlan(db, session.session.user.id, params.id ?? null, {
      name,
      kind,
      goalCents,
      stepCents: kind === 'free' ? 100 : stepCents,
      dog,
    })
    if (params.id) router.back()
    else router.replace({ pathname: '/plan', params: { id } })
  }

  return (
    <FormSheet title={params.id ? 'Edit plan' : PLAN_KINDS[kind].title} footer={<PrimaryButton label={params.id ? 'Save' : 'Start saving'} onPress={save} />}>
      <T variant="small">{PLAN_KINDS[kind].blurb}</T>
      <Label>Name</Label>
      <TextField value={name} onChangeText={(t) => { setName(t); setError(null) }} placeholder="e.g. Japan trip" maxLength={40} autoFocus={!params.id && kind === 'free'} />

      {kind === 'free' && (
        <>
          <Label>Goal</Label>
          <AmountField value={goal} onChangeText={(t) => { setGoal(t); setError(null) }} accessibilityLabel="Goal in dollars" />
        </>
      )}
      {kind === 'weekly52' && (
        <>
          <Label>Step (week 1 saves this, week 52 saves 52×)</Label>
          <Chips options={['1', '2', '5'].map((v) => ({ value: v, label: `$${v}` }))} value={step} onChange={setStep} />
          <AmountField value={step} onChangeText={setStep} accessibilityLabel="Step in dollars" />
        </>
      )}
      {kind === 'daily365' && (
        <>
          <Label>Save this much each day</Label>
          <AmountField value={step} onChangeText={setStep} accessibilityLabel="Daily amount in dollars" />
        </>
      )}
      {kind === 'monthly' && (
        <>
          <Label>Save this much each month</Label>
          <AmountField value={step} onChangeText={setStep} accessibilityLabel="Monthly amount in dollars" />
          <Label>For how many months</Label>
          <Chips options={['6', '12', '24'].map((v) => ({ value: v, label: `${v} months` }))} value={months} onChange={setMonths} />
        </>
      )}

      {kind !== 'free' && (
        <Card style={styles.goal}>
          <T variant="small">Your goal</T>
          <T variant="title">{formatCents(goalCents)}</T>
        </Card>
      )}

      <Label>Cheering you on</Label>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {DOGS.map((d) => (
          <Pressable
            key={d}
            onPress={() => setDog(d)}
            accessibilityRole="button"
            accessibilityLabel={d}
            accessibilityState={{ selected: d === dog }}
            style={[styles.dogCell, d === dog && styles.dogOn]}
          >
            <Image source={stickers[d]} style={{ width: 56, height: 56 }} contentFit="contain" />
          </Pressable>
        ))}
      </ScrollView>
      {error && (
        <T variant="small" style={{ color: colors.neg }}>
          {error}
        </T>
      )}
      <View style={{ height: 8 }} />
    </FormSheet>
  )
}

const styles = StyleSheet.create({
  goal: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.cream, marginTop: 6 },
  dogCell: { padding: 4, borderRadius: radius.md, borderWidth: border.thin, borderColor: colors.line },
  dogOn: { borderColor: colors.pinkDeep, borderWidth: 3, backgroundColor: colors.pink },
})
