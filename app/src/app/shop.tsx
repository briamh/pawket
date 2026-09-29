import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'

import { SheetHeader } from '@/components/sheet-header'
import { BiscuitPill, T } from '@/components/ui'
import { backdrops, icons } from '@/lib/art'
import { confirm } from '@/lib/confirm'
import { BACKDROPS } from '@/lib/pups'
import { useYard } from '@/lib/yard'
import { border, colors, fonts, radius, shadow } from '@/theme'

/** Yard Shop: buy and switch yard backdrops with Biscuits. */
export default function Shop() {
  const yard = useYard()
  const [message, setMessage] = useState<string | null>(null)

  const choose = async (b: (typeof BACKDROPS)[number]) => {
    setMessage(null)
    try {
      if (!yard.owns(b.id)) {
        const have = yard.biscuits ?? 0
        if (have < b.price) return setMessage(`Need ${b.price - have} more Biscuits`)
        const ok = await confirm(`Unlock ${b.name}?`, `It costs ${b.price} Biscuits. You'll have ${have - b.price} left.`, `Unlock 🦴 ${b.price}`)
        if (!ok) return
        await yard.buy(b.id)
      }
      await yard.setBackdrop(b.id)
      if (router.canGoBack()) router.back()
      else router.replace('/')
    } catch (e) {
      setMessage((e as Error).message)
    }
  }

  return (
    <View style={styles.sheet}>
      <SheetHeader title="Yard Shop" right={<BiscuitPill value={yard.biscuits} />} />
      <ScrollView contentContainerStyle={styles.list}>
        <T variant="small" style={styles.sub}>
          New places for your pups to play. Earn Biscuits when pups visit.
        </T>
        {message && <T style={styles.message}>{message}</T>}
        {BACKDROPS.map((b) => {
          const active = yard.backdrop === b.id
          return (
            <Pressable
              key={b.id}
              onPress={() => choose(b)}
              accessibilityRole="button"
              accessibilityLabel={b.name}
              style={({ pressed }) => [styles.card, active && styles.cardOn, pressed && { transform: [{ scale: 0.98 }] }]}
            >
              <View style={[styles.thumb, { backgroundColor: b.sky[1] }]}>
                <Image source={backdrops[b.art]} style={StyleSheet.absoluteFill} contentFit="cover" />
                {b.weather && <T style={styles.weather}>{b.weather === 'snow' ? '❄ Snowfall' : '🌸 Petals'}</T>}
              </View>
              <View style={styles.info}>
                <View style={{ flex: 1 }}>
                  <T variant="title">{b.name}</T>
                  <T variant="small">{b.blurb}</T>
                </View>
                {active ? (
                  <T style={[styles.tag, { color: colors.pos }]}>In use</T>
                ) : yard.owns(b.id) ? (
                  <T style={styles.tag}>Use</T>
                ) : (
                  <View style={styles.price}>
                    <Image source={icons.biscuit} style={{ width: 20, height: 20 }} />
                    <T style={styles.tag}>{b.price}</T>
                  </View>
                )}
              </View>
            </Pressable>
          )
        })}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.paper },
  list: { paddingHorizontal: 16, paddingBottom: 40, gap: 12 },
  sub: { textAlign: 'center' },
  message: { textAlign: 'center', color: colors.neg },
  card: {
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.lg,
    overflow: 'hidden',
    ...shadow,
  },
  cardOn: { backgroundColor: colors.butter },
  thumb: { height: 120 },
  weather: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    backgroundColor: colors.paper,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  info: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  tag: { fontFamily: fonts.display, fontSize: 15 },
  price: { flexDirection: 'row', alignItems: 'center', gap: 3 },
})
