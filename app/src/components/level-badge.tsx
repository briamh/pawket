import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { Bouncy } from '@/components/bouncy'
import { Bar, T } from '@/components/ui'
import { progress } from '@/lib/levels'
import { border, colors, fonts, radius, shadow } from '@/theme'

/** Your Pawket level with an XP bar, on the yard HUD. Opens the Level screen. */
export function LevelBadge({ xp }: { xp: number }) {
  const { level, into, need } = progress(xp)
  return (
    <Bouncy
      onPress={() => router.push('/level')}
      accessibilityRole="button"
      accessibilityLabel={`Pawket level ${level}, ${into} of ${need} XP`}
      style={[styles.badge, shadow]}
    >
      <View style={styles.lv}>
        <T style={styles.lvText}>Lv {level}</T>
      </View>
      <View style={styles.bar}>
        <Bar value={into} max={need} color={colors.blueDeep} />
      </View>
    </Bouncy>
  )
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingVertical: 3,
    paddingLeft: 3,
    paddingRight: 10,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.pill,
  },
  lv: { paddingHorizontal: 8, paddingVertical: 2, backgroundColor: colors.blue, borderRadius: radius.pill },
  lvText: { fontFamily: fonts.displayBold, fontSize: 14 },
  bar: { width: 54 },
})
