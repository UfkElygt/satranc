import { describe, expect, it } from 'vitest'
import { updateRating } from './rating'

describe('updateRating', () => {
  it('gains more rating when solving a higher-rated puzzle than an equal-rated one', () => {
    const equalGain = updateRating(800, 800, 'solved') - 800
    const higherGain = updateRating(800, 1200, 'solved') - 800

    expect(equalGain).toBe(16)
    expect(higherGain).toBeGreaterThan(equalGain)
  })

  it('loses rating on failed outcome', () => {
    expect(updateRating(800, 800, 'failed')).toBe(784)
    expect(updateRating(800, 1200, 'failed')).toBeLessThan(800)
  })

  it('never increases rating when hinted', () => {
    expect(updateRating(800, 1600, 'hinted')).toBe(800)
    expect(updateRating(800, 800, 'hinted')).toBe(800)
    expect(updateRating(1200, 800, 'hinted')).toBeLessThan(1200)
  })

  it('clamps rating between 100 and 3000', () => {
    expect(updateRating(100, 100, 'failed')).toBe(100)
    expect(updateRating(105, 105, 'failed')).toBe(100)
    expect(updateRating(3000, 3000, 'solved')).toBe(3000)
    expect(updateRating(2995, 3000, 'solved')).toBe(3000)
  })
})
