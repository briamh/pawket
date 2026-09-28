import { Image } from 'expo-image'
import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { Page } from '@/components/page'
import { Card, EmptyState, ScreenHeader, T } from '@/components/ui'
import { listPlans, PLAN_KINDS } from '@/db/money'
import type { PlanKind, SavingsPlanRow } from '@/db/types'
import { useLiveQuery } from '@/db/use-live-query'
import { icons, stickers, type DogId, type IconName } from '@/lib/art'
import { formatCents } from '@/lib/money'
import { border, colors, fonts, radius, tints, type Tint } from '@/theme'

export default function Savings() {
  const plans = useLiveQuery('plans', ['savings_plans', 'savings_deposits'], listPlans).data
  const active = plans?.filter((p) => !p.archived) ?? []
  const total = active.reduce((s, p) => s + p.saved_cents, 0)

  return (
    <Page header={<ScreenHeader title="Savings Jar" />}>
      <Card style={styles.hero}>
        <View style={{ flex: 1 }}>
          <T variant="small">Total saved</T>
          <T style={styles.big}>{formatCents(total)}</T>
          <T variant="small">
            across {active.length} plan{active.length === 1 ? '' : 's'}
          </T>
        </View>
        <Image source={icons.savings} style={styles.pig} contentFit="contain" />
      </Card>

      <T variant="title" style={{ marginTop: 4 }}>
        My plans
      </T>
      {plans && active.length === 0 && (
        <Card>
          <EmptyState dog="shiba" text="Pick a plan below to start saving. Your pup will cheer you on." />
        </Card>
      )}
      {active.map((p) => (
        <PlanCard key={p.id} plan={p} />
      ))}

      <T variant="title" style={{ marginTop: 4 }}>
        Start a new plan
      </T>
      <View style={styles.templates}>
        {(Object.keys(PLAN_KINDS) as PlanKind[]).map((k) => {
          const t = PLAN_KINDS[k]
          return (
            <Pressable
              key={k}
              onPress={() => router.push({ pathname: '/savings-plan', params: { kind: k } })}
              accessibilityRole="button"
              accessibilityLabel={`${t.title}: ${t.blurb}`}
              style={({ pressed }) => [styles.tpl, { backgroundColor: tints[t.tint as Tint] }, pressed && { transform: [{ scale: 0.97 }] }]}
            >
              <Image source={icons[t.icon as IconName]} style={{ width: 44, height: 44 }} />
              <T variant="bodyBold">{t.title}</T>
              <T variant="small" style={{ textAlign: 'center' }}>
                {t.blurb}
              </T>
            </Pressable>
          )
        })}
      </View>
    </Page>
  )
}

function PlanCard({ plan }: { plan: SavingsPlanRow }) {
  const pct = Math.min(100, Math.round((plan.saved_cents / plan.goal_cents) * 100))
  const done = plan.saved_cents >= plan.goal_cents
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/plan', params: { id: plan.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${plan.name}: ${formatCents(plan.saved_cents)} of ${formatCents(plan.goal_cents)}, ${pct} percent. Open`}
    >
      <Card style={styles.plan}>
        <Image source={stickers[plan.dog as DogId] ?? stickers.corgi} style={styles.dog} contentFit="contain" />
        <View style={{ flex: 1, gap: 6 }}>
          <View style={styles.planTop}>
            <T variant="bodyBold" numberOfLines={1} style={{ flex: 1 }}>
              {plan.name}
            </T>
            <T variant="small">{PLAN_KINDS[plan.kind].title}</T>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${pct}%` }, done && { backgroundColor: colors.mintDeep }]} />
            <Image source={icons.biscuit} style={[styles.marker, { left: `${pct}%` }]} />
          </View>
          <T variant="small">
            <T variant="bodyBold">{formatCents(plan.saved_cents)}</T> of {formatCents(plan.goal_cents)} · {done ? 'Goal reached! 🎉' : `${pct}%`}
          </T>
        </View>
      </Card>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center' },
  big: { fontFamily: fonts.display, fontSize: 32 },
  pig: { width: 84, height: 84 },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dog: { width: 58, height: 58 },
  planTop: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  track: { height: 12, borderRadius: 6, backgroundColor: colors.cream, borderWidth: 1.5, borderColor: colors.line, justifyContent: 'center' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 6, backgroundColor: colors.butterDeep },
  marker: { position: 'absolute', width: 22, height: 22, marginLeft: -11 },
  templates: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tpl: {
    width: '48%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 2,
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: border.thin,
    borderColor: colors.ink,
  },
})
