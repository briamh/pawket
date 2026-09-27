import { Image } from 'expo-image'
import { useRef } from 'react'
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

import { BiscuitPill, T } from '@/components/ui'
import { backdrops, icons, sky, stickers, type DogId } from '@/lib/art'
import { useWallet } from '@/lib/queries'
import { useSession } from '@/lib/session'
import { border, colors, radius, shadow } from '@/theme'

// The garden art is 2282×1704; it fills the screen height and scrolls sideways.
const ART_ASPECT = 2282 / 1704
const SKY = ['#a7d7fd', '#bfe4fe', '#d9ecf6', '#edf1e7'] // sampled from the painting

// Where today's pups sit, as fractions of the yard (x) and screen (y), and their width.
const VISITORS: { dog: DogId; x: number; y: number; w: number }[] = [
  { dog: 'samoyed', x: 0.33, y: 0.72, w: 118 },
  { dog: 'pug', x: 0.46, y: 0.8, w: 112 },
]

/**
 * The yard (Phase 1: the scene and today's pups). Walking, dragging, the
 * Closet and the Yard Shop come over from the mockup in the yard step.
 */
export default function Home() {
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const wallet = useWallet()
  const session = useSession()
  const worldW = Math.round(height * ART_ASPECT)
  const scroll = useRef<ScrollView>(null)
  // Open centred on today's pups (set on first layout; web ignores contentOffset).
  const startX = Math.max(0, worldW * 0.395 - width / 2)
  const placed = useRef(false)

  return (
    <View style={styles.fill}>
      {/* sky, sun and clouds stay put while the garden scrolls */}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={SKY[0]} />
            <Stop offset="0.15" stopColor={SKY[1]} />
            <Stop offset="0.28" stopColor={SKY[2]} />
            <Stop offset="0.38" stopColor={SKY[3]} />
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
        onContentSizeChange={() => {
          if (placed.current) return
          placed.current = true
          scroll.current?.scrollTo({ x: startX, animated: false })
        }}
        style={StyleSheet.absoluteFill}
      >
        <View style={{ width: worldW, height }}>
          <Image source={backdrops.garden_wide_fg} style={StyleSheet.absoluteFill} contentFit="cover" />
          {VISITORS.map((v) => (
            <View
              key={v.dog}
              // feet at (x, y): the box sits just above that point
              style={[styles.pup, { left: v.x * worldW - v.w / 2, top: v.y * height - v.w * 1.2, width: v.w, height: v.w * 1.2 }]}
            >
              <View style={[styles.shadow, { width: v.w * 0.7 }]} />
              <Image source={stickers[v.dog]} style={styles.pupImg} contentFit="contain" contentPosition="bottom" />
            </View>
          ))}
        </View>
      </ScrollView>

      {/* HUD */}
      <View style={[styles.hudLeft, { top: insets.top + 8 }]} pointerEvents="box-none">
        <BiscuitPill value={wallet.data?.biscuits ?? null} />
      </View>
      <View style={[styles.visits, shadow, { bottom: insets.bottom + 88 }]}>
        <Image source={icons.pets} style={{ width: 22, height: 22 }} />
        <T variant="small" style={{ color: colors.ink }}>
          {VISITORS.length}/3 pups visited today
        </T>
      </View>
      {session.status === 'error' && (
        <View style={[styles.offline, { top: insets.top + 56 }]}>
          <T variant="small" style={{ color: colors.ink }}>
            Offline · {session.message}
          </T>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.sky },
  sun: { position: 'absolute', width: 96, height: 90 },
  cloud: { position: 'absolute', opacity: 0.95 },
  pup: { position: 'absolute', justifyContent: 'flex-end', alignItems: 'center' },
  pupImg: { width: '100%', height: '100%' },
  shadow: {
    position: 'absolute',
    bottom: -4,
    height: 12,
    borderRadius: 999,
    backgroundColor: 'rgba(62, 74, 94, 0.16)',
  },
  hudLeft: { position: 'absolute', left: 14 },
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
})
