export const money = (n, { sign = false } = {}) => {
  const s = Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  if (!sign) return `$${s}`
  return `${n < 0 ? '−' : '+'}$${s}`
}

export const sameDay = (a, b) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

export const isToday = (iso) => sameDay(new Date(iso), new Date())

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export const inMonth = (iso, y, m) => {
  const t = new Date(iso)
  return t.getFullYear() === y && t.getMonth() === m
}

export const totals = (list) =>
  list.reduce(
    (acc, t) => {
      if (t.type === 'expense') acc.spent += t.amount
      else acc.income += t.amount
      return acc
    },
    { spent: 0, income: 0 },
  )

export const dayKey = (iso) => {
  const t = new Date(iso)
  return `${t.getFullYear()}-${t.getMonth()}-${t.getDate()}`
}

// Evaluates keypad input like "12.5+3-1" left to right.
export const evalExpr = (s) => {
  const parts = s.match(/[+-]?[^+-]+/g)
  if (!parts) return 0
  return parts.reduce((sum, p) => sum + (parseFloat(p) || 0), 0)
}
