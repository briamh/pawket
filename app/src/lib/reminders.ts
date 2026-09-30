import * as Notifications from 'expo-notifications'
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite'
import { useEffect, useState } from 'react'
import { AppState, Platform } from 'react-native'

import { reminderTimes, toDay, type Reminder } from './dates'
import { dogsForDay } from './pups'
import { useSession } from './session'
import { useYard } from './yard'

// Gentle reminders: at most one a day, only on days that haven't counted yet.
// Each time the app opens we schedule the next 7 days, so they stop by
// themselves after 7 quiet days. Local notifications only, phones only.

export type { Reminder }
const DEFAULT: Reminder = { on: true, minutes: 20 * 60 }
const CHANNEL = 'reminders'
const native = Platform.OS !== 'web'

const LINES = [
  (name: string) => `${name} saved you a spot 🐾`,
  (name: string) => `${name} is waiting in the yard 🦴`,
  (name: string) => `${name} wants to hear about your day 🐶`,
]

if (native) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  })
}

const listeners = new Set<() => void>()
const changed = () => listeners.forEach((l) => l())

export async function getReminder(db: SQLiteDatabase): Promise<Reminder> {
  const row = await db.getFirstAsync<{ value: string }>("select value from meta where key = 'reminder'")
  return row ? { ...DEFAULT, ...JSON.parse(row.value) } : DEFAULT
}

export async function setReminder(db: SQLiteDatabase, reminder: Reminder) {
  await db.runAsync("insert or replace into meta (key, value) values ('reminder', ?)", JSON.stringify(reminder))
  changed()
}

/** Ask for notification permission. Returns whether we may send them. */
export async function requestPermission() {
  if (!native) return false
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Daily reminder', importance: Notifications.AndroidImportance.DEFAULT })
  }
  const { granted } = await Notifications.requestPermissionsAsync()
  changed()
  return granted
}

/** 'granted', 'denied', or 'undetermined' (never asked). */
export const permissionStatus = async () => (native ? (await Notifications.getPermissionsAsync()).status : 'denied')
const hasPermission = async () => (await permissionStatus()) === 'granted'

/** Ask once, after the first pup visit, rather than at launch. */
export async function askOnce(db: SQLiteDatabase) {
  if (!native || (await db.getFirstAsync("select 1 from meta where key = 'reminder:asked'"))) return
  await db.runAsync("insert or replace into meta (key, value) values ('reminder:asked', '1')")
  await requestPermission()
}

async function schedule(times: Date[], dogName: (day: string) => string) {
  await Notifications.cancelAllScheduledNotificationsAsync()
  if (!times.length || !(await hasPermission())) return
  for (const at of times) {
    await Notifications.scheduleNotificationAsync({
      content: { title: LINES[at.getDate() % LINES.length](dogName(toDay(at))), body: 'Log today’s spending to keep your Paw Streak going.' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
    })
  }
}

// One schedule at a time, so a cancel never lands in the middle of another run.
let running = Promise.resolve()

/** Keeps the week's reminders up to date: on open, on resume, when today counts, and when the setting changes. */
export function useReminders() {
  const db = useSQLiteContext()
  const session = useSession()
  const yard = useYard()
  const userId = session.status === 'ready' ? session.session.user.id : null
  const counted = !!yard.today
  const unlockedKey = yard.unlocked.join(',')
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const bump = () => setVersion((v) => v + 1)
    listeners.add(bump)
    const sub = AppState.addEventListener('change', (s) => s === 'active' && bump())
    return () => {
      listeners.delete(bump)
      sub.remove()
    }
  }, [])

  useEffect(() => {
    if (!native || !userId) return
    const unlocked = unlockedKey.split(',')
    running = running
      .then(async () => schedule(reminderTimes(await getReminder(db), counted), (day) => dogsForDay(userId, day, unlocked)[0].name))
      .catch(() => {})
  }, [db, userId, counted, unlockedKey, version])
}
