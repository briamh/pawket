import { formatCents } from './money'

// Pups react to this month's budget: happy while it's fine, worried from 80%,
// glum once it's over. They also mention real numbers when tapped.

export type Mood = 'happy' | 'worried' | 'glum'
type BudgetLine = { category_id: string | null; category_name: string | null; amount_cents: number; spent_cents: number }

// Same thresholds as budgetState in db/money.ts (kept here so this stays free of database code).
const moodOf = (b: BudgetLine): Mood => (b.spent_cents > b.amount_cents ? 'glum' : b.spent_cents >= b.amount_cents * 0.8 ? 'worried' : 'happy')
const RANK: Record<Mood, number> = { happy: 0, worried: 1, glum: 2 }

/**
 * The yard's mood: the overall budget if there is one, else the worst category
 * budget. `left` is what's left of the overall budget (negative when over),
 * the same figure the Ledger shows.
 */
export function budgetMood(budgets: BudgetLine[]): { mood: Mood; left: number | null } {
  const overall = budgets.find((b) => !b.category_id)
  if (overall) return { mood: moodOf(overall), left: overall.amount_cents - overall.spent_cents }
  const worst = budgets.map(moodOf).sort((a, b) => RANK[b] - RANK[a])[0]
  return { mood: worst ?? 'happy', left: null }
}

/** Things a pup can say about this month's money, most urgent first. */
export function moneyLines(budgets: BudgetLine[]): string[] {
  if (!budgets.length) return ['Set a monthly budget (Me → Budgets) and I’ll keep an eye on it for you!']
  return budgets
    .map((b) => {
      const left = b.amount_cents - b.spent_cents
      const pct = Math.round((left / b.amount_cents) * 100)
      const name = b.category_name ? `${b.category_name} budget` : 'This month’s budget'
      const line =
        left < 0
          ? `${name} is ${formatCents(-left)} over. Tomorrow’s a fresh start — we can do it!`
          : pct <= 20
            ? `${name}: only ${formatCents(left)} left (${pct}%). Maybe skip one treat?`
            : `${name}: ${formatCents(left)} left (${pct}%). Doing great!`
      return { line, urgency: left < 0 ? 2 : pct <= 20 ? 1 : 0 }
    })
    .sort((a, b) => b.urgency - a.urgency)
    .map((l) => l.line)
}
