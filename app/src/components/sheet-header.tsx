import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import { T } from '@/components/ui'
import { colors } from '@/theme'

/** Title bar for pop-up sheets: close on the left, an optional action on the right. */
export function SheetHeader({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={styles.head}>
      <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} style={styles.side}>
        <Svg viewBox="0 0 24 24" width={24} height={24}>
          <Path d="M6 6l12 12M18 6 6 18" stroke={colors.ink} strokeWidth={2.6} strokeLinecap="round" />
        </Svg>
      </Pressable>
      <T variant="title">{title}</T>
      <View style={[styles.side, { alignItems: 'flex-end' }]}>{right}</View>
    </View>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: 16, paddingBottom: 10 },
  side: { minWidth: 64 },
})
