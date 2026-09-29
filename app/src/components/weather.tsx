import { useEffect, useMemo } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated'

// A repeatable 0–1 "random" number per flake, so renders stay pure.
const noise = (i: number, k: number) => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return v - Math.floor(v)
}

/** Falling snow or drifting blossom petals over the whole yard. */
export function Weather({ kind }: { kind: 'snow' | 'petals' }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: kind === 'snow' ? 30 : 16 }, (_, i) => ({
        id: i,
        left: noise(i, 1),
        size: kind === 'snow' ? 3 + noise(i, 2) * 5 : 7 + noise(i, 2) * 6,
        ms: ((kind === 'snow' ? 7 : 9) + noise(i, 3) * 6) * 1000,
        delay: noise(i, 4) * 8000,
        sway: 10 + noise(i, 5) * 30,
      })),
    [kind],
  )
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {flakes.map((f) => (
        <Flake key={f.id} kind={kind} {...f} />
      ))}
    </View>
  )
}

function Flake({ kind, left, size, ms, delay, sway }: { kind: 'snow' | 'petals'; left: number; size: number; ms: number; delay: number; sway: number }) {
  const { width, height } = useWindowDimensions()
  const p = useSharedValue(0)
  useEffect(() => {
    p.value = withDelay(delay, withRepeat(withTiming(1, { duration: ms, easing: Easing.linear }), -1))
  }, [p, ms, delay])
  const style = useAnimatedStyle(() => ({
    opacity: p.value > 0 ? 1 : 0,
    transform: [
      { translateY: -20 + p.value * (height + 40) },
      { translateX: Math.sin(p.value * Math.PI * 4) * sway },
      { rotate: `${p.value * (kind === 'snow' ? 0 : 540)}deg` },
    ],
  }))
  return (
    <Animated.View
      style={[
        kind === 'snow' ? styles.snow : styles.petal,
        { left: left * width, width: size, height: kind === 'snow' ? size : size * 0.7 },
        style,
      ]}
    />
  )
}

const styles = StyleSheet.create({
  snow: { position: 'absolute', top: 0, borderRadius: 999, backgroundColor: '#fff', opacity: 0.9 },
  petal: {
    position: 'absolute',
    top: 0,
    borderTopLeftRadius: 999,
    borderBottomRightRadius: 999,
    backgroundColor: '#f7b6c8',
    borderWidth: 1,
    borderColor: 'rgba(214, 120, 150, 0.6)',
  },
})
