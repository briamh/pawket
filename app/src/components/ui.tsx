import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useEffect, useRef, type ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'

import { icons, stickers, type DogId, type IconName } from '@/lib/art'
import { border, colors, fonts, radius, shadow, tints, type Tint } from '@/theme'

type Variant = 'display' | 'title' | 'body' | 'bodyBold' | 'small' | 'hand'

/** App text in one of the Pawket type styles. */
export function T({ variant = 'body', style, ...props }: TextProps & { variant?: Variant }) {
  return <Text {...props} style={[styles.text, textStyles[variant], style]} />
}

/** Dog-house button: the "back to the yard" control on every sub-screen. */
export function HomeButton() {
  return (
    <Pressable onPress={() => router.navigate('/')} accessibilityRole="button" accessibilityLabel="Back to the yard" hitSlop={8}>
      {({ pressed }) => (
        <Image source={icons.doghouse} style={[styles.homeBtn, pressed && { transform: [{ rotate: '-6deg' }, { scale: 1.05 }] }]} />
      )}
    </Pressable>
  )
}

export function ScreenHeader({ title, right }: { title: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.header}>
      <View style={styles.headerSide}>
        <HomeButton />
      </View>
      <View style={styles.headerTitle}>{typeof title === 'string' ? <T variant="title">{title}</T> : title}</View>
      <View style={[styles.headerSide, { alignItems: 'flex-end' }]}>{right}</View>
    </View>
  )
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>
}

/** A category icon in its pastel circle. */
export function CatBadge({ icon, tint, size = 44 }: { icon: string; tint: string; size?: number }) {
  const src = icons[icon as IconName] ?? icons.other
  return (
    <View style={[styles.badge, { width: size, height: size, backgroundColor: tints[tint as Tint] ?? colors.cream }]}>
      <Image source={src} style={{ width: size * 0.72, height: size * 0.72 }} contentFit="contain" />
    </View>
  )
}

/** A HUD counter: Biscuits by default, or another icon (treats). Pops when the number changes. */
export function BiscuitPill({ value, icon = icons.biscuit }: { value: number | null; icon?: number }) {
  const pop = useSharedValue(1)
  const last = useRef(value)
  useEffect(() => {
    if (value != null && last.current != null && value !== last.current) {
      pop.value = withSequence(withTiming(1.22, { duration: 110 }), withSpring(1, { damping: 6, stiffness: 260 }))
    }
    last.current = value
  }, [value, pop])
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }))
  return (
    <Animated.View style={[styles.pill, shadow, popStyle]}>
      <Image source={icon} style={styles.pillIcon} contentFit="contain" />
      <T variant="title" style={{ fontSize: 16 }}>
        {value ?? '…'}
      </T>
    </Animated.View>
  )
}

export function EmptyState({ text, dog = 'pug' }: { text: string; dog?: DogId }) {
  return (
    <View style={styles.empty}>
      <Image source={stickers[dog]} style={styles.emptyDog} contentFit="contain" />
      <T style={styles.emptyText}>{text}</T>
    </View>
  )
}

/** Hand-drawn underline tabs (Expense / Income). */
export function ScribbleTabs<V extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: V; label: string }[]
  value: V
  onChange: (v: V) => void
}) {
  return (
    <View style={styles.scribbleRow} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.value === value
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="tab" accessibilityState={{ selected: on }}>
            <T variant="title" style={{ fontSize: 19, color: on ? colors.ink : colors.muted }}>
              {o.label}
            </T>
            {on && (
              <Svg viewBox="0 0 80 14" width="100%" height={8} preserveAspectRatio="none">
                <Path d="M3 9 C18 3 30 12 44 7 S70 4 77 8" fill="none" stroke={colors.pinkDeep} strokeWidth={3} strokeLinecap="round" />
              </Svg>
            )}
          </Pressable>
        )
      })}
    </View>
  )
}

/** Thin rounded progress bar. */
export function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <View style={styles.bar}>
      <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: color }]} />
    </View>
  )
}

const textStyles = StyleSheet.create({
  display: { fontFamily: fonts.displayBold, fontSize: 30 },
  title: { fontFamily: fonts.display, fontSize: 18 },
  body: { fontFamily: fonts.body, fontSize: 15 },
  bodyBold: { fontFamily: fonts.bodyBold, fontSize: 15 },
  small: { fontFamily: fonts.bodyBold, fontSize: 12, color: colors.inkSoft },
  hand: { fontFamily: fonts.hand, fontSize: 21, color: colors.inkSoft },
})

const styles = StyleSheet.create({
  text: { color: colors.ink },
  homeBtn: { width: 44, height: 44 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 4,
    paddingBottom: 6,
  },
  headerSide: { width: 56 },
  headerTitle: { flex: 1, alignItems: 'center' },
  card: {
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.lg,
    padding: 14,
    ...shadow,
  },
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: border.thin,
    borderColor: colors.ink,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingVertical: 2,
    paddingLeft: 4,
    paddingRight: 14,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.pill,
  },
  pillIcon: { width: 34, height: 34 },
  empty: { alignItems: 'center', paddingVertical: 28, gap: 8 },
  emptyDog: { width: 120, height: 120, opacity: 0.9 },
  emptyText: { color: colors.inkSoft, textAlign: 'center', maxWidth: 260 },
  scribbleRow: { flexDirection: 'row', gap: 24, alignItems: 'flex-start' },
  // flexGrow (not flex: 1) so the bar fills a row but keeps its height in a column
  bar: { flexGrow: 1, flexShrink: 1, height: 9, borderRadius: 6, backgroundColor: colors.cream, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 6 },
})
