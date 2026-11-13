import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
  type SharedValue,
} from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'

import { baseFacing, Pup, pupHeight, pupWidth, type Pose } from '@/components/pup'
import type { Mood } from '@/lib/budget-talk'
import type { Dog, Outfit } from '@/lib/pups'
import { useYard, type PupStyle } from '@/lib/yard'
import { colors, fonts } from '@/theme'

// One pup living in the yard: it wanders, looks around, scratches and naps on
// its own; tap it for a trick, double-tap for its closet, drag it around.
// Ported from the mockup's Yard.jsx.

type Act = { name: 'walk' | 'look' | 'scratch' | 'sit' | 'sleep'; t0: number; ms: number }
type Reaction = 'hop' | 'spin' | 'wag' | 'flip' | 'bark' | 'perk' | 'plop'
type ParticleKind = 'heart' | 'sparkle' | 'note' | 'question' | 'woof' | 'bang' | 'zzz' | 'sigh'
type Particle = { id: string; kind: ParticleKind; dx: number; delay: number }

const TRICKS: Reaction[] = ['hop', 'spin', 'wag', 'flip', 'bark']
const PARTICLE: Partial<Record<Reaction, ParticleKind>> = { hop: 'heart', spin: 'sparkle', wag: 'note', flip: 'question', bark: 'woof', perk: 'bang' }
// Idle behaviours, weighted by the budget mood: happy pups wander, worried
// ones look around, glum ones mostly sit and mope.
const BEHAVIOURS: Record<Mood, { name: Act['name']; weight: number; ms: number }[]> = {
  happy: [
    { name: 'walk', weight: 0.44, ms: 0 },
    { name: 'look', weight: 0.2, ms: 2600 },
    { name: 'scratch', weight: 0.14, ms: 1900 },
    { name: 'sit', weight: 0.12, ms: 4500 },
    { name: 'sleep', weight: 0.1, ms: 7000 },
  ],
  worried: [
    { name: 'walk', weight: 0.25, ms: 0 },
    { name: 'look', weight: 0.4, ms: 2600 },
    { name: 'sit', weight: 0.25, ms: 4500 },
    { name: 'scratch', weight: 0.1, ms: 1900 },
  ],
  glum: [
    { name: 'sit', weight: 0.45, ms: 6000 },
    { name: 'sleep', weight: 0.25, ms: 7000 },
    { name: 'look', weight: 0.15, ms: 2600 },
    { name: 'walk', weight: 0.15, ms: 0 },
  ],
}
const FRAME_MS = 125 // animated walk cycle: 4 frames ≈ 2 steps a second
const EDGE = 40
const EDGE_PAN = 56 // carrying a pup with the finger this close to the screen edge pans the yard
const NEARBY = 260 // pups this close notice when another is tapped

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const pick = <T extends { weight: number }>(list: T[]) => {
  let r = Math.random() * list.reduce((s, b) => s + b.weight, 0)
  return list.find((b) => (r -= b.weight) < 0) ?? list[0]
}
const t = (to: number, ms: number) => withTiming(to, { duration: ms, easing: Easing.inOut(Easing.quad) })

type Props = {
  dog: Dog
  style: PupStyle
  outfit?: Outfit
  /** arrival order today (0–2): picks where the pup first appears */
  slot: number
  worldW: number
  yMin: number
  yMax: number
  /** the yard's scroll position and the screen width, to keep wandering pups on screen */
  scrollX: SharedValue<number>
  viewW: number
  isNew: boolean
  onOpenCloset: (dogId: string) => void
  /** with where the pup stands, so nearby pups can notice */
  onTap: (dogId: string, x: number) => void
  /** another pup was just tapped here: turn and perk up if close by */
  poke?: { dog: string; x: number; at: number } | null
  /** pan the yard by dx while a pup is carried to the edge; returns how far it really moved */
  onEdgePan: (dx: number) => number
  /** called while the pup is carried, to show the pan arrows */
  onCarry: () => void
  /** false while another tab is open, so hidden pups don't catch its taps */
  active: boolean
  /** this month's budget mood, and what the pup can say about the money */
  mood: Mood
  moneyLines: string[]
  /** changes each time the pup is fed, to play the happy reaction */
  fedAt?: number
  /** changes each time you log a new category, so every pup cheers */
  cheerAt?: number
}

