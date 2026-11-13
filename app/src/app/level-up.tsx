import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'

import { Bouncy } from '@/components/bouncy'
import { Pup } from '@/components/pup'
import { SheetHeader } from '@/components/sheet-header'
import { T } from '@/components/ui'
import { openOffers } from '@/lib/levels'
import { dogById } from '@/lib/pups'
import { useYard } from '@/lib/yard'
import { border, colors, fonts, radius, shadow } from '@/theme'

/** Level N! Choose a new friend from that level's offer (the lowest waiting one by default). */
export default function LevelUp() {
  const yard = useYard()
  const params = useLocalSearchParams<{ level?: string }>()
  const open = openOffers(yard.offers, yard.pups)
  const offer = open.find((o) => String(o.level) === params.level) ?? open[0]
  const [busy, setBusy] = useState(false)
  const [hint, setHint] = useState<string | null>(null)

  const pick = async (dog: string | null) => {
    if (busy || !offer) return
    setBusy(true)
    setHint(null)
    try {
      await yard.pickPup(offer.level, dog)
      router.back()
    } catch (e) {
      setHint((e as Error).message)
      setBusy(false)
    }
  }

  if (!offer)
    return (
      <View style={styles.sheet}>
        <SheetHeader title="Pawket Level" />
        <T style={styles.center}>Nothing to choose right now.</T>
      </View>
    )

  return (
    <View style={styles.sheet}>
      <SheetHeader title={`Level ${offer.level}!`} />
      <ScrollView contentContainerStyle={styles.body}>
        <T variant="title" style={styles.center}>
          Choose a new friend
        </T>
        {hint && (
          <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.hint}>
            <T variant="bodyBold">{hint}</T>
          </Animated.View>
        )}

        {offer.choices.map((id) => {
          const dog = dogById(id)
          return (
            <Bouncy
              key={id}
              onPress={() => pick(id)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={`Choose ${yard.nameOf(id)} the ${dog.breed}`}
              style={[styles.card, shadow]}
            >
              <View style={styles.art}>
                <Pup dog={dog} pose="happy" width={110} style={yard.style} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <T variant="title">{yard.nameOf(id)}</T>
                <T variant="small">{dog.breed}</T>
                <View style={styles.tag}>
                  <T style={styles.tagText}>{dog.rarity.toUpperCase()}</T>
                </View>
              </View>
            </Bouncy>
          )
        })}

        {offer.choices.length === 0 && (
          <>
            <T style={styles.center}>{"You've found all of these already!"}</T>
            <Bouncy onPress={() => pick(null)} disabled={busy} accessibilityRole="button" style={[styles.butterBtn, shadow]}>
              <T variant="title">Take 🦴 {offer.level * 20} instead</T>
            </Bouncy>
          </>
        )}

        <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={8} style={styles.later}>
          <T variant="bodyBold">Later</T>
        </Pressable>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.paper },
  body: { paddingHorizontal: 16, paddingBottom: 40, gap: 12 },
  center: { textAlign: 'center' },
  hint: {
    alignSelf: 'center',
    paddingVertical: 6,
    paddingHorizontal: 14,
    backgroundColor: colors.pink,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.pill,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    backgroundColor: colors.cream,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.lg,
  },
  art: { width: 120, alignItems: 'center' }, // no fixed height: some breeds are taller
  tag: { alignSelf: 'flex-start', paddingVertical: 2, paddingHorizontal: 8, backgroundColor: colors.butter, borderRadius: radius.pill },
  tagText: { fontFamily: fonts.displayBold, fontSize: 12 },
  butterBtn: {
    alignItems: 'center',
    paddingVertical: 14,
    backgroundColor: colors.butter,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.pill,
  },
  later: { alignSelf: 'center', padding: 10 },
})
