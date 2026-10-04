// The month-end report card: a gentle grade from how the month's budget went
// and how many days were logged. Pure, so it can be tested.

export type Grade = 'A' | 'B' | 'C' | 'D'

export type MonthFacts = {
  spent: number
  /** overall monthly budget, if one is set */
  budget: number | null
  /** category budgets: kept means spent ≤ limit */
  categoryBudgets: { spent: number; limit: number }[]
  daysLogged: number
  daysInMonth: number
}

// 0–3 points each.
const budgetPoints = (spent: number, limit: number) => {
  const r = spent / limit
  return r <= 0.9 ? 3 : r <= 1 ? 2.5 : r <= 1.1 ? 1 : 0
}
const habitPoints = (logged: number, days: number) => {
  const r = logged / days
  return r >= 0.8 ? 3 : r >= 0.5 ? 2 : r >= 0.25 ? 1 : 0
}

/** Budget counts twice as much as logging; with no budget at all, logging alone sets the grade. */
export function gradeMonth(f: MonthFacts): Grade {
  const budgets = f.budget != null ? [budgetPoints(f.spent, f.budget)] : f.categoryBudgets.map((b) => budgetPoints(b.spent, b.limit))
  const habit = habitPoints(f.daysLogged, f.daysInMonth)
  const score = budgets.length ? ((budgets.reduce((a, b) => a + b, 0) / budgets.length) * 2 + habit) / 3 : habit
  return score >= 2.5 ? 'A' : score >= 1.75 ? 'B' : score >= 1 ? 'C' : 'D'
}

export const GRADE_TITLE: Record<Grade, string> = {
  A: 'Top Dog!',
  B: 'Good Pup!',
  C: 'Getting there',
  D: 'Fresh start',
}

/** What the pup of the month says about it. */
export function gradeLine(grade: Grade, f: MonthFacts): string {
  const over = f.budget != null && f.spent > f.budget
  if (grade === 'A') return over ? 'So close to perfect! You logged like a champ.' : 'You stayed on budget and kept logging. Treats all round!'
  if (grade === 'B') return over ? 'Just a little over budget. We can sniff out the extra next month!' : 'Nice steady month! A few more logged days and it’s an A.'
  if (grade === 'C') return f.budget == null && !f.categoryBudgets.length ? 'Try setting a budget (Me → Budgets). I’ll help you keep it!' : 'Some bumpy days, but you showed up. Let’s go again!'
  return 'New month, new zoomies. Log a little each day and I’ll be right here.'
}
