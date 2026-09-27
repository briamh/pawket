import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { colors } from '@/theme'

/** A sub-screen: safe-area top, sticky header, scrolling body clear of the tab bar. */
export function Page({ header, children }: { header: ReactNode; children: ReactNode }) {
  const insets = useSafeAreaInsets()
  return (
    <View style={[styles.page, { paddingTop: insets.top }]}>
      {header}
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: 110 + insets.bottom }]} showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  body: { paddingHorizontal: 16, paddingTop: 4, gap: 12 },
})
