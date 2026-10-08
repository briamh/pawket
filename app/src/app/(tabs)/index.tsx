import { Image } from 'expo-image'
import { router, useFocusEffect } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import { Gesture, GestureDetector, ScrollView, type GestureType } from 'react-native-gesture-handler'
import Animated, {
  FadeIn,
  FadeOut,
  runOnJS,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { DayReceipt } from '@/components/day-receipt'
import { DayRewardModal } from '@/components/day-reward'
import { drawStyle, Pup } from '@/components/pup'
import { Sky, sunBox, useParallax } from '@/components/sky'
import { Bar, BiscuitPill, T } from '@/components/ui'
import { Weather } from '@/components/weather'
import { YardPup } from '@/components/yard-pup'
import { useLiveQuery } from '@/db/use-live-query'
import { listBudgetsForMonth } from '@/db/money'
import { getWelcomed, markWelcomed, todaysVisits } from '@/db/visits'
import { askOnce } from '@/lib/reminders'
import { backdrops, icons, pups, stickers, type IconName } from '@/lib/art'
import { budgetMood, moneyLines as talkAbout } from '@/lib/budget-talk'
import { formatCents } from '@/lib/money'
import { toDay } from '@/lib/dates'
import { backdropById, dogById, DOGS, friendLevel, MAX_DAILY_VISITS, type Dog } from '@/lib/pups'
import { useSession } from '@/lib/session'
import { useYard, type PupStyle } from '@/lib/yard'
import { border, colors, fonts, radius, shadow } from '@/theme'

// The backdrop art is 2282×1704; it fills the screen height and scrolls sideways.
const ART_ASPECT = 2282 / 1704
const Y_MIN = 0.62 // where pups' feet can be, as fractions of the screen height
const Y_MAX = 0.8
const YardScroll = Animated.createAnimatedComponent(ScrollView)
const PULL_READY = 90 // pull the yard down this far for today's receipt
const MINIMAP_W = 64

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

const MOOD_COLOR = { happy: colors.pos, worried: colors.butterDeep, glum: colors.neg }

const SIDE_BUTTONS: { id: 'checkin' | 'dogex' | 'shop' | 'closet'; icon: IconName; label: string }[] = [
  { id: 'checkin', icon: 'streak', label: 'Streak' },
  { id: 'dogex', icon: 'dogex', label: 'Dog-ex' },
  { id: 'shop', icon: 'shop', label: 'Shop' },
  { id: 'closet', icon: 'clothing', label: 'Closet' },
]

/** The yard: today's visiting pups, the HUD, and the "a pup is visiting!" welcome. */
export default function Home() {
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const db = useSQLiteContext()
  const session = useSession()
  const yard = useYard()
  const backdrop = backdropById(yard.backdrop)
  const worldW = Math.round(height * ART_ASPECT)
  const startX = Math.max(0, worldW * 0.395 - width / 2) // opens centred on the dog house
  const scroll = useRef<ScrollView>(null)
  const placed = useRef(false)
  // Scroll position on the UI thread: drives the sky parallax and keeps pups on screen.
  const scrollX = useSharedValue(startX)
  // The pan arrows and minimap show while the yard moves (or a pup is carried), then fade.
  const chrome = useSharedValue(1)
  const wake = () => {
    'worklet'
    chrome.set(withSequence(withTiming(1, { duration: 150 }), withDelay(1500, withTiming(0, { duration: 400 }))))
  }
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.value = e.contentOffset.x
    wake()
  })
  useEffect(() => {
    chrome.set(withDelay(1500, withTiming(0, { duration: 400 })))
  }, [chrome])
  // hidden arrows shouldn't catch taps at the screen edges
  const [arrowsLive, setArrowsLive] = useState(true)
  useAnimatedReaction(
    () => chrome.value > 0.05,
    (live, was) => {
      if (live !== was) runOnJS(setArrowsLive)(live)
    },
  )
  const parallax = useParallax(scrollX)
  const [sunSpins, setSunSpins] = useState(0)
  const maxX = Math.max(0, worldW - width)

  // Pan arrows and the minimap.
  const look = (dir: number) => scroll.current?.scrollTo({ x: clamp(scrollX.get() + dir * width * 0.8, 0, maxX), animated: true })
  const atLeft = useDerivedValue(() => withTiming(scrollX.value > 8 ? 1 : 0, { duration: 200 }))
  const atRight = useDerivedValue(() => withTiming(scrollX.value < maxX - 8 ? 1 : 0, { duration: 200 }))
  const leftArrow = useAnimatedStyle(() => ({ opacity: chrome.value * atLeft.value }))
  const rightArrow = useAnimatedStyle(() => ({ opacity: chrome.value * atRight.value }))
  const minimap = useAnimatedStyle(() => ({ opacity: chrome.value }))
  const thumb = useAnimatedStyle(() => ({ left: (scrollX.value / worldW) * MINIMAP_W }))

  // Carrying a pup to the screen edge pans the yard.
  const panBy = (dx: number) => {
    const from = scrollX.get()
    const to = clamp(from + dx, 0, maxX)
    scroll.current?.scrollTo({ x: to, animated: false })
    scrollX.set(to)
    return to - from
  }

  // Today's visitors: the first three expense categories, each with its pup.
  const day = toDay(new Date())
  const visits = useLiveQuery(`visits:${day}`, ['entries', 'categories'], (d) => todaysVisits(d)).data
  const dogsToday = useMemo(() => yard.yard.map(dogById), [yard.yard]) // replaced by the resident yard in Task 4
  const visitors = useMemo(
    () => (dogsToday.length ? (visits ?? []).map((v, i) => ({ ...v, dog: dogsToday[i] })) : []),
    [visits, dogsToday],
  )

  // This month's budgets set the pups' mood and give them real numbers to talk about.
  const now = new Date()
  const budgets = useLiveQuery(`budgets:${now.getFullYear()}-${now.getMonth()}`, ['budgets', 'entries', 'categories'], (d) =>
    listBudgetsForMonth(d, now.getFullYear(), now.getMonth()),
  ).data
  const { mood, left } = useMemo(() => budgetMood(budgets ?? []), [budgets])
  const moneyLines = useMemo(() => talkAbout(budgets ?? []), [budgets])

  // The visits + budget chip above the + button fades into a small bubble when tapped.
  const [chipHidden, setChipHidden] = useState(false)
  useEffect(() => {
    db.getFirstAsync<{ value: string }>("select value from meta where key = 'yard:chip'").then((r) => setChipHidden(r?.value === 'hidden'))
  }, [db])
  const toggleChip = () => {
    setChipHidden(!chipHidden)
    db.runAsync("insert or replace into meta (key, value) values ('yard:chip', ?)", chipHidden ? 'shown' : 'hidden')
  }

  const [welcomed, setWelcomed] = useState<string[] | null>(null)

  useEffect(() => {
    getWelcomed(db, day).then(setWelcomed)
  }, [db, day])
  const [justWelcomed, setJustWelcomed] = useState<string[]>([]) // these pups get an entrance
  const arriving = welcomed && visitors.find((v) => !welcomed.includes(v.category_id))
  const inYard = visitors.filter((v) => welcomed?.includes(v.category_id))

  // Once a month, after any welcome or celebration: last month's report card (if anything was logged).
  const quiet = welcomed !== null && !arriving && !yard.reward && !yard.newUnlocks[0]
  useEffect(() => {
    if (!quiet) return
    const last = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const ym = `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, '0')}`
    ;(async () => {
      if (await db.getFirstAsync("select 1 from meta where key = 'report:' || ?", ym)) return
      const any = await db.getFirstAsync(
        'select 1 from entries where deleted_at is null and occurred_at >= ? and occurred_at < ? limit 1',
        last.toISOString(),
        new Date(now.getFullYear(), now.getMonth(), 1).toISOString(),
      )
      await db.runAsync("insert or replace into meta (key, value) values ('report:' || ?, '1')", ym)
      if (any) router.push({ pathname: '/report', params: { ym } })
    })()
  }, [quiet]) // eslint-disable-line react-hooks/exhaustive-deps

  const [selected, setSelected] = useState<string | null>(null) // the pup whose card is open
  const [poke, setPoke] = useState<{ dog: string; x: number; at: number } | null>(null)
  const patted = useRef(new Set<string>())
  const [fedAt, setFedAt] = useState<Partial<Record<string, number>>>({})
  const selectedPup = inYard.find((v) => v.dog.id === selected)?.dog
  // On iOS the yard stays mounted under the other tabs (see (tabs)/_layout), and its
  // pup gestures would still catch taps there. Only take touches while it's the open tab.
  const [focused, setFocused] = useState(true)
  useFocusEffect(
    useCallback(() => {
      setFocused(true)
      return () => setFocused(false)
    }, []),
  )
  const [toast, setToast] = useState<string | null>(null)
  const flash = useCallback((msg: string) => setToast(msg), [])
  // Small rewards earned elsewhere (income logged) wait until the yard is open.
  const { notice, clearNotice } = yard
  const shown = toast ?? (focused ? notice : null)
  useEffect(() => {
    if (!shown) return
    const id = setTimeout(() => {
      setToast(null)
      if (shown === notice) clearNotice()
    }, 2200)
    return () => clearTimeout(id)
  }, [shown]) // eslint-disable-line react-hooks/exhaustive-deps

  const welcome = async () => {
    if (!arriving) return
    await markWelcomed(db, day, arriving.category_id)
    setJustWelcomed((j) => [...j, arriving.category_id])
    setWelcomed(await getWelcomed(db, day))
    flash(`${arriving.dog.name} joined the yard! 🦴 +5`)
    yard.claimVisits()
    askOnce(db) // a gentle reminder offer, now that they've met a pup
  }

  const [switching, setSwitching] = useState<PupStyle | null>(null)
  const switchStyle = (to: PupStyle) => {
    if (switching || to === yard.style) return
    setSwitching(to)
    // A short pause while the other drawings load in, like the mockup's loader.
    setTimeout(() => {
      yard.setStyle(to).catch((e: Error) => flash(e.message))
      setTimeout(() => setSwitching(null), 350)
    }, 700)
  }

  const feed = async (dog: Dog) => {
    try {
      if (!yard.treats) await yard.buy('treat')
      const r = await yard.feed(dog.id)
      setFedAt((f) => ({ ...f, [dog.id]: Date.now() }))
      flash(
        r.level_up
          ? `${dog.name} is now friendship Lv ${r.level}! 🦴 +${r.level * 25} and a treat`
          : `${dog.name} loved it! ♥ +1 · 🦴 +2`,
      )
    } catch (e) {
      flash((e as Error).message)
    }
  }

  // Tapping a pup: open its card, nearby pups notice, and the first pat each day pays 1 Biscuit.
  const tapPup = (dogId: string, x: number) => {
    setSelected(dogId)
    setPoke({ dog: dogId, x, at: Date.now() })
    const key = `${day}:${dogId}`
    if (patted.current.has(key)) return
    patted.current.add(key)
    yard.pet(dogId).then((paid) => paid && flash(`${dogById(dogId).name} loved the pat! 🦴 +1`))
  }

  const openCloset = useCallback((dogId: string) => router.push({ pathname: '/closet', params: { dog: dogId } }), [])

  // Pull the yard down for today's receipt.
  const [receiptOpen, setReceiptOpen] = useState(false)
  const pull = useSharedValue(0)
  const pullRef = useRef<GestureType>(undefined)
  // runs alongside the yard's scroll view, which would otherwise keep the touch
  const pullDown = Gesture.Pan()
    .withRef(pullRef) // eslint-disable-line react-hooks/refs -- gesture-handler only stores it
    .enabled(focused)
    .runOnJS(true)
    .activeOffsetY(20)
    .failOffsetX([-15, 15])
    .onUpdate((e) => pull.set(clamp(e.translationY, 0, 140)))
    .onEnd((e) => e.translationY > PULL_READY && setReceiptOpen(true))
    .onFinalize(() => pull.set(withSpring(0, { damping: 18 })))
  const pullShift = useAnimatedStyle(() => ({ transform: [{ translateY: pull.value * 0.35 }] }))
  const pullHint = useAnimatedStyle(() => ({
    opacity: Math.min(1, pull.value / 30),
    backgroundColor: pull.value > PULL_READY ? colors.butter : colors.paper,
  }))

  return (
    <View style={[styles.fill, { backgroundColor: backdrop.sky[0] }]} pointerEvents={focused ? 'auto' : 'none'}>
      <Sky colors={backdrop.sky} scrollX={scrollX} viewW={width} worldW={worldW} spins={sunSpins} />

      <GestureDetector gesture={pullDown}>
        <Animated.View style={[StyleSheet.absoluteFill, pullShift]}>
          <YardScroll
            ref={scroll}
            simultaneousHandlers={pullRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentOffset={{ x: startX, y: 0 }}
            scrollEventThrottle={16}
            onScroll={onScroll}
            onContentSizeChange={() => {
              // web ignores contentOffset, so scroll to the start once laid out
              if (placed.current) return
              placed.current = true
              scroll.current?.scrollTo({ x: startX, animated: false })
            }}
            style={StyleSheet.absoluteFill}
          >
            <View style={{ width: worldW, height }}>
              <Image key={backdrop.id} source={backdrops[backdrop.art]} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
              {inYard.map((v, i) => (
                <YardPup
                  key={`${v.dog.id}-${drawStyle(v.dog.id, yard.style)}`}
                  dog={v.dog}
                  style={drawStyle(v.dog.id, yard.style)}
                  outfit={yard.outfits[v.dog.id]}
                  slot={i}
                  worldW={worldW}
                  yMin={height * Y_MIN}
                  yMax={height * Y_MAX}
                  scrollX={scrollX}
                  viewW={width}
                  isNew={justWelcomed.includes(v.category_id)}
                  onOpenCloset={openCloset}
                  onTap={tapPup}
                  poke={poke}
                  onEdgePan={panBy}
              onCarry={wake}
                  active={focused}
                  mood={mood}
                  moneyLines={moneyLines}
                  fedAt={fedAt[v.dog.id]}
                />
              ))}
            </View>
          </YardScroll>
        </Animated.View>
      </GestureDetector>

      {/* the sun sits behind the scenery, so its tap target rides on top */}
      <Animated.View style={[styles.skyTaps, parallax]} pointerEvents="box-none">
        <Pressable
          style={sunBox(width, worldW, insets.top)}
          onPress={() => setSunSpins((n) => n + 1)}
          accessibilityRole="button"
          accessibilityLabel="Sun"
        />
      </Animated.View>

      {backdrop.weather && <Weather kind={backdrop.weather} />}

      <Animated.View style={[styles.pullHint, shadow, { top: insets.top + 8 }, pullHint]} pointerEvents="none">
        <T variant="bodyBold">{"Pull down for today's receipt"}</T>
      </Animated.View>
      <Animated.View style={[styles.arrow, styles.arrowLeft, shadow, leftArrow]} pointerEvents={arrowsLive ? 'auto' : 'none'}>
        <Pressable onPress={() => look(-1)} hitSlop={6} accessibilityRole="button" accessibilityLabel="Look left" style={styles.arrowBtn}>
          <T style={styles.arrowText}>‹</T>
        </Pressable>
      </Animated.View>
      <Animated.View style={[styles.arrow, styles.arrowRight, shadow, rightArrow]} pointerEvents={arrowsLive ? 'auto' : 'none'}>
        <Pressable onPress={() => look(1)} hitSlop={6} accessibilityRole="button" accessibilityLabel="Look right" style={styles.arrowBtn}>
          <T style={styles.arrowText}>›</T>
        </Pressable>
      </Animated.View>
      <Animated.View style={[styles.minimap, { bottom: insets.bottom + 132 }, minimap]} pointerEvents="none">
        <Animated.View style={[styles.minimapThumb, { width: (MINIMAP_W * width) / worldW }, thumb]} />
      </Animated.View>

      {/* HUD */}
      <View style={[styles.hudLeft, { top: insets.top + 8 }]} pointerEvents="box-none">
        <BiscuitPill value={yard.biscuits} />
        <BiscuitPill value={yard.treats} icon={icons.treat} />
        <StyleToggle value={switching ?? yard.style} onChange={switchStyle} />
      </View>
      <View style={[styles.hudRight, { top: insets.top + 8 }]} pointerEvents="box-none">
        {SIDE_BUTTONS.map((b) => (
          <Pressable
            key={b.id}
            accessibilityRole="button"
            accessibilityLabel={b.label}
            onPress={() => (b.id === 'closet' ? openCloset(inYard[0]?.dog.id ?? DOGS[0].id) : router.push(`/${b.id}`))}
            style={({ pressed }) => [styles.sideBtn, shadow, pressed && { transform: [{ scale: 0.94 }] }]}
          >
            <Image source={icons[b.icon]} style={styles.sideIcon} contentFit="contain" />
            <T style={styles.sideLabel}>{b.id === 'checkin' ? `${yard.streak} ${yard.streak === 1 ? 'day' : 'days'}` : b.label}</T>
            {b.id === 'checkin' && !yard.today && <View style={styles.dot} />}
          </Pressable>
        ))}
      </View>
      {chipHidden ? (
        <Animated.View key="mini" entering={FadeIn.duration(250)} exiting={FadeOut.duration(200)} style={[styles.visitsMini, shadow, { bottom: insets.bottom + 88 }]}>
          <Pressable
            onPress={toggleChip}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Show today's visits and budget"
            // a tight or blown budget still tints the bubble
            style={[styles.miniBtn, left !== null && mood !== 'happy' && { borderColor: MOOD_COLOR[mood], borderWidth: 2.5 }]}
          >
            <Image source={icons.pets} style={{ width: 24, height: 24 }} />
          </Pressable>
        </Animated.View>
      ) : (
        <Animated.View key="chip" entering={FadeIn.duration(250)} exiting={FadeOut.duration(200)} style={[styles.visits, shadow, { bottom: insets.bottom + 88 }]}>
          <Pressable onPress={toggleChip} accessibilityRole="button" accessibilityHint="Tap to tuck it away" style={styles.visitsRow}>
            <Image source={icons.pets} style={{ width: 22, height: 22 }} />
            <T variant="small" style={{ color: colors.ink }}>
              {inYard.length ? `${inYard.length}/${MAX_DAILY_VISITS} pups visited today` : 'Log an expense to invite a pup'}
            </T>
            {left !== null && (
              <T variant="small" style={{ color: MOOD_COLOR[mood] }}>
                · {left < 0 ? `${formatCents(-left)} over budget` : `${formatCents(left)} left`}
              </T>
            )}
          </Pressable>
        </Animated.View>
      )}
      {session.status === 'error' && (
        <View style={[styles.offline, { top: insets.top + 56 }]}>
          <T variant="small" style={{ color: colors.ink }}>
            Offline · {session.message}
          </T>
        </View>
      )}

      {selectedPup && (
        <PupCard
          dog={selectedPup}
          style={yard.style}
          hearts={yard.friends[selectedPup.id]?.hearts ?? 0}
          fedToday={yard.friends[selectedPup.id]?.last_fed === day}
          treats={yard.treats}
          bottom={insets.bottom + 128}
          onFeed={() => feed(selectedPup)}
          onClose={() => setSelected(null)}
        />
      )}

      {shown && (
        <Animated.View
          entering={FadeIn}
          exiting={FadeOut}
          style={[styles.toast, { bottom: insets.bottom + (selectedPup ? 272 : 132) }]}
          pointerEvents="none"
        >
          <T variant="bodyBold">{shown}</T>
        </Animated.View>
      )}

      {arriving && <VisitModal dog={arriving.dog} category={arriving.name} style={yard.style} onWelcome={welcome} />}
      {!arriving && yard.reward && <DayRewardModal reward={yard.reward} onClose={yard.dismissReward} />}
      {!arriving && !yard.reward && yard.newUnlocks[0] && (
        <UnlockModal dog={dogById(yard.newUnlocks[0])} style={yard.style} onClose={yard.dismissUnlock} />
      )}
      {receiptOpen && <DayReceipt server={dogsToday[0]?.name ?? 'Mochi'} onClose={() => setReceiptOpen(false)} />}
      {switching && <SwitchLoader to={switching} />}
    </View>
  )
}

