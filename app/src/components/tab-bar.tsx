import { Image } from 'expo-image'
import { router } from 'expo-router'
import type { TabListProps, TabTriggerSlotProps } from 'expo-router/ui'
import { forwardRef } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'

import { T } from '@/components/ui'
import { icons, type IconName } from '@/lib/art'
import { border, colors, fonts } from '@/theme'

const BAR_H = 70

/** The bar's paper shape and layout. Tab triggers are passed in as children. */
export const TabBarShell = forwardRef<View, TabListProps>(function TabBarShell({ children, style, ...props }, ref) {
  const insets = useSafeAreaInsets()
  return (
    <View ref={ref} {...props} style={[styles.bar, { height: BAR_H + insets.bottom, paddingBottom: insets.bottom }, style]}>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 393 92" preserveAspectRatio="none">
        <Path
          d="M0 14 Q0 4 10 4 H146 C160 4 162 26 196.5 26 C231 26 233 4 247 4 H383 Q393 4 393 14 V92 H0 Z"
          fill={colors.paper}
          stroke={colors.ink}
          strokeWidth={2}
        />
      </Svg>
      {children}
    </View>
  )
})

/** The big + in the middle of the bar: opens the add-entry sheet. */
export function AddButton() {
  return (
    <View style={styles.slot}>
      <Pressable
        onPress={() => router.push('/add')}
        accessibilityRole="button"
        accessibilityLabel="Add an entry"
        style={({ pressed }) => [styles.add, pressed && { transform: [{ scale: 0.92 }] }]}
      >
        <Svg viewBox="0 0 24 24" width={30} height={30}>
          <Path d="M12 4.5v15M4.5 12h15" stroke={colors.ink} strokeWidth={3} strokeLinecap="round" />
        </Svg>
      </Pressable>
    </View>
  )
}

type TabButtonProps = TabTriggerSlotProps & { icon: IconName; label: string }

export const TabButton = forwardRef<View, TabButtonProps>(function TabButton({ icon, label, isFocused, onPress, ...props }, ref) {
  return (
    <Pressable
      ref={ref}
      {...props}
      // tapping the open tab again returns to the yard
      onPress={(e) => (isFocused ? router.navigate('/') : onPress?.(e))}
      accessibilityRole="tab"
      accessibilityState={{ selected: !!isFocused }}
      style={styles.slot}
    >
      <Image
        source={icons[icon]}
        style={[styles.icon, isFocused && { transform: [{ translateY: -3 }, { scale: 1.12 }, { rotate: '-4deg' }] }]}
        contentFit="contain"
      />
      <View style={[styles.labelWrap, isFocused && styles.labelOn]}>
        <T style={[styles.label, isFocused && { color: colors.ink, fontFamily: fonts.displayBold }]}>{label}</T>
      </View>
    </Pressable>
  )
})

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingTop: 10,
    paddingHorizontal: 6,
    zIndex: 10, // above the tab screens
  },
  slot: { flex: 1, alignItems: 'center', gap: 1, paddingTop: 2 },
  icon: { width: 34, height: 34 },
  labelWrap: { borderRadius: 8, paddingHorizontal: 7 },
  labelOn: { backgroundColor: colors.butter },
  label: { fontFamily: fonts.displayMedium, fontSize: 12, color: colors.inkSoft },
  add: {
    marginTop: -30,
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.butter,
    borderWidth: border.thick,
    borderColor: colors.ink,
    shadowColor: colors.ink,
    shadowOffset: { width: 2, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 0,
    elevation: 4,
  },
})
