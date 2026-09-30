import { Image } from 'expo-image'
import { useEffect, useRef, useState } from 'react'
import { Modal, Pressable, StyleSheet, View } from 'react-native'
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Line, Path } from 'react-native-svg'

import { StreakWeek } from '@/components/streak-week'
import { BiscuitPill, T } from '@/components/ui'
import { icons } from '@/lib/art'
import type { DayReward } from '@/lib/yard'
import { border, colors, fonts, radius, shadow } from '@/theme'

// The "Day N check-in" celebration, in steps like a game reward screen:
// the flame pops in over slowly turning sun rays and treats burst out,
// the streak number ticks up, a paw stamp lands on today's box, the rewards
// pop in, and "Woof!" flies them up to the wallet in the yard's corner.

const BURST = [icons.treat, icons.biscuit, icons.streak]
const PIECES = 12
const STAMP_AT = 900 // ms, after the number ticks up
const FLY_MS = 600

export function DayRewardModal({ reward, onClose }: { reward: DayReward; onClose: () => void }) {
  const calm = useReducedMotion()
  const insets = useSafeAreaInsets()
  const [count, setCount] = useState(calm ? reward.streak : reward.streak - 1)
  const [collecting, setCollecting] = useState(false)

  useEffect(() => {
    if (calm) return
    const id = setTimeout(() => setCount(reward.streak), 550)
    return () => clearTimeout(id)
  }, [calm, reward.streak])

  const collect = () => {
    if (collecting) return
    if (calm) return onClose()
    setCollecting(true)
    setTimeout(onClose, FLY_MS + 50)
  }

  // Where the wallet pills sit in the yard's top-left corner.
  const wallet = { biscuits: { x: 60, y: insets.top + 30 }, treats: { x: 50, y: insets.top + 76 } }

  return (
    <Modal transparent animationType="fade" onRequestClose={collect}>
      <Pressable style={styles.scrim} onPress={collect}>
        <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.card}>
          <View style={styles.ribbon}>
            <T variant="title">Day {reward.slot} check-in</T>
          </View>

          <View style={styles.hero}>
            {!calm && <Rays />}
            {!calm && Array.from({ length: PIECES }, (_, i) => <Piece key={i} i={i} />)}
            <Flame calm={calm} />
          </View>

          <Animated.View key={count} entering={count === reward.streak && !calm ? ZoomIn.springify().damping(8) : undefined}>
            <T style={styles.streakBig}>{count}</T>
          </Animated.View>
          <T variant="title">{reward.streak === 1 ? 'day streak — nice start!' : 'days in a row!'}</T>

          <StreakWeek streak={reward.streak} todayCounted stamp={<Stamp calm={calm} />} />

          <View style={styles.rewardRow}>
            <FlyPill value={reward.treats} icon={icons.treat} delay={1100} to={wallet.treats} go={collecting} calm={calm} />
            {reward.biscuits > 0 && (
              <FlyPill value={reward.biscuits} icon={icons.biscuit} delay={1250} to={wallet.biscuits} go={collecting} calm={calm} />
            )}
          </View>
          {reward.sitter && <T variant="small">Milestone! +1 dog sitter to protect your streak.</T>}
          <Pressable onPress={collect} accessibilityRole="button" style={({ pressed }) => [styles.butterBtn, pressed && { transform: [{ scale: 0.97 }] }]}>
            <T variant="title">Woof!</T>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  )
}

/** Doodle sun rays turning slowly behind the flame, like the yard's sun. */
function Rays() {
  const turn = useSharedValue(0)
  const grow = useSharedValue(0)
  useEffect(() => {
    grow.value = withDelay(100, withSpring(1, { damping: 12 }))
    turn.value = withRepeat(withTiming(360, { duration: 14000, easing: Easing.linear }), -1)
  }, [turn, grow])
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }, { scale: grow.value }] }))
  // Short rounded pencil strokes, like the yard's sun.
  const rays = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2
    const [r1, r2] = i % 2 ? [44, 56] : [44, 62]
    return { x1: 65 + Math.cos(a) * r1, y1: 65 + Math.sin(a) * r1, x2: 65 + Math.cos(a) * r2, y2: 65 + Math.sin(a) * r2 }
  })
  return (
    <Animated.View style={[styles.rays, style]} pointerEvents="none">
      <Svg width={130} height={130} viewBox="0 0 130 130">
        <Circle cx={65} cy={65} r={38} fill={colors.butter} opacity={0.55} />
        {rays.map((r, i) => (
          <Line key={i} {...r} stroke={i % 2 ? colors.butter : colors.butterDeep} strokeWidth={7} strokeLinecap="round" />
        ))}
      </Svg>
    </Animated.View>
  )
}

/** The streak flame pops in, then gives a happy wiggle. */
function Flame({ calm }: { calm: boolean }) {
  const pop = useSharedValue(calm ? 1 : 0)
  const tilt = useSharedValue(0)
  useEffect(() => {
    if (calm) return
    pop.value = withDelay(150, withSpring(1, { damping: 7, stiffness: 180 }))
    tilt.value = withDelay(550, withSequence(withTiming(-12, { duration: 90 }), withTiming(10, { duration: 110 }), withTiming(-5, { duration: 90 }), withTiming(0, { duration: 90 })))
  }, [calm, pop, tilt])
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }, { rotate: `${tilt.value}deg` }] }))
  return (
    <Animated.View style={style}>
      <Image source={icons.streak} style={{ width: 76, height: 76 }} contentFit="contain" />
    </Animated.View>
  )
}

