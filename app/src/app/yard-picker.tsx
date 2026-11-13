import { Image } from 'expo-image'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'

import { Bouncy } from '@/components/bouncy'
import { Pup } from '@/components/pup'
import { SheetHeader } from '@/components/sheet-header'
import { T } from '@/components/ui'
import { stickers } from '@/lib/art'
import { confirm } from '@/lib/confirm'
import { SPOT_LEVELS, spotPrice } from '@/lib/levels'
import { ALL_DOGS } from '@/lib/pups'
import { useYard } from '@/lib/yard'
import { border, colors, fonts, radius, shadow } from '@/theme'

/** Who's out today? Choose which of your pups are in the yard, up to your spots. */
export default function YardPicker() {
  const yard = useYard()
  const [hint, setHint] = useState<string | null>(null)
  const [buying, setBuying] = useState(false)
  const [buyHint, setBuyHint] = useState<string | null>(null) // shown by the Buy button, which sits far below the top hint
  const full = yard.yard.length >= yard.spots

  const toggle = (dogId: string) => {
    setHint(null)
    const out = yard.yard.includes(dogId)
    if (!out && full) return setHint('No free spots — take a pup in first')
    yard.setYard(out ? yard.yard.filter((d) => d !== dogId) : [...yard.yard, dogId]).catch((e: Error) => setHint(e.message))
  }

  const buy = async () => {
    if (buying || price === null) return
    const have = yard.biscuits ?? 0
    // like every other Biscuit spend: ask first (only when you can afford it; otherwise the server says why)
    if (have >= price && !(await confirm('Buy a yard spot?', `It costs ${price} Biscuits. You'll have ${have - price} left.`, `Buy 🦴 ${price}`))) return
    setBuying(true)
    setBuyHint(null)
    try {
      await yard.buySpot()
    } catch (e) {
      setBuyHint((e as Error).message)
    }
    setBuying(false)
  }

  // Spots still to come: the free ones from levels, then the next one to buy.
  const levelSpots = SPOT_LEVELS.filter((l) => yard.level < l)
  const price = spotPrice(yard.boughtSpots)
  // your pups first (oldest first), then the breeds still to find
  const dogs = [...ALL_DOGS].sort((a, b) => rank(yard.pups, a.id) - rank(yard.pups, b.id))

  return (
    <View style={styles.sheet}>
      <SheetHeader title="Who's out today?" />
      <ScrollView contentContainerStyle={styles.body}>
        <T variant="small" style={styles.sub}>
          {yard.yard.length} of {yard.spots} spots · tap a pup to put it out or take it in
        </T>
        {hint && (
          <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.hint}>
            <T variant="bodyBold">{hint}</T>
          </Animated.View>
        )}

        <View style={styles.grid}>
          {dogs.map((d) => {
            if (!yard.pups.includes(d.id))
              return (
                <View key={d.id} style={[styles.cell, styles.unfound]}>
                  <View style={styles.art}>
                    <Image source={stickers[d.id]} style={styles.silhouette} contentFit="contain" tintColor={colors.ink} />
                  </View>
                  <T variant="bodyBold">???</T>
                  <T variant="small" style={styles.center}>
                    {d.unlock ? `Find at a level-up, or: ${d.unlock}` : 'Find at a level-up'}
                  </T>
                </View>
              )
            const out = yard.yard.includes(d.id)
            return (
              <Pressable
                key={d.id}
                onPress={() => toggle(d.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: out }}
                accessibilityLabel={`${yard.nameOf(d.id)}${out ? ', out in the yard' : ''}`}
                style={({ pressed }) => [styles.cell, out && styles.out, pressed && { transform: [{ scale: 0.97 }] }]}
              >
                <View style={styles.art}>
                  <Pup dog={d} pose="sit" outfit={yard.outfits[d.id]} width={76} style={yard.style} />
                </View>
                <T variant="bodyBold">{yard.nameOf(d.id)}</T>
                <T variant="small">{out ? 'In the yard' : 'Resting'}</T>
                {out && (
                  <View style={styles.check}>
                    <T style={styles.checkText}>✓</T>
                  </View>
                )}
              </Pressable>
            )
          })}
        </View>

        <T variant="title" style={styles.heading}>
          More spots
        </T>
        {levelSpots.map((l) => (
          <View key={l} style={styles.spot}>
            <T variant="bodyBold">🔒 +1 spot</T>
            <T variant="small">Unlocks at Lv {l}</T>
          </View>
        ))}
        {price !== null ? (
          <View style={styles.spot}>
            <T variant="bodyBold">+1 spot for 🦴 {price}</T>
            <Bouncy
              onPress={buy}
              disabled={buying}
              accessibilityRole="button"
              accessibilityLabel={`Buy a yard spot for ${price} Biscuits`}
              // dimmed when short, but still tappable so it can say why
              style={[styles.buy, (yard.biscuits ?? 0) < price ? styles.buyOff : styles.buyOn]}
            >
              <T variant="bodyBold">Buy 🦴 {price}</T>
            </Bouncy>
          </View>
        ) : (
          <T variant="small" style={styles.center}>
            All spots bought. Your yard is as big as it gets!
          </T>
        )}
        {buyHint && (
          <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.hint}>
            <T variant="bodyBold">{buyHint}</T>
          </Animated.View>
        )}
      </ScrollView>
    </View>
  )
}

const rank = (pups: string[], id: string) => (pups.includes(id) ? pups.indexOf(id) : 100)

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.paper },
  body: { paddingHorizontal: 16, paddingBottom: 40, gap: 10 },
  sub: { textAlign: 'center' },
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: {
    width: '30%',
    flexGrow: 1,
    alignItems: 'center',
    padding: 8,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.line,
    borderRadius: radius.lg,
  },
  out: { borderColor: colors.ink, backgroundColor: colors.cream, ...shadow },
  unfound: { backgroundColor: colors.line, borderColor: colors.line },
  art: { height: 100, justifyContent: 'flex-end', alignItems: 'center' },
  silhouette: { width: 66, height: 84, opacity: 0.18 },
  check: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mintDeep,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: 12,
  },
  checkText: { fontFamily: fonts.displayBold, fontSize: 13, color: '#fff' },
  heading: { marginTop: 8 },
  spot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
    borderStyle: 'dashed',
  },
  buy: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: border.thin, borderColor: colors.ink },
  buyOn: { backgroundColor: colors.butter },
  buyOff: { backgroundColor: colors.line, borderColor: colors.line },
})
