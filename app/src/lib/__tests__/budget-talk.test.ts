import { describe, expect, it } from '@jest/globals'

import { budgetMood, moneyLines } from '../budget-talk'

const overall = (spent: number) => ({ category_id: null, category_name: null, amount_cents: 100000, spent_cents: spent })
const coffee = (spent: number) => ({ category_id: 'c1', category_name: 'Coffee', amount_cents: 5000, spent_cents: spent })

describe('budgetMood', () => {
  it('follows the overall budget: happy, worried from 80%, glum when over', () => {
    expect(budgetMood([overall(50000)]).mood).toBe('happy')
    expect(budgetMood([overall(80000)]).mood).toBe('worried')
    expect(budgetMood([overall(100001), coffee(0)]).mood).toBe('glum')
  })

  it('uses the worst category when there is no overall budget', () => {
    expect(budgetMood([coffee(4500)])).toEqual({ mood: 'worried', used: null })
    expect(budgetMood([]).mood).toBe('happy')
  })
})

describe('moneyLines', () => {
  it('puts the most urgent budget first, with real numbers', () => {
    const lines = moneyLines([overall(30000), coffee(6000)])
    expect(lines[0]).toMatch(/^Coffee budget is \$10\.00 over/)
    expect(lines[1]).toMatch(/\$700\.00 left \(70%\)/)
  })

  it('suggests setting a budget when there is none', () => {
    expect(moneyLines([])[0]).toMatch(/Set a monthly budget/)
  })
})