/** One treat, biscuit or paw shooting out of the flame and tumbling down. */
function Piece({ i }: { i: number }) {
  const t = useSharedValue(0)
  useEffect(() => {
    t.value = withDelay(220 + (i % 3) * 40, withTiming(1, { duration: 1150, easing: Easing.out(Easing.quad) }))
  }, [t, i])
  const angle = (i / PIECES) * Math.PI * 2 + (i % 2 ? 0.25 : -0.15)
  const dist = 78 + (i % 3) * 22
  const spin = i % 2 ? 220 : -220
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [0, 0.08, 0.7, 1], [0, 1, 1, 0]),
    transform: [
      { translateX: Math.cos(angle) * dist * t.value },
      { translateY: Math.sin(angle) * dist * t.value + 70 * t.value * t.value }, // a little gravity
      { rotate: `${spin * t.value}deg` },
      { scale: interpolate(t.value, [0, 0.15, 1], [0.3, 1, 0.8]) },
    ],
  }))
  return (
    <Animated.View style={[styles.piece, style]} pointerEvents="none">
      <Image source={BURST[i % BURST.length]} style={{ width: 22, height: 22 }} contentFit="contain" />
    </Animated.View>
  )
}

/** A paw stamp thumped onto today's box in the week grid. */
function Stamp({ calm }: { calm: boolean }) {
  const s = useSharedValue(calm ? 1 : 0)
  useEffect(() => {
    if (!calm) s.value = withDelay(STAMP_AT, withTiming(1, { duration: 220, easing: Easing.in(Easing.quad) }))
  }, [calm, s])
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(s.value, [0, 0.3, 1], [0, 0.6, 0.85]),
    transform: [{ scale: interpolate(s.value, [0, 1], [2.6, 1]) }, { rotate: '-14deg' }],
  }))
  return (
    <Animated.View
      pointerEvents="none"
      style={style}
    >
      <Svg width={32} height={32} viewBox="0 0 24 24">
        <Path
          d="M12 13.2c-2.6 0-5 2.3-5 4.3 0 1.4 1.1 2 2.4 2 1 0 1.7-.5 2.6-.5s1.6.5 2.6.5c1.3 0 2.4-.6 2.4-2 0-2-2.4-4.3-5-4.3ZM7.2 11.8c1 0 1.7-1.1 1.5-2.4-.2-1.3-1.2-2.2-2.2-2.1-1 .1-1.6 1.2-1.4 2.4.2 1.2 1.1 2.1 2.1 2.1Zm9.6 0c1 0 1.9-.9 2.1-2.1.2-1.2-.4-2.3-1.4-2.4-1-.1-2 .8-2.2 2.1-.2 1.3.5 2.4 1.5 2.4ZM10 8.9c1.1 0 1.9-1.2 1.8-2.6C11.7 4.9 10.8 4 9.8 4 8.7 4 8 5.2 8.1 6.5c.1 1.3.9 2.4 1.9 2.4Zm4 0c1 0 1.8-1.1 1.9-2.4.1-1.3-.6-2.5-1.7-2.5-1 0-1.9.9-2 2.3-.1 1.4.7 2.6 1.8 2.6Z"
          fill={colors.pinkDeep}
          stroke={colors.ink}
          strokeWidth={0.6}
        />
      </Svg>
    </Animated.View>
  )
}

/** A reward pill that pops in, then flies up into the wallet on "Woof!". */
function FlyPill({ value, icon, delay, to, go, calm }: { value: number; icon: number; delay: number; to: { x: number; y: number }; go: boolean; calm: boolean }) {
  const ref = useRef<View>(null)
  const dx = useSharedValue(0)
  const dy = useSharedValue(0)
  const fly = useSharedValue(0)
  useEffect(() => {
    if (!go) return
    ref.current?.measureInWindow((x, y, w, h) => {
      dx.value = to.x - (x + w / 2)
      dy.value = to.y - (y + h / 2)
      fly.value = withTiming(1, { duration: FLY_MS, easing: Easing.in(Easing.cubic) })
    })
  }, [go, to.x, to.y, dx, dy, fly])
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(fly.value, [0, 0.8, 1], [1, 1, 0]),
    transform: [
      { translateX: dx.value * fly.value },
      { translateY: dy.value * fly.value - 40 * Math.sin(fly.value * Math.PI) }, // arc up a little
      { scale: interpolate(fly.value, [0, 1], [1, 0.5]) },
    ],
  }))
  return (
    <Animated.View ref={ref} entering={calm ? undefined : ZoomIn.delay(delay).springify().damping(9)} style={style}>
      <BiscuitPill value={value} icon={icon} />
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(62, 74, 94, 0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    gap: 8,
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
    backgroundColor: colors.butterDeep,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.md,
    zIndex: 2,
  },
  hero: { width: 130, height: 124, marginTop: 4, alignItems: 'center', justifyContent: 'center' },
  rays: { position: 'absolute', width: 130, height: 130, top: -3, left: 0 },
  piece: { position: 'absolute' },
  streakBig: { fontFamily: fonts.displayBold, fontSize: 48, lineHeight: 54, color: colors.pinkDeep },
  rewardRow: { flexDirection: 'row', gap: 8 },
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
})
