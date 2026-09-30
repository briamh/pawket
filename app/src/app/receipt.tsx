import { Image } from 'expo-image'
import { router, useLocalSearchParams } from 'expo-router'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'

import { T } from '@/components/ui'
import { useReceiptUrls } from '@/lib/receipts'

/** Full-screen receipt photo (opened with ?path=…). Pinch to zoom. */
export default function ReceiptViewer() {
  const { path } = useLocalSearchParams<{ path: string }>()
  const url = useReceiptUrls(path ? [path] : [])[path]
  const insets = useSafeAreaInsets()

  return (
    <View style={styles.screen}>
      <View style={[styles.head, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Close" hitSlop={12}>
          <Svg viewBox="0 0 24 24" width={24} height={24}>
            <Path d="M6 6l12 12M18 6 6 18" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" />
          </Svg>
        </Pressable>
        <T variant="bodyBold" style={{ color: '#fff' }}>
          Receipt
        </T>
        <View style={{ width: 24 }} />
      </View>
      {url ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1 }}
          maximumZoomScale={4}
          centerContent
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
        >
          <Image source={{ uri: url }} style={{ flex: 1 }} contentFit="contain" accessibilityLabel="Receipt photo" />
        </ScrollView>
      ) : (
        <View style={styles.waiting}>
          <ActivityIndicator color="#fff" />
          <T variant="small" style={{ color: '#fff' }}>
            Loading the photo… it needs internet.
          </T>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#1d1a17' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 10 },
  waiting: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
})
