import type { SQLiteDatabase } from 'expo-sqlite'

// The welcome a new player sees once (components/onboarding.tsx).

/** Has this phone still to see the welcome? Players who already have entries never do. */
export async function needsOnboarding(db: SQLiteDatabase) {
  if (await db.getFirstAsync("select 1 from meta where key = 'onboarded'")) return false
  if (!(await db.getFirstAsync('select 1 from entries limit 1'))) return true
  await finishOnboarding(db)
  return false
}

export async function finishOnboarding(db: SQLiteDatabase) {
  await db.runAsync("insert or replace into meta (key, value) values ('onboarded', '1')")
}
