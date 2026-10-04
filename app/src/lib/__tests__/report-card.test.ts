import { describe, expect, it } from '@jest/globals'

import { gradeMonth } from '../report-card'

const month = { categoryBudgets: [], daysInMonth: 30 }

describe('gradeMonth', () => {
  it('gives an A for staying under budget and logging most days', () => {
    expect(gradeMonth({ ...month, spent: 80000, budget: 100000, daysLogged: 25 })).toBe('A')
  })
  it('budget weighs more than logging', () => {
    expect(gradeMonth({ ...month, spent: 120000, budget: 100000, daysLogged: 30 })).toBe('C')
    expect(gradeMonth({ ...month, spent: 50000, budget: 100000, daysLogged: 10 })).toBe('B')
  })
  it('uses category budgets when there is no overall one', () => {
    const cats = [{ spent: 4000, limit: 5000 }, { spent: 9000, limit: 5000 }]
    expect(gradeMonth({ ...month, spent: 0, budget: null, categoryBudgets: cats, daysLogged: 24 })).toBe('B')
  })
  it('grades on logging alone with no budgets', () => {
    expect(gradeMonth({ ...month, spent: 1, budget: null, daysLogged: 30 })).toBe('A')
    expect(gradeMonth({ ...month, spent: 1, budget: null, daysLogged: 3 })).toBe('D')
  })
})
