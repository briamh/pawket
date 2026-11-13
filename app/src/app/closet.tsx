import { Image } from 'expo-image'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import Animated, { ZoomIn } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Pup, pupWidth, type Pose } from '@/components/pup'
import { SheetHeader } from '@/components/sheet-header'
import { BiscuitPill, T } from '@/components/ui'
import { icons, items as itemArt } from '@/lib/art'
import { confirm } from '@/lib/confirm'
import { ALL_DOGS, dogById, DOGS, ITEMS, type Outfit, type Slot } from '@/lib/pups'
import { useYard } from '@/lib/yard'
import { border, colors, fonts, radius, shadow } from '@/theme'

const POSES: Pose[] = ['sit', 'happy', 'idle', 'lookUp']
const TABS: { id: Slot | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'head', label: 'Hats' },
  { id: 'eyes', label: 'Glasses' },
  { id: 'neck', label: 'Neck' },
]

/** Pup Closet: pick a pup, try things on, buy premium items with Biscuits. */
export default function Closet() {
  const params = useLocalSearchParams<{ dog?: string }>()
  const yard = useYard()
  const insets = useSafeAreaInsets()
  const [dogId, setDogId] = useState(params.dog ?? DOGS[0].id)
  const [tab, setTab] = useState<Slot | 'all'>('all')
  const [pose, setPose] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  const dog = dogById(dogId)
  const outfit: Outfit = yard.outfits[dog.id] ?? {}
  const size = yard.style === 'sticker' || POSES[pose] === 'sit' ? 1.3 : 1.15

  const save = (next: Outfit) => yard.setOutfit(dog.id, next).catch((e: Error) => setMessage(e.message))

  const tap = async (item: (typeof ITEMS)[number]) => {
    setMessage(null)
    if (!yard.owns(item.id)) {
      if ((yard.biscuits ?? 0) < item.price) return setMessage(`Need ${item.price - (yard.biscuits ?? 0)} more Biscuits`)
      if (!(await confirm(`Buy the ${item.label}?`, `It costs ${item.price} Biscuits.`, `Buy 🦴 ${item.price}`))) return
      try {
        await yard.buy(item.id)
        setMessage(`Bought the ${item.label}! 🦴 −${item.price}`)
      } catch (e) {
        return setMessage((e as Error).message)
      }
    }
    const next = { ...outfit }
    if (next[item.slot] === item.id) delete next[item.slot]
    else next[item.slot] = item.id
    save(next)
    setPose((p) => (p + 1) % POSES.length) // a little celebratory pose change
  }

  return (
    <View style={styles.sheet}>
      <SheetHeader title="Pup Closet" right={<BiscuitPill value={yard.biscuits} />} />

      <View style={styles.stage}>
        <Pressable onPress={() => setPose((p) => (p + 1) % POSES.length)} accessibilityRole="button" accessibilityLabel="Change pose">
          <View style={styles.spot} />
          <Animated.View key={`${dog.id}-${pose}`} entering={ZoomIn.springify().damping(10)}>
            <Pup dog={dog} pose={POSES[pose]} outfit={outfit} width={Math.round(pupWidth(dog, yard.style) * size)} style={yard.style} />
          </Animated.View>
        </Pressable>
        <T variant="title">{yard.nameOf(dog.id)}</T>
        <T variant="small">{dog.breed}</T>
        {Object.keys(outfit).length > 0 && (
          <Pressable onPress={() => save({})} hitSlop={8}>
            <T variant="small" style={styles.clear}>
              Take it all off
            </T>
          </Pressable>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.dogRow} contentContainerStyle={styles.dogs}>
        {ALL_DOGS.filter((d) => !d.unlock || yard.unlocked.includes(d.id)).map((d) => (
          <Pressable
            key={d.id}
            onPress={() => setDogId(d.id)}
            accessibilityRole="button"
            accessibilityLabel={yard.nameOf(d.id)}
            accessibilityState={{ selected: d.id === dog.id }}
            style={[styles.dogChip, d.id === dog.id && styles.dogChipOn]}
          >
            <Pup dog={d} pose="sit" outfit={yard.outfits[d.id]} width={48} style={yard.style} />
          </Pressable>
        ))}
      </ScrollView>

      <View style={[styles.panel, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.tabs}>
          {TABS.map((t) => (
            <Pressable key={t.id} onPress={() => setTab(t.id)} style={[styles.tab, tab === t.id && styles.tabOn]} accessibilityRole="tab">
              <T style={styles.tabText}>{t.label}</T>
            </Pressable>
          ))}
        </View>
        {message && (
          <T variant="small" style={styles.message}>
            {message}
          </T>
        )}
        <ScrollView contentContainerStyle={styles.grid}>
          {ITEMS.filter((i) => tab === 'all' || i.slot === tab).map((item) => {
            const on = outfit[item.slot] === item.id
            return (
              <Pressable
                key={item.id}
                onPress={() => tap(item)}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                style={({ pressed }) => [styles.item, on && styles.itemOn, pressed && { transform: [{ scale: 0.96 }] }]}
              >
                <Image source={itemArt[item.id]} style={styles.itemArt} contentFit="contain" />
                <T style={styles.itemName} numberOfLines={1}>
                  {item.label}
                </T>
                {on ? (
                  <T style={[styles.tag, styles.tagOn]}>Wearing ✓</T>
                ) : yard.owns(item.id) ? (
                  <T style={styles.tag}>{item.price ? 'Owned' : 'Free'}</T>
                ) : (
                  <View style={styles.price}>
                    <Image source={icons.biscuit} style={{ width: 16, height: 16 }} />
                    <T style={styles.tag}>{item.price}</T>
                  </View>
                )}
              </Pressable>
            )
          })}
        </ScrollView>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.paper },
  stage: { alignItems: 'center', justifyContent: 'flex-end', minHeight: 250, paddingTop: 28, paddingBottom: 6, gap: 2 },
  spot: { position: 'absolute', bottom: 0, left: '5%', right: '5%', height: 24, borderRadius: 999, backgroundColor: colors.mint },
  clear: { color: colors.pinkDeep, marginTop: 2 },
  dogRow: { flexGrow: 0 },
  dogs: { gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  dogChip: {
    width: 62,
    height: 62,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 31,
    borderWidth: border.thin,
    borderColor: colors.line,
    backgroundColor: colors.cream,
    overflow: 'hidden',
  },
  dogChipOn: { borderColor: colors.ink, backgroundColor: colors.butter },
  panel: {
    flex: 1,
    backgroundColor: colors.cream,
    borderTopWidth: border.thick,
    borderColor: colors.ink,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingTop: 12,
  },
  tabs: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, marginBottom: 8 },
  tab: { paddingVertical: 5, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: border.thin, borderColor: 'transparent' },
  tabOn: { backgroundColor: colors.paper, borderColor: colors.ink },
  tabText: { fontFamily: fonts.display, fontSize: 14 },
  message: { textAlign: 'center', color: colors.ink, marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16, paddingBottom: 16 },
  item: {
    width: '31%',
    alignItems: 'center',
    gap: 2,
    padding: 8,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
    ...shadow,
  },
  itemOn: { backgroundColor: colors.butter },
  itemArt: { width: 52, height: 52 },
  itemName: { fontFamily: fonts.display, fontSize: 12 },
  tag: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.inkSoft },
  tagOn: { color: colors.pos },
  price: { flexDirection: 'row', alignItems: 'center', gap: 2 },
})