// Gesture-handler v2 builds gestures during render, so the React Compiler
// can't tell these callbacks only run on touches. This component opts out of
// the compiler and its render-purity lint rules.
/* eslint-disable react-hooks/purity, react-hooks/refs, react-hooks/immutability, react-hooks/set-state-in-effect */
export function YardPup({ dog, style, outfit, slot, worldW, yMin, yMax, scrollX, viewW, isNew, onOpenCloset, onTap, poke, onEdgePan, onCarry, active, fedAt, cheerAt, mood, moneyLines }: Props) {
  'use no memo'
  const name = useYard().nameOf(dog.id)
  const width = pupWidth(dog, style)
  const height = pupHeight(dog.id, style, width)
  const x = useSharedValue(0) // feet: centre-bottom of the drawing
  const y = useSharedValue(0)
  const tilt = useSharedValue(0)
  const motion = { ty: useSharedValue(0), rot: useSharedValue(0), sx: useSharedValue(1), sy: useSharedValue(1) }
  const trick = { ty: useSharedValue(0), rot: useSharedValue(0), sx: useSharedValue(1), sy: useSharedValue(1) }

  const [act, setAct] = useState<Act | null>(null)
  const [reaction, setReaction] = useState<{ name: Reaction; at: number } | null>(null)
  const [facing, setFacing] = useState(1)
  const [lifted, setLifted] = useState(false)
  const [bubble, setBubble] = useState<string | null>(null)
  const [particles, setParticles] = useState<Particle[]>([])
  const [tick, setTick] = useState(0)

  const actTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const restUntil = useRef(0)
  const dragFrom = useRef({ x: 0, y: 0 })
  const edge = useRef({ dir: 0, frame: 0 })
  const rest = (ms: number) => (restUntil.current = Date.now() + ms)

  const burst = (kind: ParticleKind, count: number) => {
    const now = Date.now()
    const items = Array.from({ length: count }, (_, i) => ({
      id: `${now}-${i}-${Math.random()}`,
      kind,
      dx: (i - (count - 1) / 2) * 26 + (Math.random() * 12 - 6),
      delay: i * 90,
    }))
    setParticles((p) => [...p, ...items])
    setTimeout(() => setParticles((p) => p.filter((q) => !items.includes(q))), kind === 'zzz' ? 2600 : 1500)
  }

  const stopAct = () => {
    clearTimeout(actTimer.current)
    cancelAnimation(x)
    cancelAnimation(y)
    setAct(null)
  }

  const react = (name: Reaction) => {
    setReaction({ name, at: Date.now() })
    playTrick(trick, name)
    const kind = PARTICLE[name]
    if (kind) burst(kind, ['bark', 'perk', 'flip'].includes(name) ? 1 : 3)
  }

  // Appear in the part of the yard on screen, spread out by arrival order.
  useLayoutEffect(() => {
    x.value = scrollX.value + viewW * [0.3, 0.62, 0.46][slot % 3]
    y.value = yMin + (yMax - yMin) * [0.55, 0.8, 0.3][slot % 3]
    restUntil.current = Date.now() + 1500 + Math.random() * 2000
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- idle life -----------------------------------------------------------
  const begin = (name: Act['name'], ms: number) => {
    setAct({ name, t0: Date.now(), ms })
    actTimer.current = setTimeout(() => {
      setAct(null)
      rest(2000 + Math.random() * 3000)
    }, ms)
    if (name === 'sleep') burst('zzz', 3)
  }

  const walk = () => {
    // Stay inside the part of the yard on screen, so pups don't wander off.
    const left = scrollX.value
    const inView = x.value > left && x.value < left + viewW
    const lo = inView ? left + 60 : EDGE
    const hi = inView ? left + viewW - 60 : worldW - EDGE
    const nx = clamp(x.value + (Math.random() * 160 - 80), lo, hi)
    const ny = clamp(y.value + (Math.random() * 0.06 - 0.03) * (yMax - yMin) * 5, yMin, yMax)
    const ms = Math.max(900, Math.hypot(nx - x.value, ny - y.value) * 24)
    setFacing(Math.sign(nx - x.value) || 1)
    x.value = withTiming(nx, { duration: ms, easing: Easing.linear })
    y.value = withTiming(ny, { duration: ms, easing: Easing.linear })
    begin('walk', ms)
  }

  const live = useRef(() => {})
  live.current = () => {
    if (act || lifted || Date.now() < restUntil.current || Math.random() < 0.35) return
    const b = pick(BEHAVIOURS[mood])
    if (mood !== 'happy' && Math.random() < 0.3) burst(mood === 'glum' ? 'sigh' : 'bang', 1)
    if (b.name === 'walk') walk()
    else begin(b.name, b.ms)
  }
  useEffect(() => {
    const id = setInterval(() => live.current(), 2400)
    return () => {
      clearInterval(id)
      clearTimeout(actTimer.current)
    }
  }, [])

  // Keep the Zzz's coming while asleep.
  useEffect(() => {
    if (act?.name !== 'sleep') return
    const id = setInterval(() => burst('zzz', 1), 2000)
    return () => clearInterval(id)
  }, [act?.name])

  // Frame clock for the animated drawings' walk, scratch and look-around.
  const cycling = style === 'animated' && !!act && act.name !== 'sit' && act.name !== 'sleep'
  useEffect(() => {
    if (!cycling) return
    const id = setInterval(() => setTick((n) => n + 1), FRAME_MS)
    return () => clearInterval(id)
  }, [cycling])

  // Body motion for the current behaviour (sticker pups act everything out this way).
  useEffect(() => {
    const { ty, rot, sx, sy } = motion
    ;[ty, rot, sx, sy].forEach((v) => cancelAnimation(v))
    const sticker = style === 'sticker'
    let [toTy, toRot, toSx, toSy] = [t(0, 200), t(0, 200), t(1, 300), t(1, 300)]
    if (lifted) toRot = withRepeat(withSequence(t(4, 450), t(-4, 450)), -1, true)
    else if (act?.name === 'walk') {
      toTy = withRepeat(withSequence(t(sticker ? -7 : -3, 210), t(0, 210)), -1)
      if (sticker) toRot = withRepeat(withSequence(t(2, 210), t(-2, 210)), -1)
    } else if (act?.name === 'scratch' && sticker) toRot = withRepeat(withSequence(t(3, 80), t(-3, 80)), -1)
    else if (act?.name === 'sleep') {
      if (sticker) [toSx, toSy] = [t(1.04, 600), t(0.9, 600)]
      else toSy = withRepeat(withSequence(t(1.035, 1300), t(1, 1300)), -1)
    } else if (act?.name === 'sit' && sticker) [toSx, toSy] = [t(1.03, 400), t(0.96, 400)]
    else if (act?.name === 'look' && sticker) {
      toSx = withSequence(t(-1, 300), withDelay(700, t(1, 300)))
      toRot = withSequence(withDelay(1300, t(-7, 300)), withDelay(600, t(0, 300)))
    } else if (!act) {
      // gentle breathing bob while standing
      toTy = withRepeat(withSequence(withDelay(1400, t(-5, 250)), t(0, 500), withDelay(1000, t(0, 1))), -1)
    }
    ty.value = toTy
    rot.value = toRot
    sx.value = toSx
    sy.value = toSy
  }, [act, lifted, style]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- gestures ------------------------------------------------------------
  // Fed a treat: hop for joy in a shower of hearts.
  useEffect(() => {
    if (!fedAt) return
    stopAct()
    rest(6000)
    react('hop')
    burst('heart', 5)
  }, [fedAt]) // eslint-disable-line react-hooks/exhaustive-deps

  // You logged something new: hop and cheer.
  useEffect(() => {
    if (!cheerAt) return
    stopAct()
    rest(4000)
    react('hop')
    burst('heart', 3)
  }, [cheerAt]) // eslint-disable-line react-hooks/exhaustive-deps

  // Another pup was tapped nearby: turn toward the commotion and perk up (sleepers keep sleeping).
  useEffect(() => {
    if (!poke || poke.dog === dog.id || act?.name === 'sleep' || lifted) return
    const dx = poke.x - x.value
    if (Math.abs(dx) > NEARBY) return
    const id = setTimeout(() => {
      stopAct()
      rest(4000)
      setFacing(Math.sign(dx) || 1)
      react('perk')
    }, 220 + Math.random() * 200)
    return () => clearTimeout(id)
  }, [poke]) // eslint-disable-line react-hooks/exhaustive-deps

  // Carried to the screen edge: keep panning the yard (and the pup with it) until moved back.
  const stopEdge = () => {
    edge.current.dir = 0
    cancelAnimationFrame(edge.current.frame)
    edge.current.frame = 0
  }
  const followEdge = (fingerX: number) => {
    edge.current.dir = fingerX < EDGE_PAN ? -1 : fingerX > viewW - EDGE_PAN ? 1 : 0
    if (!edge.current.dir || edge.current.frame) return
    const step = () => {
      // back off the edge: stop, so the other edge can start a new pan
      if (!edge.current.dir) return (edge.current.frame = 0)
      const moved = onEdgePan(edge.current.dir * 7)
      dragFrom.current.x += moved
      x.value = clamp(x.value + moved, EDGE, worldW - EDGE)
      edge.current.frame = requestAnimationFrame(step)
    }
    edge.current.frame = requestAnimationFrame(step)
  }
  useEffect(() => stopEdge, [])

  const tap = () => {
    onTap(dog.id, x.value)
    rest(6000)
    setBubble(null)
    if (act?.name === 'sleep') {
      stopAct()
      return react('perk') // a sleepy pup just wakes up
    }
    stopAct()
    react(mood === 'glum' ? 'perk' : TRICKS[Math.floor(Math.random() * TRICKS.length)])
    // Half the time (always when things are tight) talk about the real numbers.
    const money = moneyLines[0] && (mood !== 'happy' || Math.random() < 0.5)
    setBubble(money ? moneyLines[0] : dog.lines[Math.floor(Math.random() * dog.lines.length)])
  }

  const single = Gesture.Tap().enabled(active).runOnJS(true).onEnd((_e, ok) => ok && tap())
  const double = Gesture.Tap()
    .enabled(active)
    .numberOfTaps(2)
    .runOnJS(true)
    .onEnd((_e, ok) => {
      if (!ok) return
      setBubble(null)
      onOpenCloset(dog.id)
    })
  const drag = Gesture.Pan()
    .enabled(active)
    .minDistance(4)
    .runOnJS(true)
    .onStart(() => {
      stopAct()
      setBubble(null)
      setLifted(true)
      dragFrom.current = { x: x.value, y: y.value }
    })
    .onUpdate((e) => {
      x.value = clamp(dragFrom.current.x + e.translationX, EDGE, worldW - EDGE)
      y.value = clamp(dragFrom.current.y + e.translationY, yMin, yMax)
      tilt.value = clamp(e.velocityX / 60, -14, 14)
      if (Math.abs(e.velocityX) > 60) setFacing(Math.sign(e.velocityX))
      followEdge(e.absoluteX)
      onCarry()
    })
    .onFinalize((_e, ok) => {
      stopEdge()
      if (!ok) return
      setLifted(false)
      tilt.value = withTiming(0, { duration: 180 })
      rest(6000)
      react('plop')
    })
  const gesture = Gesture.Race(drag, Gesture.Exclusive(double, single))

  // ---- drawing ---------------------------------------------------------------
  const place = useAnimatedStyle(() => ({
    zIndex: lifted ? 999 : Math.round(y.value),
    transform: [{ translateX: x.value - width / 2 }, { translateY: y.value - height - (lifted ? 14 : 0) }],
  }))
  const lift = useAnimatedStyle(() => ({ transform: [{ rotate: `${tilt.value}deg` }] }))
  const moving = useAnimatedStyle(() => ({
    transform: [
      { translateY: motion.ty.value + trick.ty.value },
      { rotate: `${motion.rot.value + trick.rot.value}deg` },
      { scaleX: motion.sx.value * trick.sx.value },
      { scaleY: motion.sy.value * trick.sy.value },
    ],
  }))

  const pose = poseFor(act, reaction, lifted, tick)
  const face = facing * baseFacing(dog.id, style)

  return (
    <Animated.View style={[styles.pup, { width, height }, place]}>
      {/* animated frames leave a little space under the paws */}
      <View
        style={[styles.shadow, { width: width * 0.64, left: width * 0.18, bottom: style === 'animated' ? height * 0.06 : -4 }, lifted && styles.shadowLifted]}
      />
      <GestureDetector gesture={gesture}>
        <Animated.View entering={isNew ? ZoomIn.springify().damping(12) : undefined}>
          <Animated.View style={[styles.origin, lift]}>
            <Animated.View style={[styles.origin, moving]}>
              <View style={{ transform: [{ scaleX: face }] }}>
                <Pup dog={dog} pose={pose} outfit={outfit} width={width} style={style} />
              </View>
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </GestureDetector>
      {particles.map((p) => (
        <FloatingParticle key={p.id} {...p} />
      ))}
      {bubble && <Bubble key={bubble} name={name} text={bubble} onDone={() => setBubble(null)} />}
    </Animated.View>
  )
}

/* eslint-enable react-hooks/purity, react-hooks/refs, react-hooks/immutability, react-hooks/set-state-in-effect */

/** Which drawing an animated pup shows right now. */
function poseFor(act: Act | null, reaction: { name: Reaction; at: number } | null, lifted: boolean, tick: number): Pose {
  if (lifted) return 'lookUp'
  if (reaction && Date.now() - reaction.at < 900 && reaction.name !== 'plop') return reaction.name === 'perk' ? 'lookUp' : 'happy'
  switch (act?.name) {
    case 'walk':
      return `walk${(tick % 4) + 1}` as Pose
    case 'scratch':
      return tick % 2 ? 'scratch1' : 'scratch2'
    case 'sleep':
      return 'sleep'
    case 'sit':
      return 'sit'
    case 'look': {
      const phase = (Date.now() - act.t0) / act.ms
      return phase < 0.4 ? 'lookBack' : phase < 0.55 ? 'idle' : 'lookUp'
    }
    default:
      return 'idle'
  }
}

type Trick = { ty: SharedValue<number>; rot: SharedValue<number>; sx: SharedValue<number>; sy: SharedValue<number> }

/** One-shot tricks, matching the mockup's r-* keyframes. */
function playTrick({ ty, rot, sx, sy }: Trick, name: Reaction) {
  ;[ty, rot, sx, sy].forEach((v) => cancelAnimation(v))
  ty.value = 0
  rot.value = 0
  sx.value = 1
  sy.value = 1
  switch (name) {
    case 'hop':
      ty.value = withSequence(t(0, 110), t(-40, 180), t(0, 180), t(-16, 140), t(0, 290))
      sx.value = withSequence(t(1.1, 110), t(0.92, 180), t(1.1, 180), t(0.97, 140), t(1.04, 145), t(1, 145))
      sy.value = withSequence(t(0.86, 110), t(1.1, 180), t(0.88, 180), t(1.04, 140), t(0.96, 145), t(1, 145))
      break
    case 'spin':
      sy.value = withSequence(t(0.9, 130), t(1, 400), t(0.94, 180), t(1, 180))
      ty.value = withSequence(t(0, 130), t(-30, 270), t(0, 270), t(0, 1))
      rot.value = withSequence(t(0, 130), t(360, 540), withTiming(0, { duration: 0 }))
      break
    case 'wag':
      rot.value = withSequence(t(-9, 90), t(9, 90), t(-9, 90), t(9, 90), t(-9, 90), t(9, 90), t(-9, 90), t(9, 90), t(0, 180))
      break
    case 'flip':
      sx.value = withSequence(t(0, 225), t(-1, 225), t(0, 225), t(1, 225))
      ty.value = withSequence(t(-14, 225), t(0, 225), t(-14, 225), t(0, 225))
      break
    case 'bark':
      sy.value = withSequence(t(1.08, 90), t(0.95, 90), t(1, 240))
      ty.value = withSequence(t(-4, 90), t(0, 90))
      rot.value = withSequence(t(0, 90), t(-3, 90), t(3, 90), t(-2, 90), t(0, 150))
      break
    case 'perk':
      ty.value = withSequence(t(-12, 175), t(0, 175), t(0, 150))
      sy.value = withSequence(t(1.06, 175), t(0.96, 175), t(1, 150))
      break
    case 'plop':
      sx.value = 1.12
      sy.value = 0.84
      sx.value = withSequence(t(0.96, 220), t(1, 220))
      sy.value = withSequence(t(1.05, 220), t(1, 220))
      break
  }
}

function FloatingParticle({ kind, dx, delay }: Particle) {
  const p = useSharedValue(0)
  useEffect(() => {
    p.value = withDelay(delay, withTiming(1, { duration: kind === 'zzz' ? 2400 : 1200, easing: Easing.out(Easing.quad) }))
  }, [p, delay, kind])
  const rise = kind === 'zzz' ? 60 : 50
  const style = useAnimatedStyle(() => ({
    opacity: p.value < 0.2 ? p.value * 5 : 1 - (p.value - 0.2) / 0.8,
    transform: [
      { translateX: dx + (kind === 'zzz' ? p.value * 34 : 0) },
      { translateY: -p.value * rise },
      { scale: 0.6 + p.value * 0.6 },
    ],
  }))
  const text = { woof: 'Woof!', question: '?!', bang: '!', zzz: 'z', note: '♪', sigh: '…' }[kind as string]
  return (
    <Animated.View pointerEvents="none" style={[styles.particle, kind === 'zzz' && styles.zzzSpot, style]}>
      {text ? (
        <Text style={[styles.ptText, kind === 'zzz' && styles.zzz, kind === 'note' && styles.note]}>{text}</Text>
      ) : kind === 'heart' ? (
        <Svg viewBox="0 0 24 22" width={22} height={20}>
          <Path
            d="M12 20s-8.5-5.3-8.5-11.2A4.6 4.6 0 0 1 12 6a4.6 4.6 0 0 1 8.5 2.8C20.5 14.7 12 20 12 20Z"
            fill="#f58ca2"
            stroke={colors.ink}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
        </Svg>
      ) : (
        <Svg viewBox="0 0 24 24" width={22} height={22}>
          <Path
            d="M12 2.5l2.2 6.6 6.8.4-5.3 4.3 1.8 6.7L12 16.7l-5.5 3.8 1.8-6.7L3 9.5l6.8-.4L12 2.5Z"
            fill="#ffd66b"
            stroke={colors.ink}
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
        </Svg>
      )}
    </Animated.View>
  )
}

function Bubble({ name, text, onDone }: { name: string; text: string; onDone: () => void }) {
  useEffect(() => {
    const id = setTimeout(onDone, 3200)
    return () => clearTimeout(id)
  }, [onDone])
  return (
    <Animated.View entering={ZoomIn.duration(180)} pointerEvents="none" style={styles.bubble}>
      <Text style={styles.bubbleName}>{name}</Text>
      <Text style={styles.bubbleText}>{text}</Text>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  pup: { position: 'absolute', left: 0, top: 0 },
  origin: { transformOrigin: '50% 100%' },
  shadow: {
    position: 'absolute',
    bottom: -4,
    height: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(62, 90, 60, 0.2)',
  },
  shadowLifted: { opacity: 0.55, transform: [{ scale: 0.75 }, { translateY: 14 }] },
  particle: { position: 'absolute', top: -6, left: '50%', marginLeft: -11 },
  zzzSpot: { top: '8%', left: '62%' },
  ptText: { fontFamily: fonts.displayBold, fontSize: 18, color: colors.ink },
  zzz: { fontSize: 22, color: '#7aa7e0' },
  note: { color: colors.pinkDeep, fontSize: 22 },
  bubble: {
    position: 'absolute',
    bottom: '100%',
    alignSelf: 'center',
    width: 190,
    marginBottom: 6,
    paddingVertical: 7,
    paddingHorizontal: 11,
    backgroundColor: colors.paper,
    borderWidth: 2,
    borderColor: colors.ink,
    borderRadius: 14,
  },
  bubbleName: { fontFamily: fonts.display, fontSize: 13, color: colors.pinkDeep },
  bubbleText: { fontFamily: fonts.body, fontSize: 13, color: colors.ink },
})
