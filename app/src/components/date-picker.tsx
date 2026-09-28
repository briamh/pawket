import { useState } from 'react'
import { Modal, Pressable, StyleSheet, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import { T } from '@/components/ui'
import { MONTHS } from '@/lib/money'
import { border, colors, fonts, radius, shadow } from '@/theme'

const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

/** Keep the time of day from `time`, on the calendar day of `day`. */
function onDay(day: Date, time: Date) {
  const d = new Date(day)
  d.setHours(time.getHours(), time.getMinutes(), time.getSeconds(), 0)
  return d
}

/** "Today", "Yesterday" or "Sep 24" for the keypad's date key. */
export function shortDay(d: Date) {
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  if (sameDay(d, today)) return 'Today'
  if (sameDay(d, yesterday)) return 'Yesterday'
  return `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`
}

/** A small month calendar in a pop-up card. Future days can't be picked unless `allowFuture`. */
export function DatePicker({
  visible,
  value,
  onChange,
  onClose,
  allowFuture = false,
}: {
  visible: boolean
  value: Date
  onChange: (d: Date) => void
  onClose: () => void
  allowFuture?: boolean
}) {
  const [view, setView] = useState({ y: value.getFullYear(), m: value.getMonth() })
  const today = new Date()
  const first = new Date(view.y, view.m, 1).getDay()
  const days = new Date(view.y, view.m + 1, 0).getDate()
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  const atThisMonth = !allowFuture && view.y === today.getFullYear() && view.m === today.getMonth()

  const pick = (d: Date) => {
    onChange(onDay(d, value))
    onClose()
  }
  const shift = (n: number) =>
    setView(({ y, m }) => {
      const t = new Date(y, m + n, 1)
      return { y: t.getFullYear(), m: t.getMonth() }
    })

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close date picker">
        <Pressable style={[styles.card, shadow]} onPress={() => {}}>
          <View style={styles.head}>
            <Pressable onPress={() => shift(-1)} hitSlop={10} accessibilityLabel="Previous month">
              <Chevron dir="left" />
            </Pressable>
            <T variant="title">
              {MONTHS[view.m]} {view.y}
            </T>
            <Pressable onPress={() => !atThisMonth && shift(1)} hitSlop={10} accessibilityLabel="Next month" disabled={atThisMonth}>
              <Chevron dir="right" faded={atThisMonth} />
            </Pressable>
          </View>

          <View style={styles.grid}>
            {WEEK.map((w, i) => (
              <T key={`w${i}`} variant="small" style={styles.weekday}>
                {w}
              </T>
            ))}
            {cells.map((d, i) => {
              if (!d) return <View key={`b${i}`} style={styles.cell} />
              const date = new Date(view.y, view.m, d)
              const future = !allowFuture && date > today && !sameDay(date, today)
              const selected = sameDay(date, value)
              const isToday = sameDay(date, today)
              return (
                <Pressable
                  key={d}
                  style={styles.cell}
                  disabled={future}
                  onPress={() => pick(date)}
                  accessibilityLabel={`${MONTHS[view.m]} ${d}`}
                  accessibilityState={{ selected, disabled: future }}
                >
                  <View style={[styles.day, isToday && styles.today, selected && styles.selected]}>
                    <T
                      style={[
                        styles.dayText,
                        future && { color: colors.line },
                        selected && { color: '#fff', fontFamily: fonts.bodyHeavy },
                      ]}
                    >
                      {d}
                    </T>
                  </View>
                </Pressable>
              )
            })}
          </View>

          <View style={styles.quick}>
            {[0, 1].map((back) => {
              const d = new Date()
              d.setDate(d.getDate() - back)
              return (
                <Pressable key={back} style={styles.chip} onPress={() => pick(d)}>
                  <T variant="bodyBold">{back ? 'Yesterday' : 'Today'}</T>
                </Pressable>
              )
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

function Chevron({ dir, faded }: { dir: 'left' | 'right'; faded?: boolean }) {
  return (
    <Svg viewBox="0 0 24 24" width={24} height={24}>
      <Path
        d={dir === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}
        fill="none"
        stroke={faded ? colors.line : colors.inkSoft}
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(40, 46, 58, 0.45)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: colors.paper,
    borderWidth: border.thick,
    borderColor: colors.ink,
    borderRadius: radius.xl,
    padding: 16,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', paddingVertical: 4 },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 2, borderColor: colors.butterDeep },
  selected: { backgroundColor: colors.pinkDeep, borderColor: colors.pinkDeep },
  dayText: { fontFamily: fonts.bodyBold, fontSize: 15 },
  quick: { flexDirection: 'row', gap: 10, marginTop: 10 },
  chip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: radius.md,
    borderWidth: border.thin,
    borderColor: colors.ink,
    backgroundColor: colors.butter,
  },
})
