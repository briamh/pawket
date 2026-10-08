import { router } from 'expo-router'
import { ScrollView, StyleSheet, View } from 'react-native'

import { Bouncy } from '@/components/bouncy'
import { SheetHeader } from '@/components/sheet-header'
import { Bar, T } from '@/components/ui'
import { openOffers, progress, SPOT_LEVELS } from '@/lib/levels'
import { dogById } from '@/lib/pups'
import { useYard } from '@/lib/yard'
import { border, colors, fonts, radius } from '@/theme'

const EARN = [
  ['+10', 'each day that counts (anything logged, or a no-spend day)'],
  ['+25 / +50 / +100', 'on 3, 7 and 30-day Paw Streaks'],
  ['+100', 'for finishing a month under budget'],
]

/** Pawket Level: your level, how XP is earned, and what the next levels bring. */
export default function Level() {
  const yard = useYard()
  const { level, into, need } = progress(yard.xp)
  const next = Array.from({ length: 5 }, (_, i) => level + 1 + i)
  const waiting = openOffers(yard.offers, yard.pups)
  const past = yard.offers.filter((o) => o.picked)

  return (
    <View style={styles.sheet}>
      <SheetHeader title="Pawket Level" />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.hero}>
          <T style={styles.big}>Lv {level}</T>
          <View style={styles.bar}>
            <Bar value={into} max={need} color={colors.blueDeep} />
          </View>
          <T variant="small">
            {into} / {need} XP · {need - into} XP to level {level + 1}
          </T>
        </View>

        {waiting.length > 0 && (
          <>
            <T variant="title">Waiting for you</T>
            <View style={styles.card}>
              {waiting.map((o) => (
                <View key={o.level} style={styles.row}>
                  <View style={styles.lv}>
                    <T style={styles.lvText}>Lv {o.level}</T>
                  </View>
                  <T variant="small" style={{ flex: 1 }}>
                    Choose a new friend
                  </T>
                  <Bouncy
                    onPress={() => router.push({ pathname: '/level-up', params: { level: String(o.level) } })}
                    accessibilityRole="button"
                    style={styles.choose}
                  >
                    <T variant="bodyBold">Choose</T>
                  </Bouncy>
                </View>
              ))}
            </View>
          </>
        )}

        <T variant="title">How to earn XP</T>
        <View style={styles.card}>
          {EARN.map(([xp, what]) => (
            <View key={what} style={styles.row}>
              <T variant="bodyBold" style={styles.xp}>
                {xp}
              </T>
              <T variant="small" style={{ flex: 1 }}>
                {what}
              </T>
            </View>
          ))}
          <T variant="small">XP comes once a day, never per entry, so it rewards good habits.</T>
        </View>

        <T variant="title">{"What's next"}</T>
        <View style={styles.card}>
          {next.map((l) => (
            <View key={l} style={styles.row}>
              <View style={styles.lv}>
                <T style={styles.lvText}>Lv {l}</T>
              </View>
              <T variant="small" style={{ flex: 1 }}>
                Choose a new friend{SPOT_LEVELS.includes(l) ? ' · +1 yard spot' : ''}
              </T>
            </View>
          ))}
        </View>

        {past.length > 0 && (
          <>
            <T variant="title">Past picks</T>
            <View style={styles.card}>
              {past.map((o) => (
                <View key={o.level} style={styles.row}>
                  <View style={styles.lv}>
                    <T style={styles.lvText}>Lv {o.level}</T>
                  </View>
                  <T variant="small" style={{ flex: 1 }}>
                    {o.picked === 'biscuits' ? `🦴 ${o.level * 20}` : `${dogById(o.picked!).name} the ${dogById(o.picked!).breed}`}
                  </T>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.paper },
  body: { paddingHorizontal: 16, paddingBottom: 40, gap: 10 },
  hero: { alignItems: 'center', gap: 6, paddingVertical: 12 },
  big: { fontFamily: fonts.displayBold, fontSize: 44 },
  bar: { alignSelf: 'stretch', marginHorizontal: 30 },
  card: {
    gap: 10,
    padding: 12,
    backgroundColor: colors.cream,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.lg,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  xp: { width: 120, color: colors.pos },
  lv: { width: 52, alignItems: 'center', paddingVertical: 2, backgroundColor: colors.blue, borderRadius: radius.pill },
  lvText: { fontFamily: fonts.displayBold, fontSize: 13 },
  choose: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    backgroundColor: colors.butter,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.pill,
  },
})
