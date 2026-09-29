import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import { ScrollView } from 'react-native-gesture-handler'
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

import { Pup } from '@/components/pup'
import { BiscuitPill, T } from '@/components/ui'
import { Weather } from '@/components/weather'
import { YardPup, type Viewport } from '@/components/yard-pup'
import { useLiveQuery } from '@/db/use-live-query'
import { getWelcomed, markWelcomed, todaysVisits } from '@/db/visits'
import { backdrops, icons, sky, stickers, type IconName } from '@/lib/art'
import { toDay } from '@/lib/dates'
import { backdropById, dogsForDay, DOGS, MAX_DAILY_VISITS, type Dog } from '@/lib/pups'
import { useSession } from '@/lib/session'
import { useYard, type PupStyle } from '@/lib/yard'
import { border, colors, fonts, radius, shadow } from '@/theme'

// The backdrop art is 2282×1704; it fills the screen height and scrolls sideways.
const ART_ASPECT = 2282 / 1704
const Y_MIN = 0.62 // where pups' feet can be, as fractions of the screen height
const Y_MAX = 0.8

const SIDE_BUTTONS: { id: 'dogex' | 'shop' | 'closet'; icon: IconName; label: string }[] = [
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
  const userId = session.status === 'ready' ? session.session.user.id : null
  const backdrop = backdropById(yard.backdrop)
  const worldW = Math.round(height * ART_ASPECT)
  const startX = Math.max(0, worldW * 0.395 - width / 2) // opens centred on the dog house
  const scroll = useRef<ScrollView>(null)
  const placed = useRef(false)
  const view = useRef<Viewport>({ x: startX, w: width })
  useEffect(() => {
    view.current.w = width
  }, [width])

  // Today's visitors: the first three expense categories, each with its pup.
  const day = toDay(new Date())
  const visits = useLiveQuery(`visits:${day}`, ['entries', 'categories'], (d) => todaysVisits(d)).data
  const visitors = useMemo(() => {
    const dogs = userId ? dogsForDay(userId, day) : DOGS
    return (visits ?? []).map((v, i) => ({ ...v, dog: dogs[i] }))
  }, [visits, userId, day])

  const [welcomed, setWelcomed] = useState<string[] | null>(null)
  useEffect(() => {
    getWelcomed(db, day).then(setWelcomed)
  }, [db, day])
  const [justWelcomed, setJustWelcomed] = useState<string[]>([]) // these pups get an entrance
  const arriving = welcomed && visitors.find((v) => !welcomed.includes(v.category_id))
  const inYard = visitors.filter((v) => welcomed?.includes(v.category_id))

  const [toast, setToast] = useState<string | null>(null)
  const flash = useCallback((msg: string) => setToast(msg), [])
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(id)
  }, [toast])

  const welcome = async () => {
    if (!arriving) return
    await markWelcomed(db, day, arriving.category_id)
    setJustWelcomed((j) => [...j, arriving.category_id])
    setWelcomed(await getWelcomed(db, day))
    flash(`${arriving.dog.name} joined the yard! 🦴 +5`)
    yard.claimVisits()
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

  const openCloset = useCallback((dogId: string) => router.push({ pathname: '/closet', params: { dog: dogId } }), [])
  const [s0, s1, s2, s3] = backdrop.sky

  return (
    <View style={[styles.fill, { backgroundColor: s0 }]}>
      {/* sky, sun and clouds stay put while the ground scrolls */}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={s0} />
            <Stop offset="0.15" stopColor={s1} />
            <Stop offset="0.28" stopColor={s2} />
            <Stop offset="0.38" stopColor={s3} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#sky)" />
      </Svg>
      <Image source={sky.soft2} style={[styles.cloud, { top: insets.top + 30, left: -30, width: 170, height: 76 }]} />
      <Image source={sky.sun} style={[styles.sun, { top: insets.top + 36, left: width * 0.52 }]} contentFit="contain" />
      <Image source={sky.cloud1} style={[styles.cloud, { top: insets.top + 70, left: width * 0.68, width: 150, height: 63 }]} />

      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentOffset={{ x: startX, y: 0 }}
        scrollEventThrottle={100}
        onScroll={(e) => (view.current.x = e.nativeEvent.contentOffset.x)}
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
              key={`${v.dog.id}-${yard.style}`}
              dog={v.dog}
              style={yard.style}
              outfit={yard.outfits[v.dog.id]}
              slot={i}
              worldW={worldW}
              yMin={height * Y_MIN}
              yMax={height * Y_MAX}
              view={view}
              isNew={justWelcomed.includes(v.category_id)}
              onOpenCloset={openCloset}
            />
          ))}
        </View>
      </ScrollView>

      {backdrop.weather && <Weather kind={backdrop.weather} />}

      {/* HUD */}
      <View style={[styles.hudLeft, { top: insets.top + 8 }]} pointerEvents="box-none">
        <BiscuitPill value={yard.biscuits} />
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
            <Image source={icons[b.icon]} style={styles.sideIcon} />
            <T style={styles.sideLabel}>{b.label}</T>
          </Pressable>
        ))}
      </View>
      <View style={[styles.visits, shadow, { bottom: insets.bottom + 88 }]}>
        <Image source={icons.pets} style={{ width: 22, height: 22 }} />
        <T variant="small" style={{ color: colors.ink }}>
          {inYard.length
            ? `${inYard.length}/${MAX_DAILY_VISITS} pups visited today`
            : 'Log an expense to invite a pup'}
        </T>
      </View>
      {session.status === 'error' && (
        <View style={[styles.offline, { top: insets.top + 56 }]}>
          <T variant="small" style={{ color: colors.ink }}>
            Offline · {session.message}
          </T>
        </View>
      )}

      {toast && (
        <Animated.View entering={FadeIn} exiting={FadeOut} style={[styles.toast, { bottom: insets.bottom + 132 }]} pointerEvents="none">
          <T variant="bodyBold">{toast}</T>
        </Animated.View>
      )}

      {arriving && <VisitModal dog={arriving.dog} category={arriving.name} style={yard.style} onWelcome={welcome} />}
      {switching && <SwitchLoader to={switching} />}
    </View>
  )
}

function StyleToggle({ value, onChange }: { value: PupStyle; onChange: (s: PupStyle) => void }) {
  const options: { id: PupStyle; label: string }[] = [
    { id: 'sticker', label: 'Sticker' },
    { id: 'animated', label: 'Animated' },
  ]
  return (
    <View style={[styles.toggle, shadow]} accessibilityRole="radiogroup" accessibilityLabel="Pup style">
      {options.map((o) => {
        const on = value === o.id
        return (
          <Pressable
            key={o.id}
            onPress={() => onChange(o.id)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[styles.toggleOpt, on && { backgroundColor: colors.butter }]}
          >
            <T style={styles.toggleText}>{o.label}</T>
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
  sun: { position: 'absolute', width: 96, height: 90 },
  cloud: { position: 'absolute', opacity: 0.95 },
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
  toggleOpt: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: radius.pill },
  toggleText: { fontFamily: fonts.display, fontSize: 12 },
  visits: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 12,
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
