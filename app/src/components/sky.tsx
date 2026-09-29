import { Image } from 'expo-image'
import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'

import { sky } from '@/lib/art'

// The painted sky behind the yard: gradient, a swaying sun and drifting
// clouds. It scrolls slower than the ground (parallax), like the mockup.

export const SKY_PARALLAX = 0.45
const SUN = { w: 112, h: 104, top: 58 }
// a: height/width of the drawing; top: points below the status bar;
// ms: one crossing; start: how far along it begins (0–1)
const CLOUDS = [
  { src: sky.soft1, a: 0.53, w: 190, top: 76, ms: 210_000, start: 0.24, soft: true },
  { src: sky.soft2, a: 0.45, w: 160, top: -18, ms: 250_000, start: 0.64, soft: true },
  { src: sky.soft3, a: 0.58, w: 110, top: 180, ms: 190_000, start: 0.5, soft: true },
  { src: sky.cloud1, a: 0.42, w: 170, top: 26, ms: 95_000, start: 0.21 },
  { src: sky.cloud2, a: 0.62, w: 118, top: 106, ms: 120_000, start: 0.63 },
  { src: sky.cloud3, a: 0.82, w: 78, top: -2, ms: 82_000, start: 0.49 },
  { src: sky.cloud4, a: 0.49, w: 62, top: 161, ms: 70_000, start: 0.11 },
  { src: sky.cloud1, a: 0.42, w: 128, top: 201, ms: 150_000, start: 0.79 },
] as const

export const skyWidth = (viewW: number, worldW: number) => viewW + (worldW - viewW) * SKY_PARALLAX

/** Where the sun sits in the sky layer (used for its tap target too). */
export const sunBox = (viewW: number, worldW: number, insetTop: number) => ({
  left: skyWidth(viewW, worldW) * 0.52 - SUN.w / 2,
  top: insetTop + SUN.top - 40,
  width: SUN.w,
  height: SUN.h,
})

export function useParallax(scrollX: SharedValue<number>) {
  return useAnimatedStyle(() => ({ transform: [{ translateX: -scrollX.value * SKY_PARALLAX }] }))
}

export function Sky({
  colors,
  scrollX,
  viewW,
  worldW,
  spins,
}: {
  colors: readonly [string, string, string, string]
  scrollX: SharedValue<number>
  viewW: number
  worldW: number
  /** bump to make the sun do a spin */
  spins: number
}) {
  const insets = useSafeAreaInsets()
  const parallax = useParallax(scrollX)
  const width = skyWidth(viewW, worldW)
  const [s0, s1, s2, s3] = colors

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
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
      <Animated.View style={[styles.layer, { width }, parallax]}>
        {CLOUDS.filter((c) => 'soft' in c).map((c, i) => (
          <Cloud key={`s${i}`} {...c} skyW={width} top={insets.top + c.top} />
        ))}
        <Sun box={sunBox(viewW, worldW, insets.top)} spins={spins} />
        {CLOUDS.filter((c) => !('soft' in c)).map((c, i) => (
          <Cloud key={i} {...c} skyW={width} top={insets.top + c.top} />
        ))}
      </Animated.View>
    </View>
  )
}

function Cloud({ src, a, w, top, ms, start, soft, skyW }: { src: number; a: number; w: number; top: number; ms: number; start: number; soft?: boolean; skyW: number }) {
  const p = useSharedValue(start)
  useEffect(() => {
    // finish the first crossing from where it starts, then loop from the left edge
    p.value = withSequence(
      withTiming(1, { duration: ms * (1 - start), easing: Easing.linear }),
      withRepeat(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: ms, easing: Easing.linear })), -1),
    )
  }, [p, ms, start])
  const drift = useAnimatedStyle(() => ({ transform: [{ translateX: -240 + p.value * (skyW + 240) }] }))
  return <Animated.Image source={src} style={[styles.cloud, { top, width: w, height: w * a, opacity: soft ? 0.75 : 1 }, drift]} resizeMode="contain" />
}

function Sun({ box, spins }: { box: ReturnType<typeof sunBox>; spins: number }) {
  const sway = useSharedValue(0)
  const glow = useSharedValue(0)
  const spin = useSharedValue(0)
  useEffect(() => {
    const ease = Easing.inOut(Easing.sin)
    sway.value = withRepeat(withTiming(1, { duration: 3500, easing: ease }), -1, true)
    glow.value = withRepeat(withTiming(1, { duration: 2000, easing: ease }), -1, true)
  }, [sway, glow])
  useEffect(() => {
    if (!spins) return
    spin.value = 0
    spin.value = withTiming(1, { duration: 1100, easing: Easing.bezier(0.3, 1.3, 0.5, 1) })
  }, [spins, spin])

  const sunStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -3 * sway.value },
      { rotate: `${-5 + 10 * sway.value + 360 * spin.value}deg` },
      { scale: 1 + 0.18 * Math.sin(Math.PI * spin.value) },
    ],
  }))
  const glowStyle = useAnimatedStyle(() => ({ opacity: 0.7 + 0.3 * glow.value, transform: [{ scale: 0.95 + 0.13 * glow.value }] }))

  return (
    <View style={[styles.sun, box]}>
      <Animated.View style={[styles.glow, glowStyle]}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#ffeca0" stopOpacity={0.85} />
              <Stop offset="0.59" stopColor="#ffeca0" stopOpacity={0.35} />
              <Stop offset="1" stopColor="#ffeca0" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#glow)" />
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, sunStyle]}>
        <Image source={sky.sun} style={StyleSheet.absoluteFill} contentFit="contain" />
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  cloud: { position: 'absolute', left: 0 },
  sun: { position: 'absolute' },
  glow: { position: 'absolute', top: -34, left: -34, right: -34, bottom: -34 },
})