/** The tapped pup: friendship hearts and a treat to give. */
function PupCard({
  dog,
  style,
  hearts,
  fedToday,
  treats,
  bottom,
  onFeed,
  onClose,
}: {
  dog: Dog
  style: PupStyle
  hearts: number
  fedToday: boolean
  treats: number
  bottom: number
  onFeed: () => void
  onClose: () => void
}) {
  const { level, from, to, max } = friendLevel(hearts)
  return (
    <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)} style={[styles.pupCard, shadow, { bottom }]}>
      <View style={styles.pupCardTop}>
        <View style={styles.pupCardFace}>
          <Pup dog={dog} pose="sit" width={52} style={style} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <T variant="title">
            {dog.name} <T variant="small">· Friendship Lv {level}</T>
          </T>
          <View style={styles.heartRow}>
            <Bar value={max ? 1 : hearts - from} max={max ? 1 : to - from} color={colors.pinkDeep} />
            <T variant="small">{max ? `♥ ${hearts}` : `♥ ${hearts}/${to}`}</T>
          </View>
        </View>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
          <T style={styles.close}>×</T>
        </Pressable>
      </View>
      <Pressable
        disabled={fedToday}
        onPress={onFeed}
        accessibilityRole="button"
        style={({ pressed }) => [styles.feedBtn, fedToday && styles.feedBtnOff, pressed && { transform: [{ scale: 0.97 }] }]}
      >
        <Image source={icons.treat} style={{ width: 26, height: 26 }} contentFit="contain" />
        <T variant="bodyBold">
          {fedToday ? 'Fed today — back tomorrow for another ♥' : treats ? `Give a treat (${treats} left)` : 'Buy a treat for 🦴 15 and give it'}
        </T>
      </Pressable>
    </Animated.View>
  )
}

