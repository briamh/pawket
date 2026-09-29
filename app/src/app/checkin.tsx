import { Image } from 'expo-image'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { SheetHeader } from '@/components/sheet-header'
import { MILESTONES, StreakWeek } from '@/components/streak-week'
import { BiscuitPill, Card, T } from '@/components/ui'
import { icons } from '@/lib/art'
import { confirm } from '@/lib/confirm'
import { useYard } from '@/lib/yard'
import { border, colors, fonts, radius, shadow } from '@/theme'

const SITTER_PRICE = 60 // matches shop_items 'sitter'

/** Paw Streak: this week's check-in rewards, No-spend days and dog sitters. */
export default function CheckIn() {
  const yard = useYard()
  const [message, setMessage] = useState<string | null>(null)
  const counted = !!yard.today
  const next = MILESTONES.find((m) => m > yard.streak)

  const run = (action: () => Promise<void>) => {
    setMessage(null)
    action().catch((e: Error) => setMessage(e.message))
  }

  const buySitter = async () => {
    const ok = await confirm('Hire a dog sitter?', `It costs ${SITTER_PRICE} Biscuits and covers one missed day.`, `Hire 🦴 ${SITTER_PRICE}`)
    if (ok) await yard.buy('sitter')
  }

  return (
    <View style={styles.sheet}>
      <SheetHeader title="Paw Streak" right={<BiscuitPill value={yard.biscuits} />} />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.hero}>
          <Image source={icons.streak} style={styles.heroIcon} contentFit="contain" />
          <T style={styles.count}>{yard.streak}</T>
          <T variant="title">{yard.streak === 1 ? 'day in a row' : 'days in a row'}</T>
          <T variant="small" style={styles.center}>
            {counted
              ? yard.today === 'sitter'
                ? 'A dog sitter covered today.'
                : 'Today counts! Come back tomorrow for the next reward.'
              : 'Log anything today to keep your streak and earn treats.'}
          </T>
        </View>

        <StreakWeek streak={yard.streak} todayCounted={counted} />
        {next && (
          <T variant="small" style={styles.center}>
            {next - yard.streak} more {next - yard.streak === 1 ? 'day' : 'days'} to the {next}-day bonus (Biscuits + a dog sitter)
          </T>
        )}

        {message && <T style={[styles.center, { color: colors.neg }]}>{message}</T>}

        <Card style={styles.row}>
          <Image source={icons.savings} style={styles.rowIcon} />
          <View style={{ flex: 1 }}>
            <T variant="bodyBold">No-spend day</T>
            <T variant="small">{`Didn't spend today? It still counts. ${yard.noSpendLeft} of 2 left this week.`}</T>
          </View>
          <Pressable
            disabled={counted || yard.noSpendLeft <= 0}
            onPress={() => run(yard.markNoSpend)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.btn, (counted || yard.noSpendLeft <= 0) && styles.btnOff, pressed && styles.pressed]}
          >
            <T style={styles.btnText}>{counted ? 'Done' : 'Count it'}</T>
          </Pressable>
        </Card>

        <Card style={styles.row}>
          <Image source={icons.doghouse} style={styles.rowIcon} />
          <View style={{ flex: 1 }}>
            <T variant="bodyBold">Dog sitters · {yard.sitters}/2</T>
            <T variant="small">A sitter covers a day you miss, so your streak keeps going.</T>
          </View>
          <Pressable
            disabled={yard.sitters >= 2}
            onPress={() => run(buySitter)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.btn, yard.sitters >= 2 && styles.btnOff, pressed && styles.pressed]}
          >
            <T style={styles.btnText}>{yard.sitters >= 2 ? 'Full' : `🦴 ${SITTER_PRICE}`}</T>
          </Pressable>
        </Card>

        <View style={styles.treats}>
          <Image source={icons.treat} style={styles.rowIcon} contentFit="contain" />
          <T variant="small">
            You have {yard.treats} {yard.treats === 1 ? 'treat' : 'treats'}. Soon you can feed them to visiting pups.
          </T>
        </View>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.paper },
  body: { paddingHorizontal: 16, paddingBottom: 40, gap: 14 },
  hero: { alignItems: 'center', gap: 2 },
  heroIcon: { width: 64, height: 64 },
  count: { fontFamily: fonts.displayBold, fontSize: 56, lineHeight: 62, color: colors.pinkDeep },
  center: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowIcon: { width: 40, height: 40 },
  btn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: colors.butter,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
    ...shadow,
  },
  btnOff: { backgroundColor: colors.line, borderColor: colors.muted },
  btnText: { fontFamily: fonts.display, fontSize: 14 },
  pressed: { transform: [{ scale: 0.96 }] },
  treats: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center' },
})
