import { Image } from 'expo-image'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { T } from '@/components/ui'
import { icons } from '@/lib/art'
import { border, colors, fonts, radius } from '@/theme'

// What each day of a streak week pays. Must match _count_day in
// supabase/migrations/20260929180000_paw_streak.sql (the server pays it).
export const WEEK_REWARDS = [
  { treats: 1, biscuits: 0 },
  { treats: 1, biscuits: 10 },
  { treats: 2, biscuits: 0 },
  { treats: 1, biscuits: 20 },
  { treats: 2, biscuits: 0 },
  { treats: 1, biscuits: 30 },
  { treats: 3, biscuits: 50 },
]
export const MILESTONES = [3, 7, 14, 30, 60, 100, 365]

/** Days of this streak week already counted (0–7). */
export const weekDone = (streak: number, todayCounted: boolean) => (todayCounted ? ((streak - 1) % 7) + 1 : streak % 7)

/** The 7-day check-in grid: counted days ticked, today highlighted. `stamp` replaces today's rewards once claimed. */
export function StreakWeek({ streak, todayCounted, stamp }: { streak: number; todayCounted: boolean; stamp?: ReactNode }) {
  const done = weekDone(streak, todayCounted)
  return (
    <View style={styles.grid}>
      {WEEK_REWARDS.map((r, i) => {
        const isDone = i < done
        const isToday = todayCounted ? i === done - 1 : i === done
        return (
          <View key={i} style={[styles.cell, i === 6 && styles.big, isDone && styles.done, isToday && styles.today]}>
            <T style={styles.day}>{isToday ? 'Today' : `Day ${i + 1}`}</T>
            {isDone && !isToday ? (
              <T style={styles.tick}>✓</T>
            ) : isToday && stamp ? (
              stamp
            ) : (
              <View style={styles.rewards}>
                <Reward icon={icons.treat} n={r.treats} />
                {r.biscuits > 0 && <Reward icon={icons.biscuit} n={r.biscuits} />}
              </View>
            )}
          </View>
        )
      })}
    </View>
  )
}

function Reward({ icon, n }: { icon: number; n: number }) {
  return (
    <View style={styles.reward}>
      <Image source={icon} style={styles.icon} contentFit="contain" />
      <T style={styles.n}>{n}</T>
    </View>
  )
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: {
    width: '22%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: 8,
    backgroundColor: colors.paper,
    borderWidth: border.thin,
    borderColor: colors.line,
    borderRadius: radius.md,
  },
  big: { width: '48%' },
  done: { backgroundColor: colors.mint, borderColor: colors.mintDeep },
  today: { backgroundColor: colors.butter, borderColor: colors.ink },
  day: { fontFamily: fonts.display, fontSize: 12 },
  tick: { fontFamily: fonts.displayBold, fontSize: 20, color: colors.pos },
  rewards: { flexDirection: 'row', gap: 6 },
  reward: { flexDirection: 'row', alignItems: 'center' },
  icon: { width: 20, height: 20 },
  n: { fontFamily: fonts.display, fontSize: 13 },
})
