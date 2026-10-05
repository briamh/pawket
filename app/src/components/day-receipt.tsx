import { Image } from 'expo-image'
import { Modal, Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native'
import Animated, { SlideInUp } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'

import { Bouncy } from '@/components/bouncy'
import { T } from '@/components/ui'
import { useLiveQuery } from '@/db/use-live-query'
import { icons } from '@/lib/art'
import { toDay } from '@/lib/dates'
import { formatCents, MONTHS } from '@/lib/money'
import { border, colors, fonts, radius, shadow } from '@/theme'

// Pull down on the yard: today's entries printed as a café receipt (from the mockup's Receipt.jsx).

type Row = { name: string; type: 'expense' | 'income'; top: number; qty: number; sub: number }

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' })
const ZIG = 10
const WIDTH = 32 * ZIG

export function DayReceipt({ server, onClose }: { server: string; onClose: () => void }) {
  const insets = useSafeAreaInsets()
  const now = new Date()
  const rows =
    useLiveQuery(`receipt:${toDay(now)}`, ['entries', 'categories'], (db) =>
      db.getAllAsync<Row>(
        `select c.name, e.type, max(e.amount_cents) as top, count(*) as qty, sum(e.amount_cents) as sub
         from entries e join categories c on c.id = e.category_id
         where e.deleted_at is null and e.occurred_at >= ? and e.occurred_at < ?
         group by e.category_id, e.type
         order by min(e.created_at)`,
        new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString(),
        new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toISOString(),
      ),
    ).data ?? []
  const items = rows.filter((r) => r.type === 'expense')
  const spent = items.reduce((s, r) => s + r.sub, 0)
  const income = rows.filter((r) => r.type === 'income').reduce((s, r) => s + r.sub, 0)
  const tableNo = Math.round((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86400000) // day of the year
  const date = `${MONTHS[now.getMonth()].slice(0, 3)} ${now.getDate()}, ${now.getFullYear()}`

  const share = () =>
    Share.share({
      message: [
        `Pawket Café · ${date}`,
        ...items.map((r) => `${r.name} ×${r.qty}  ${formatCents(r.sub)}`),
        `Spent ${formatCents(spent)} · Income ${formatCents(income)} · Net ${formatCents(income - spent, { sign: true })}`,
      ].join('\n'),
    })

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close receipt">
        <Animated.View entering={SlideInUp.springify().damping(15)} style={styles.drop}>
          {/* this Pressable keeps taps on the receipt from closing it */}
          <Pressable style={styles.drop}>
            <View style={[styles.head, { paddingTop: insets.top + 14 }]}>
              <T variant="title">{"Today's Receipt"}</T>
            </View>
            <View style={styles.paper}>
              <View style={styles.titleRow}>
                <Image source={icons.pets} style={{ width: 34, height: 34 }} />
                <T style={styles.title}>Pawket Café</T>
              </View>
              <Text style={[styles.mono, styles.center, styles.soft]}>Customer copy</Text>
              <Dash />
              <Text style={[styles.mono, styles.center, styles.bold]}>Table No. {tableNo}</Text>
              <View style={styles.meta}>
                <Text style={styles.mono}>Date: {date}</Text>
                <Text style={styles.mono}>Time: All day</Text>
              </View>
              <View style={styles.meta}>
                <Text style={styles.mono}>
                  Order: #{String(tableNo).padStart(4, '0')}
                  {now.getFullYear() % 100}
                </Text>
                <Text style={styles.mono}>Server: {server}</Text>
              </View>
              <Dash />
              <Line cells={['Item', 'Top', 'Qty', 'Subtotal']} soft />
              {items.length === 0 && <Text style={[styles.mono, styles.center, styles.soft, { paddingVertical: 8 }]}>Nothing yet. The pups are waiting!</Text>}
              {items.map((r) => (
                <Line key={r.name} cells={[r.name, (r.top / 100).toFixed(2), String(r.qty), (r.sub / 100).toFixed(2)]} />
              ))}
              <Dash />
              <Total label="Spent" value={formatCents(spent)} />
              <Total label="Income" value={formatCents(income)} />
              <Total label="Today's net" value={formatCents(income - spent, { sign: true })} net={income >= spent ? 'up' : 'down'} />
              <T variant="hand" style={[styles.center, { marginTop: 12, fontSize: 18 }]}>
                Thank you, come again! 🐾
              </T>
            </View>
            <Zigzag />
            <Bouncy onPress={share} accessibilityRole="button" style={[styles.share, shadow]}>
              <Image source={icons.travel} style={{ width: 26, height: 26 }} />
              <T variant="bodyBold">Share</T>
            </Bouncy>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  )
}

function Line({ cells, soft }: { cells: string[]; soft?: boolean }) {
  return (
    <View style={styles.line}>
      {cells.map((c, i) => (
        <Text key={i} numberOfLines={1} style={[styles.mono, soft && styles.soft, { flex: [1.4, 1, 0.6, 1][i], textAlign: i ? 'right' : 'left' }]}>
          {c}
        </Text>
      ))}
    </View>
  )
}

function Total({ label, value, net }: { label: string; value: string; net?: 'up' | 'down' }) {
  const netStyle = net && [styles.net, { color: net === 'up' ? colors.pos : colors.neg }]
  return (
    <View style={styles.total}>
      <Text style={[styles.mono, netStyle]}>{label}</Text>
      <Text style={[styles.mono, { minWidth: 96, textAlign: 'right' }, netStyle]}>{value}</Text>
    </View>
  )
}

const Dash = () => <View style={styles.dash} />

/** The torn bottom edge of the paper. */
function Zigzag() {
  const d = `M0 0 ${Array.from({ length: WIDTH / ZIG }, (_, i) => `L${i * ZIG + ZIG / 2} ${ZIG / 2} L${(i + 1) * ZIG} 0`).join(' ')}`
  return (
    <Svg width={WIDTH} height={ZIG / 2 + 2} style={{ marginTop: -1 }}>
      <Path d={d} fill="#fff" stroke={colors.ink} strokeWidth={border.thin} strokeLinejoin="round" />
    </Svg>
  )
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(62, 74, 94, 0.45)' },
  drop: { alignSelf: 'stretch', alignItems: 'center' },
  head: {
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingBottom: 22,
    backgroundColor: colors.butterDeep,
    borderBottomWidth: border.thick,
    borderColor: colors.ink,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
  },
  paper: {
    width: WIDTH,
    marginTop: -12,
    paddingTop: 22,
    paddingHorizontal: 16,
    paddingBottom: 10,
    backgroundColor: '#fff',
    borderWidth: border.thin,
    borderTopWidth: 0,
    borderBottomWidth: 0,
    borderColor: colors.ink,
  },
  titleRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  title: { fontFamily: fonts.displayBold, fontSize: 24 },
  mono: { fontFamily: MONO, fontSize: 12, color: colors.ink },
  center: { textAlign: 'center' },
  soft: { color: colors.inkSoft, fontSize: 11 },
  bold: { fontWeight: '700', fontSize: 15 },
  meta: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  dash: { borderTopWidth: 2, borderStyle: 'dashed', borderColor: '#b9b4aa', marginVertical: 10 },
  line: { flexDirection: 'row', gap: 4, paddingVertical: 2 },
  total: { flexDirection: 'row', justifyContent: 'flex-end', gap: 18, paddingVertical: 1 },
  net: { fontWeight: '700' },
  share: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
    paddingVertical: 8,
    paddingHorizontal: 18,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.ink,
    borderRadius: radius.pill,
  },
})
