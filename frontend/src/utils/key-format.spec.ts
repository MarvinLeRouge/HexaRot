import { describe, it, expect } from 'vitest'
import { isValidKeyFormat, normalizeKeyInput } from './key-format'
import { MALFORMED_KEY } from '../__fixtures__/frontend.fixtures'

describe('isValidKeyFormat', () => {
  it.each([
    ['HR1·a1b2'],
    ['HR1·0000'],
    ['HR1·A1B2'],
    ['HR2·0ZL3ID'],
    ['HR2·0123456789ABCDEF'],
    ['HR3·1Z670L'],
    ['HR3·0123456789ABCDEFG'],
  ])('accepts a well-formed key: %s', (key) => {
    expect(isValidKeyFormat(key)).toBe(true)
  })

  it.each([
    ['the fixture MALFORMED_KEY', MALFORMED_KEY],
    ['missing the separator', 'HR1a1b2'],
    ['wrong prefix', 'XX1·a1b2'],
    ['payload too short', 'HR1·a1b'],
    ['payload too long', 'HR1·a1b23'],
    ['an unknown version', 'HR9·zzzz'],
    ['a V2 payload too short', 'HR2·a1b2'],
    ['a V2 payload too long', 'HR2·0123456789ABCDEFG'],
    ['a V3 payload too short', 'HR3·a1b2c'],
    ['a V3 payload too long', 'HR3·0123456789ABCDEFGH'],
    ['empty string', ''],
  ])('rejects %s', (_label, key) => {
    expect(isValidKeyFormat(key)).toBe(false)
  })

  it.each([
    ['lowercase prefix', 'hr1·a1b2'],
    ['a period instead of the middle dot', 'HR1.a1b2'],
    ['a hyphen instead of the middle dot', 'HR1-a1b2'],
    ['an underscore instead of the middle dot', 'HR1_a1b2'],
    ['a space instead of the middle dot', 'HR1 a1b2'],
  ])('tolerates %s as a near-miss of the canonical shape', (_label, key) => {
    expect(isValidKeyFormat(key)).toBe(true)
  })
})

describe('normalizeKeyInput', () => {
  it.each([
    ['hr1·a1b2', 'HR1·a1b2'],
    ['HR1.a1b2', 'HR1·a1b2'],
    ['HR1-a1b2', 'HR1·a1b2'],
    ['HR1_a1b2', 'HR1·a1b2'],
    ['HR1 a1b2', 'HR1·a1b2'],
    [' HR1·a1b2 ', 'HR1·a1b2'],
    ['HR1·a1b2', 'HR1·a1b2'],
    ['HR1·A1B2 · Medium', 'HR1·A1B2'],
    ['HR1·A1B2 · Petite', 'HR1·A1B2'],
    ['hr2.0zl3id', 'HR2·0zl3id'],
    ['hr3.0123456789abcdefg', 'HR3·0123456789abcdefg'],
  ])('rewrites %s to the canonical form %s', (input, expected) => {
    expect(normalizeKeyInput(input)).toBe(expected)
  })

  it('keeps an unknown suffix, so it still fails validation', () => {
    expect(isValidKeyFormat('HR1·A1B2 · not a size')).toBe(false)
  })

  it('leaves genuinely malformed input untouched', () => {
    expect(normalizeKeyInput(MALFORMED_KEY)).toBe(MALFORMED_KEY)
  })
})
