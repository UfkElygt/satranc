import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  computeWhiteFillPercent,
  EvalBar,
  formatEvalScore,
} from './EvalBar'

describe('formatEvalScore', () => {
  it('formats centipawn, mate, and checkmate scores', () => {
    expect(formatEvalScore({ type: 'cp', value: 150 })).toBe('+1.5')
    expect(formatEvalScore({ type: 'cp', value: 140 })).toBe('+1.4')
    expect(formatEvalScore({ type: 'cp', value: -50 })).toBe('-0.5')
    expect(formatEvalScore({ type: 'cp', value: -80 })).toBe('-0.8')
    expect(formatEvalScore({ type: 'cp', value: 0 })).toBe('0.0')
    expect(formatEvalScore({ type: 'cp', value: -3 })).toBe('0.0')
    expect(formatEvalScore({ type: 'cp', value: 4 })).toBe('0.0')
    expect(formatEvalScore({ type: 'mate', value: 2 })).toBe('M2')
    expect(formatEvalScore({ type: 'mate', value: -3 })).toBe('-M3')
    expect(formatEvalScore({ type: 'checkmate', winner: 'w' })).toBe('1-0')
    expect(formatEvalScore({ type: 'checkmate', winner: 'b' })).toBe('0-1')
  })
})

describe('computeWhiteFillPercent', () => {
  it('computes clamped cp percentages and fixed mate/checkmate percentages', () => {
    expect(computeWhiteFillPercent({ type: 'cp', value: 0 })).toBe(50)
    expect(computeWhiteFillPercent({ type: 'cp', value: 150 })).toBeGreaterThan(
      50,
    )
    expect(computeWhiteFillPercent({ type: 'cp', value: -50 })).toBeLessThan(50)
    expect(computeWhiteFillPercent({ type: 'cp', value: 5000 })).toBe(95)
    expect(computeWhiteFillPercent({ type: 'cp', value: -5000 })).toBe(5)
    expect(computeWhiteFillPercent({ type: 'mate', value: 2 })).toBe(98)
    expect(computeWhiteFillPercent({ type: 'mate', value: -3 })).toBe(2)
    expect(computeWhiteFillPercent({ type: 'checkmate', winner: 'w' })).toBe(
      100,
    )
    expect(computeWhiteFillPercent({ type: 'checkmate', winner: 'b' })).toBe(0)
  })
})

describe('EvalBar', () => {
  it('renders formatted score labels and white fill height % across score types', () => {
    const { rerender } = render(
      <EvalBar score={{ type: 'cp', value: 150 }} orientation="white" />,
    )

    const bar = screen.getByRole('region', { name: 'Değerlendirme çubuğu' })
    expect(bar).toHaveTextContent('+1.5')
    const whiteFill = screen.getByTestId('eval-bar-white')
    expect(Number.parseFloat(whiteFill.style.height)).toBeCloseTo(
      computeWhiteFillPercent({ type: 'cp', value: 150 }),
      1,
    )
    expect(whiteFill).not.toHaveClass('eval-bar-white--top')

    rerender(<EvalBar score={{ type: 'cp', value: -50 }} />)
    expect(bar).toHaveTextContent('-0.5')
    expect(Number.parseFloat(whiteFill.style.height)).toBeCloseTo(
      computeWhiteFillPercent({ type: 'cp', value: -50 }),
      1,
    )

    rerender(<EvalBar score={{ type: 'mate', value: 2 }} />)
    expect(bar).toHaveTextContent('M2')
    expect(whiteFill.style.height).toBe('98%')

    rerender(<EvalBar score={{ type: 'mate', value: -3 }} />)
    expect(bar).toHaveTextContent('-M3')
    expect(whiteFill.style.height).toBe('2%')

    rerender(<EvalBar score={{ type: 'checkmate', winner: 'w' }} />)
    expect(bar).toHaveTextContent('1-0')
    expect(whiteFill.style.height).toBe('100%')

    rerender(
      <EvalBar
        score={{ type: 'checkmate', winner: 'b' }}
        orientation="black"
      />,
    )
    expect(bar).toHaveTextContent('0-1')
    expect(whiteFill.style.height).toBe('0%')
    expect(whiteFill).toHaveClass('eval-bar-white--top')
  })
})
