import type { SQLiteDatabase } from 'expo-sqlite'

import { MAX_DAILY_VISITS } from '@/lib/pups'

// The first three expense categories logged today each pay 🦴 5 and make the
// yard pups cheer. The server pays the Biscuits (claim_visits) using the same rule.

export type VisitCategory = { category_id: string; name: string; icon: string; tint: string }

/** Today's visits in arrival order: one per category, the first three categories logged. */
export function todaysVisits(db: SQLiteDatabase, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return db.getAllAsync<VisitCategory>(
    `select e.category_id, c.name, c.icon, c.tint
     from entries e join categories c on c.id = e.category_id
     where e.type = 'expense' and e.deleted_at is null and e.occurred_at >= ? and e.occurred_at < ?
     group by e.category_id
     order by min(e.created_at)
     limit ${MAX_DAILY_VISITS}`,
    start.toISOString(),
    end.toISOString(),
  )
}