function StyleToggle({ value, onChange }: { value: PupStyle; onChange: (s: PupStyle) => void }) {
  const options = [
    { id: 'sticker', label: 'Sticker pups', face: stickers.samoyed },
    { id: 'animated', label: 'Animated pups', face: pups.samoyed.sit },
  ] as const
  return (
    <View style={[styles.toggle, shadow]} accessibilityRole="radiogroup" accessibilityLabel="Pup style">
      {options.map((o) => {
        const on = value === o.id
        return (
          <Pressable
            key={o.id}
            onPress={() => onChange(o.id)}
            accessibilityRole="radio"
            accessibilityLabel={o.label}
            accessibilityState={{ checked: on }}
            hitSlop={4}
            style={[styles.toggleOpt, on && { backgroundColor: colors.butter }]}
          >
            <Image source={o.face} style={styles.toggleFace} contentFit="contain" />
          </Pressable>
        )
      })}
    </View>
  )
}

function VisitModal({ dog, category, style, onWelcome }: { dog: Dog; category: string; style: PupStyle; onWelcome: () => void }) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onWelcome}>
      <Pressable style={styles.scrim} onPress={onWelcome}>
        <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.card}>
          <View style={styles.ribbon}>
            <T variant="title" style={{ color: '#fff' }}>
              A pup is visiting!
            </T>
          </View>
          <View style={styles.visitArt}>
            <Pup dog={dog} pose="happy" width={style === 'sticker' ? 150 : 170} style={style} />
            <View style={styles.newTag}>
              <T style={styles.newText}>NEW</T>
            </View>
          </View>
          <T style={styles.visitText}>
            Woof! <T variant="bodyBold">{dog.name}</T> the {dog.breed} smelled your <T variant="bodyBold">{category}</T> entry and
            trotted over.
          </T>
          <T variant="hand" style={styles.quote}>
            “{dog.lines[0]}”
          </T>
          <Pressable onPress={onWelcome} accessibilityRole="button" style={({ pressed }) => [styles.butterBtn, pressed && { transform: [{ scale: 0.97 }] }]}>
            <T variant="title">Welcome in! 🦴 +5</T>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  )
}

