import { describe, expect, it } from '@jest/globals'

import { centsToInput, evalCents, formatCents, parseCents, pressKey } from '../money'

describe('parseCents', () => {
  it('reads dollars and cents without floating point drift', () => {
    expect(parseCents('12.5')).toBe(1250)
    expect(parseCents('0.07')).toBe(7)
    expect(parseCents('19.99')).toBe(1999)
    expect(parseCents('')).toBe(0)
    expect(parseCents('3.')).toBe(300)
  })
})

describe('evalCents', () => {
  it('adds and subtracts left to right', () => {
    expect(evalCents('12.5+3-1')).toBe(1450)
    expect(evalCents('0.1+0.2')).toBe(30) // 0.30000000000000004 in floats
    expect(evalCents('5-7.25')).toBe(-225)
    expect(evalCents('')).toBe(0)
  })
})

describe('formatCents', () => {
  it('formats with thousands separators and signs', () => {
    expect(formatCents(123456)).toBe('$1,234.56')
    expect(formatCents(5)).toBe('$0.05')
    expect(formatCents(-2500, { sign: true })).toBe('−$25.00')
    expect(formatCents(2500, { sign: true })).toBe('+$25.00')
  })
})

describe('centsToInput', () => {
  it('turns stored amounts back into keypad text', () => {
    expect(centsToInput(1250)).toBe('12.5')
    expect(centsToInput(700)).toBe('7')
    expect(centsToInput(1205)).toBe('12.05')
  })
})

describe('pressKey', () => {
  it('builds valid keypad input', () => {
    expect(pressKey('', '+')).toBeNull()
    expect(pressKey('', '.')).toBe('0.')
    expect(pressKey('1.25', '9')).toBeNull()
    expect(pressKey('1.2', '.')).toBeNull()
    expect(pressKey('5+', '-')).toBeNull()
    expect(pressKey('0', '7')).toBe('7')
    expect(pressKey('12', '+')).toBe('12+')
  })
})
