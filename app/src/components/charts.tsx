import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg'

import { T } from '@/components/ui'
import { formatCents } from '@/lib/money'
import { colors, fonts } from '@/theme'

// Palette checked for colour-blind separation, in this order; the rest fold into "Other".
export const CHART_COLORS = ['#D9657F', '#5B9BD5', '#E0A526', '#9C7BD1', '#4FA877']
export const CHART_OTHER = '#B7B0A3'

export type Slice = { key: string; label: string; cents: number; color: string }

/** Ring chart of category shares; tap a legend row to see its amount in the middle. */
export function Donut({ slices, total, size = 150 }: { slices: Slice[]; total: number; size?: number }) {
  const [selected, setSelected] = useState<string | null>(null)
  const R = 54
  const r = 34
  const c = 64
  const gap = slices.length > 1 ? 0.035 : 0
  // Where each slice starts: the running total of the ones before it.
  const starts = slices.map((_, i) => -Math.PI / 2 + (slices.slice(0, i).reduce((sum, x) => sum + x.cents, 0) / total) * Math.PI * 2)
  const arcs = slices.map((s, i) => {
    const a0 = starts[i]
    const a1 = a0 + (s.cents / total) * Math.PI * 2
    const from = a0 + gap / 2
    const to = Math.max(from + 0.001, a1 - gap / 2)
    const large = to - from > Math.PI ? 1 : 0
    const p = (rad: number, ang: number) => `${c + rad * Math.cos(ang)} ${c + rad * Math.sin(ang)}`
    // A single full slice can't be drawn as one arc, so split it in two.
    const d =
      slices.length === 1
        ? `M${p(R, -Math.PI / 2)} A${R} ${R} 0 1 1 ${p(R, Math.PI / 2)} A${R} ${R} 0 1 1 ${p(R, -Math.PI / 2)} M${p(r, -Math.PI / 2)} A${r} ${r} 0 1 0 ${p(r, Math.PI / 2)} A${r} ${r} 0 1 0 ${p(r, -Math.PI / 2)} Z`
        : `M${p(R, from)} A${R} ${R} 0 ${large} 1 ${p(R, to)} L${p(r, to)} A${r} ${r} 0 ${large} 0 ${p(r, from)} Z`
    return { ...s, d }
  })
  const sel = slices.find((s) => s.key === selected)
  return (
    <View style={styles.donutRow}>
      <Svg viewBox="0 0 128 128" width={size} height={size} accessibilityLabel="Share by category">
        {arcs.map((a) => (
          <Path
            key={a.key}
            d={a.d}
            fill={a.color}
            fillRule="evenodd"
            opacity={selected && selected !== a.key ? 0.3 : 1}
          />
        ))}
        <SvgText x="64" y="59" textAnchor="middle" fontSize="9" fontFamily={fonts.bodyBold} fill={colors.inkSoft}>
          {sel ? sel.label : 'Total'}
        </SvgText>
        <SvgText x="64" y="76" textAnchor="middle" fontSize="14" fontFamily={fonts.displayBold} fill={colors.ink}>
          {formatCents(sel ? sel.cents : total).replace(/\.00$/, '')}
        </SvgText>
      </Svg>
      <View style={styles.legend}>
        {slices.map((s) => (
          <Pressable
            key={s.key}
            onPress={() => setSelected((k) => (k === s.key ? null : s.key))}
            style={[styles.legendRow, selected && selected !== s.key && { opacity: 0.4 }]}
            accessibilityRole="button"
            accessibilityLabel={`${s.label}: ${formatCents(s.cents)}, ${Math.round((s.cents / total) * 100)} percent`}
          >
            <View style={[styles.swatch, { backgroundColor: s.color }]} />
            <T variant="small" style={{ flex: 1, color: colors.ink }} numberOfLines={1}>
              {s.label}
            </T>
            <T variant="small" style={{ color: colors.ink }}>
              {Math.round((s.cents / total) * 100)}%
            </T>
          </Pressable>
        ))}
      </View>
    </View>
  )
}

/** One bar per day of the month. Very large days are capped (↑) so small days stay readable. */
export function DailyBars({ values, highlightDay }: { values: number[]; highlightDay?: number }) {
  const [hi, setHi] = useState<number | null>(null)
  const W = 320
  const H = 110
  const bw = W / values.length
  const nonzero = values.filter(Boolean).sort((a, b) => a - b)
  const max = Math.max(...values, 1)
  const cap = nonzero.length > 3 ? Math.max(nonzero[Math.floor(nonzero.length * 0.8)] * 1.6, 1) : max
  return (
    <View>
      <View>
      <Svg viewBox={`0 0 ${W} ${H + 18}`} width="100%" height={(H + 18) * 1.05} accessibilityLabel="Daily totals">
        <Line x1="0" x2={W} y1={H} y2={H} stroke={colors.line} />
        {values.map((v, i) => {
          const h = v ? Math.max(3, (Math.min(v, cap) / cap) * (H - 10)) : 0
          const day = i + 1
          return (
            <G key={day}>
              {h > 0 && (
                <Rect
                  x={i * bw + 1.2}
                  y={H - h}
                  width={Math.max(1, bw - 2.4)}
                  height={h}
                  rx={2.5}
                  fill={day === highlightDay ? colors.ink : '#5B9BD5'}
                  opacity={hi != null && hi !== i ? 0.4 : 1}
                />
              )}
              {v > cap && (
                <SvgText x={i * bw + bw / 2} y={8} textAnchor="middle" fontSize="8" fill={colors.inkSoft}>
                  ↑
                </SvgText>
              )}
              {(day === 1 || day % 7 === 0) && (
                <SvgText x={i * bw + bw / 2} y={H + 13} textAnchor="middle" fontSize="9" fontFamily={fonts.bodyBold} fill={colors.muted}>
                  {day}
                </SvgText>
              )}
            </G>
          )
        })}
      </Svg>
      {/* tap zones over each day (SVG shapes can't take taps on every platform) */}
      <View style={styles.zones}>
        {values.map((v, i) => (
          <Pressable
            key={i}
            style={{ flex: 1 }}
            onPress={() => setHi((x) => (x === i ? null : i))}
            accessibilityLabel={`Day ${i + 1}: ${formatCents(v)}`}
          />
        ))}
      </View>
      </View>
      <T variant="small" style={styles.tip}>
        {hi != null ? `Day ${hi + 1}: ${formatCents(values[hi])}` : 'Tap a bar for that day’s total'}
      </T>
    </View>
  )
}

const styles = StyleSheet.create({
  donutRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  legend: { flex: 1, gap: 6 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatch: { width: 12, height: 12, borderRadius: 4 },
  tip: { textAlign: 'center', marginTop: 2 },
  zones: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 18, flexDirection: 'row' },
})
