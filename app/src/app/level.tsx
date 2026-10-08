import { ScrollView, StyleSheet, View } from 'react-native'

import { SheetHeader } from '@/components/sheet-header'
import { Bar, T } from '@/components/ui'
import { progress, SPOT_LEVELS } from '@/lib/levels'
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
})
