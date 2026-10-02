import { Image } from 'expo-image'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import Animated, {
  FadeIn,
  FadeOut,
  FadeOutUp,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated'

import { Bouncy } from '@/components/bouncy'
import { SheetHeader } from '@/components/sheet-header'
import { BiscuitPill, ScribbleTabs, T } from '@/components/ui'
import { backdrops, icons, type IconName } from '@/lib/art'
import { confirm } from '@/lib/confirm'
import { BACKDROPS } from '@/lib/pups'
import { useYard } from '@/lib/yard'
import { border, colors, fonts, radius, shadow } from '@/theme'

// Things bought with Biscuits. Prices must match public.shop_items (buy_item).
const BISCUIT_ITEMS = [
  { id: 'treat', icon: 'treat', name: 'A treat', blurb: 'Feed a visiting pup for a friendship heart.', price: 15, gain: '+1 treat' },
  { id: 'sitter', icon: 'doghouse', name: 'Dog sitter', blurb: 'Covers a day you miss, so your streak keeps going. Hold up to 2.', price: 60, gain: '+1 sitter' },
] as const

// Real-money packs. ponytail: UI only; prices are placeholders until store products exist
// (StoreKit / Play Billing, e.g. through RevenueCat), which then supply the local price.
const PACKS: { id: string; icon: IconName; name: string; amount: string; price: string; tag?: string }[] = [
  { id: 'treats_10', icon: 'treat_bag', name: 'Treat Bag', amount: '10 treats', price: '$0.99' },
  { id: 'treats_30', icon: 'treat_jar', name: 'Treat Jar', amount: '30 treats', price: '$2.49', tag: 'Popular' },
  { id: 'treats_80', icon: 'treat_basket', name: 'Treat Basket', amount: '80 treats', price: '$4.99', tag: 'Best value' },
  { id: 'biscuits_500', icon: 'biscuit_sack', name: 'Biscuit Sack', amount: '500 Biscuits', price: '$1.99' },
  { id: 'biscuits_1500', icon: 'biscuit_chest', name: 'Biscuit Chest', amount: '1,500 Biscuits', price: '$4.99', tag: 'Best value' },
]

type Tab = 'treats' | 'yard'
type Pack = (typeof PACKS)[number]

/** Shop: treats and dog sitters for Biscuits, real-money packs (coming soon), and yard backdrops. */
export default function Shop() {
  const params = useLocalSearchParams<{ tab?: Tab }>()
  const yard = useYard()
  const [tab, setTab] = useState<Tab>(params.tab ?? 'treats')
  const [message, setMessage] = useState<string | null>(null)
  const [pack, setPack] = useState<Pack | null>(null)

  return (
    <View style={styles.sheet}>
      <SheetHeader
        title="Shop"
        right={
          <View style={styles.wallet}>
            <BiscuitPill value={yard.biscuits} />
            <BiscuitPill value={yard.treats} icon={icons.treat} />
          </View>
        }
      />
      <View style={styles.tabs}>
        <ScribbleTabs
          options={[
            { value: 'treats', label: 'Treats' },
            { value: 'yard', label: 'Yard' },
          ]}
          value={tab}
          onChange={(t) => {
            setTab(t)
            setMessage(null)
          }}
        />
      </View>
      <ScrollView contentContainerStyle={styles.list}>
        {message && (
          <Animated.View entering={FadeIn} exiting={FadeOut}>
            <T style={styles.message}>{message}</T>
          </Animated.View>
        )}
        {tab === 'treats' ? <TreatsTab onMessage={setMessage} onPack={setPack} /> : <YardTab onMessage={setMessage} />}
      </ScrollView>
      {pack && <ComingSoon pack={pack} onClose={() => setPack(null)} />}
    </View>
  )
}

function TreatsTab({ onMessage, onPack }: { onMessage: (m: string | null) => void; onPack: (p: Pack) => void }) {
  return (
    <>
      <T variant="title" style={styles.section}>
        Spend Biscuits
      </T>
      {BISCUIT_ITEMS.map((item) => (
        <BiscuitItem key={item.id} item={item} onMessage={onMessage} />
      ))}

      <View style={styles.sectionRow}>
        <T variant="title">Treat & Biscuit packs</T>
        <View style={styles.soonTag}>
          <T style={styles.soonText}>Coming soon</T>
        </View>
      </View>
      <View style={styles.grid}>
        {PACKS.map((p, i) => (
          <Animated.View key={p.id} entering={ZoomIn.delay(60 * i).springify().damping(14)} style={styles.packCell}>
            <Bouncy onPress={() => onPack(p)} accessibilityRole="button" accessibilityLabel={`${p.name}, ${p.amount}, ${p.price}`} style={styles.pack}>
              {p.tag && (
                <View style={[styles.ribbon, p.tag === 'Best value' && { backgroundColor: colors.mint, borderColor: colors.mintDeep }]}>
                  <T style={styles.ribbonText}>{p.tag}</T>
                </View>
              )}
              <Image source={icons[p.icon]} style={styles.packIcon} contentFit="contain" />
              <T variant="bodyBold">{p.name}</T>
              <T variant="small">{p.amount}</T>
              <View style={styles.priceBtn}>
                <T style={styles.priceText}>{p.price}</T>
              </View>
            </Bouncy>
          </Animated.View>
        ))}
      </View>
      <T variant="small" style={styles.note}>
        You can always earn treats for free by logging each day.
      </T>
    </>
  )
}

/** One Biscuit purchase row: buys straight away, with a pop and a floating "+1" (or a shake if short). */
function BiscuitItem({ item, onMessage }: { item: (typeof BISCUIT_ITEMS)[number]; onMessage: (m: string | null) => void }) {
  const yard = useYard()
  const [gains, setGains] = useState<number[]>([]) // floating "+1"s in flight
  const [busy, setBusy] = useState(false)
  const shake = useSharedValue(0)
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }))
  const full = item.id === 'sitter' && yard.sitters >= 2

  const buy = async () => {
    if (busy || full) return
    onMessage(null)
    const have = yard.biscuits ?? 0
    if (have < item.price) {
      shake.set(withSequence(withTiming(-8, { duration: 50 }), withTiming(8, { duration: 70 }), withTiming(-5, { duration: 60 }), withTiming(0, { duration: 50 })))
      return onMessage(`Need ${item.price - have} more Biscuits. Pups bring them when they visit!`)
    }
    setBusy(true)
    try {
      await yard.buy(item.id)
      const id = Date.now()
      setGains((g) => [...g, id])
      setTimeout(() => setGains((g) => g.filter((x) => x !== id)), 900)
    } catch (e) {
      onMessage((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Animated.View style={[styles.row, shakeStyle]}>
      <Image source={icons[item.icon]} style={styles.rowIcon} contentFit="contain" />
      <View style={{ flex: 1 }}>
        <T variant="bodyBold">
          {item.name}
          {item.id === 'sitter' && <T variant="small"> · {yard.sitters}/2</T>}
          {item.id === 'treat' && <T variant="small"> · you have {yard.treats}</T>}
        </T>
        <T variant="small">{item.blurb}</T>
      </View>
      <Bouncy
        onPress={buy}
        disabled={full}
        accessibilityRole="button"
        accessibilityLabel={full ? `${item.name}: full` : `Buy ${item.name} for ${item.price} Biscuits`}
        style={[styles.buyBtn, full && styles.buyOff]}
      >
        {full ? (
          <T style={styles.buyText}>Full</T>
        ) : (
          <>
            <Image source={icons.biscuit} style={{ width: 18, height: 18 }} contentFit="contain" />
            <T style={styles.buyText}>{item.price}</T>
          </>
        )}
      </Bouncy>
      {gains.map((id) => (
        <Animated.View key={id} entering={ZoomIn.springify().damping(10)} exiting={FadeOutUp.duration(500)} style={styles.gain} pointerEvents="none">
          <T style={styles.gainText}>{item.gain}</T>
        </Animated.View>
      ))}
    </Animated.View>
  )
}

/** Backdrops: buy with Biscuits, then switch. */
function YardTab({ onMessage }: { onMessage: (m: string | null) => void }) {
  const yard = useYard()

  const choose = async (b: (typeof BACKDROPS)[number]) => {
    onMessage(null)
    try {
      if (!yard.owns(b.id)) {
        const have = yard.biscuits ?? 0
        if (have < b.price) return onMessage(`Need ${b.price - have} more Biscuits`)
        const ok = await confirm(`Unlock ${b.name}?`, `It costs ${b.price} Biscuits. You'll have ${have - b.price} left.`, `Unlock 🦴 ${b.price}`)
        if (!ok) return
        await yard.buy(b.id)
      }
      await yard.setBackdrop(b.id)
      if (router.canGoBack()) router.back()
      else router.replace('/')
    } catch (e) {
      onMessage((e as Error).message)
    }
  }

  return (
    <>
      <T variant="small" style={styles.sub}>
        New places for your pups to play. Earn Biscuits when pups visit.
      </T>
      {BACKDROPS.map((b) => {
        const active = yard.backdrop === b.id
        return (
          <Bouncy
            key={b.id}
            onPress={() => choose(b)}
            squish={0.97}
            accessibilityRole="button"
            accessibilityLabel={b.name}
            style={[styles.card, active && styles.cardOn]}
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
          </Bouncy>
        )
      })}
    </>
  )
}

/** Tapping a real-money pack: explain that purchases aren't switched on yet. */
function ComingSoon({ pack, onClose }: { pack: Pack; onClose: () => void }) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.modal}>
          <Image source={icons[pack.icon]} style={styles.modalIcon} contentFit="contain" />
          <T variant="title">{pack.name}</T>
          <T variant="small">
            {pack.amount} · {pack.price}
          </T>
          <T style={styles.modalText}>Packs are coming soon! For now, log each day to earn treats, and pups bring Biscuits when they visit.</T>
          <Bouncy onPress={onClose} accessibilityRole="button" style={styles.okBtn}>
            <T variant="title">Woof, got it</T>
          </Bouncy>
        </Animated.View>
      </Pressable>
    </Modal>
  )
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.paper },
  wallet: { flexDirection: 'row', gap: 6 },
  tabs: { alignItems: 'center', paddingBottom: 8 },
  list: { paddingHorizontal: 16, paddingBottom: 40, gap: 12 },
  sub: { textAlign: 'center' },
  message: { textAlign: 'center', color: colors.neg },
  section: { marginTop: 4 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  soonTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: colors.butter,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.sm,
    transform: [{ rotate: '-4deg' }],
  },
  soonText: { fontFamily: fonts.displayBold, fontSize: 12 },
  note: { textAlign: 'center' },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.lg,
    ...shadow,
  },
  rowIcon: { width: 44, height: 44 },
  buyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    minWidth: 72,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
    backgroundColor: colors.butter,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
    ...shadow,
  },
  buyOff: { backgroundColor: colors.line, borderColor: colors.muted },
  buyText: { fontFamily: fonts.displayBold, fontSize: 16 },
  gain: { position: 'absolute', right: 18, top: -14 },
  gainText: { fontFamily: fonts.displayBold, fontSize: 18, color: colors.pinkDeep },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  packCell: { width: '47.5%', flexGrow: 1 },
  pack: {
    alignItems: 'center',
    gap: 2,
    paddingTop: 16,
    paddingBottom: 12,
    paddingHorizontal: 10,
    backgroundColor: colors.cream,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.lg,
    ...shadow,
  },
  packIcon: { width: 86, height: 86, marginBottom: 4 },
  ribbon: {
    position: 'absolute',
    top: -10,
    right: -6,
    zIndex: 2,
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: colors.pink,
    borderWidth: border.thin,
    borderColor: colors.pinkDeep,
    borderRadius: radius.sm,
    transform: [{ rotate: '6deg' }],
  },
  ribbonText: { fontFamily: fonts.displayBold, fontSize: 11 },
  priceBtn: {
    marginTop: 8,
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingVertical: 8,
    backgroundColor: colors.pinkDeep,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
  },
  priceText: { fontFamily: fonts.displayBold, fontSize: 16, color: '#fff' },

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

  scrim: { flex: 1, backgroundColor: 'rgba(62, 74, 94, 0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  modal: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    gap: 6,
    padding: 20,
    backgroundColor: colors.paper,
    borderWidth: border.thick,
    borderColor: colors.ink,
    borderRadius: radius.xl,
  },
  modalIcon: { width: 110, height: 110 },
  modalText: { textAlign: 'center', marginVertical: 6 },
  okBtn: {
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingVertical: 12,
    backgroundColor: colors.butter,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
    ...shadow,
  },
})