/** A milestone pup was just earned. */
function UnlockModal({ dog, style, onClose }: { dog: Dog; style: PupStyle; onClose: () => void }) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.card}>
          <View style={[styles.ribbon, { backgroundColor: colors.mintDeep }]}>
            <T variant="title" style={{ color: '#fff' }}>
              New pup unlocked!
            </T>
          </View>
          <View style={styles.visitArt}>
            <Pup dog={dog} pose="happy" width={150} style={style} />
            <View style={styles.newTag}>
              <T style={styles.newText}>{dog.rarity.toUpperCase()}</T>
            </View>
          </View>
          <T style={styles.visitText}>
            You earned it: <T variant="bodyBold">{dog.unlock}</T>. <T variant="bodyBold">{dog.name}</T> the {dog.breed} starts
            visiting tomorrow — log something new to meet them.
          </T>
          <T variant="hand" style={styles.quote}>
            “{dog.lines[0]}”
          </T>
          <Pressable onPress={onClose} accessibilityRole="button" style={({ pressed }) => [styles.butterBtn, pressed && { transform: [{ scale: 0.97 }] }]}>
            <T variant="title">{"Can't wait!"}</T>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  )
}

function SwitchLoader({ to }: { to: PupStyle }) {
  return (
    <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(250)} style={styles.loader}>
      <Animated.View entering={ZoomIn.springify()}>
        <Image source={stickers.samoyed} style={{ width: 120, height: 150 }} contentFit="contain" />
      </Animated.View>
      <T variant="title">{to === 'animated' ? 'Waking up the pups…' : 'Printing stickers…'}</T>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  skyTaps: { position: 'absolute', top: 0, left: 0 },
  hudLeft: { position: 'absolute', left: 14, gap: 8, alignItems: 'flex-start' },
  hudRight: { position: 'absolute', right: 12, gap: 10 },
  sideBtn: {
    width: 58,
    alignItems: 'center',
    paddingTop: 4,
    paddingBottom: 3,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
  },
  sideIcon: { width: 34, height: 34 },
  dot: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.pinkDeep,
    borderWidth: border.thin,
    borderColor: colors.paper,
  },
  sideLabel: { fontFamily: fonts.display, fontSize: 11 },
  toggle: {
    flexDirection: 'row',
    padding: 3,
    gap: 2,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.pill,
  },
  toggleOpt: { padding: 3, borderRadius: radius.pill },
  toggleFace: { width: 26, height: 26 },
  pullHint: {
    position: 'absolute',
    alignSelf: 'center',
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
  },
  arrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -23,
    backgroundColor: 'rgba(255, 253, 247, 0.92)',
    borderWidth: border.thin,
    borderColor: colors.ink,
  },
  arrowLeft: { left: -2, borderTopRightRadius: 16, borderBottomRightRadius: 16 },
  arrowRight: { right: -2, borderTopLeftRadius: 16, borderBottomLeftRadius: 16 },
  arrowBtn: { width: 34, height: 46, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontFamily: fonts.display, fontSize: 28, lineHeight: 32, color: colors.ink },
  minimap: {
    position: 'absolute',
    alignSelf: 'center',
    width: MINIMAP_W,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(62, 74, 94, 0.2)',
  },
  minimapThumb: {
    position: 'absolute',
    top: 0,
    height: '100%',
    borderRadius: 4,
    backgroundColor: colors.paper,
    borderWidth: 1.5,
    borderColor: colors.ink,
  },
  visits: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.pill,
  },
  visitsRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, paddingHorizontal: 12 },
  visitsMini: { position: 'absolute', left: 14, borderRadius: radius.pill },
  miniBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.pill,
  },
  offline: {
    position: 'absolute',
    left: 14,
    right: 14,
    padding: 8,
    borderRadius: radius.md,
    backgroundColor: colors.pink,
    borderWidth: border.thin,
    borderColor: colors.ink,
  },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.pill,
    ...shadow,
  },
  pupCard: {
    position: 'absolute',
    left: 14,
    right: 14,
    gap: 10,
    padding: 12,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.lg,
  },
  pupCardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pupCardFace: {
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'flex-end',
    borderRadius: 30,
    backgroundColor: colors.cream,
    overflow: 'hidden',
  },
  heartRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  close: { fontSize: 26, lineHeight: 28, color: colors.inkSoft },
  feedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    backgroundColor: colors.butter,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
  },
  feedBtnOff: { backgroundColor: colors.mint, borderColor: colors.mintDeep },
  scrim: { flex: 1, backgroundColor: 'rgba(62, 74, 94, 0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    gap: 10,
    paddingTop: 30,
    paddingBottom: 18,
    paddingHorizontal: 18,
    backgroundColor: colors.paper,
    borderWidth: border.thick,
    borderColor: colors.ink,
    borderRadius: radius.xl,
  },
  ribbon: {
    position: 'absolute',
    top: -20,
    paddingVertical: 6,
    paddingHorizontal: 18,
    backgroundColor: colors.pinkDeep,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
  },
  visitArt: { alignItems: 'center', justifyContent: 'flex-end', minHeight: 170, width: '100%', backgroundColor: colors.cream, borderRadius: radius.lg },
  newTag: {
    position: 'absolute',
    top: 10,
    right: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: colors.butter,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.sm,
    transform: [{ rotate: '8deg' }],
  },
  newText: { fontFamily: fonts.displayBold, fontSize: 12 },
  visitText: { textAlign: 'center' },
  quote: { textAlign: 'center' },
  butterBtn: {
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingVertical: 12,
    backgroundColor: colors.butter,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
    ...shadow,
  },
  loader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 50,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    backgroundColor: colors.cream,
  },
})
