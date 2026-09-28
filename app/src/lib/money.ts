// Money helpers. Amounts are whole cents everywhere so totals never drift.

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export { MONTHS }

/** $1,234.56 (or −$/+$ with sign). */
export function formatCents(cents: number, { sign = false }: { sign?: boolean } = {}) {
  const abs = Math.abs(cents)
  const body = `$${Math.floor(abs / 100).toLocaleString('en-US')}.${String(abs % 100).padStart(2, '0')}`
  if (!sign) return body
  return `${cents < 0 ? '−' : '+'}${body}`
}

/** "12.5" → 1250, "0.07" → 7, "" → 0. Extra decimals are cut, not rounded. */
export function parseCents(text: string): number {
  const [whole = '', frac = ''] = text.split('.')
  const dollars = parseInt(whole || '0', 10) || 0
  const cents = parseInt((frac + '00').slice(0, 2), 10) || 0
  return dollars * 100 + cents
}

/** Keypad input like "12.5+3-1" → cents, evaluated left to right. */
export function evalCents(expr: string): number {
  const parts = expr.match(/[+-]?[^+-]+/g)
  if (!parts) return 0
  return parts.reduce((sum, p) => (p.startsWith('-') ? sum - parseCents(p.slice(1)) : sum + parseCents(p.replace('+', ''))), 0)
}

/** Cents → keypad text ("1250" → "12.5", 700 → "7"). */
export function centsToInput(cents: number): string {
  const whole = Math.floor(cents / 100)
  const frac = cents % 100
  if (!frac) return String(whole)
  return `${whole}.${String(frac).padStart(2, '0').replace(/0$/, '')}`
}

/** Next keypad text after pressing a digit, dot or operator (null = ignore the press). */
export function pressKey(expr: string, key: string): string | null {
  const last = expr.slice(-1)
  const current = expr.split(/[+-]/).pop() ?? ''
  if (key === '+' || key === '-') {
    if (expr === '' || /[+-]/.test(last)) return null
    return expr + key
  }
  if (key === '.') {
    if (current.includes('.')) return null
    return expr + (current === '' ? '0.' : '.')
  }
  if (current.includes('.') && current.split('.')[1].length >= 2) return null
  if (current === '0' && key === '0') return null
  if (expr.length > 14) return null
  return (current === '0' ? expr.slice(0, -1) : expr) + key
}
