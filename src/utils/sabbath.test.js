import { describe, it, expect } from 'vitest'
import { isSabbath, sabbathSort } from './sabbath'

describe('isSabbath', () => {
  it('is true on a Sunday', () => {
    expect(isSabbath(new Date(2026, 7, 16))).toBe(true) // Sun Aug 16 2026
  })

  it('is false on a Saturday', () => {
    expect(isSabbath(new Date(2026, 7, 15))).toBe(false)
  })
})

describe('sabbathSort', () => {
  const q = (id, category) => ({ id, category })

  it('floats faith first, then relationships, then the rest in original order', () => {
    const sorted = sabbathSort([
      q(1, 'money'),
      q(2, 'relationships'),
      q(3, 'household'),
      q(4, 'faith'),
      q(5, 'health'),
    ])
    expect(sorted.map(x => x.id)).toEqual([4, 2, 1, 3, 5])
  })

  it('keeps relative order within each group (stable)', () => {
    const sorted = sabbathSort([q(1, 'faith'), q(2, 'money'), q(3, 'faith'), q(4, 'money')])
    expect(sorted.map(x => x.id)).toEqual([1, 3, 2, 4])
  })

  it('does not mutate the input array', () => {
    const input = [q(1, 'money'), q(2, 'faith')]
    sabbathSort(input)
    expect(input.map(x => x.id)).toEqual([1, 2])
  })
})
