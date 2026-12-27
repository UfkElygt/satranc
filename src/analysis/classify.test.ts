import { describe, expect, it } from 'vitest'
import {
  badgeToneSquareTint,
  classifyMove,
  isSuboptimalLabel,
  MOVE_LABELS,
  moveLabelBadge,
  scoreToWhiteWinProb,
} from './classify'

describe('MOVE_LABELS, isSuboptimalLabel, and moveLabelBadge', () => {
  it('exposes the 5 Turkish labels in order', () => {
    expect(MOVE_LABELS).toEqual([
      'En iyi',
      'İyi',
      'Hatalı',
      'Hata',
      'Büyük hata',
    ])
  })

  it('marks only Hatalı, Hata, and Büyük hata as suboptimal', () => {
    expect(isSuboptimalLabel('En iyi')).toBe(false)
    expect(isSuboptimalLabel('İyi')).toBe(false)
    expect(isSuboptimalLabel('Hatalı')).toBe(true)
    expect(isSuboptimalLabel('Hata')).toBe(true)
    expect(isSuboptimalLabel('Büyük hata')).toBe(true)
  })

  it('maps each Turkish move label to its chess badge symbol and flat tone', () => {
    expect(moveLabelBadge('En iyi')).toEqual({ symbol: '!!', tone: 'best' })
    expect(moveLabelBadge('İyi')).toEqual({ symbol: '!', tone: 'good' })
    expect(moveLabelBadge('Hatalı')).toEqual({
      symbol: '?!',
      tone: 'inaccuracy',
    })
    expect(moveLabelBadge('Hata')).toEqual({ symbol: '?', tone: 'mistake' })
    expect(moveLabelBadge('Büyük hata')).toEqual({
      symbol: '??',
      tone: 'blunder',
    })
  })

  it('maps each BadgeTone to its exact semi-transparent square tint', () => {
    expect(badgeToneSquareTint('best')).toBe('rgba(92, 154, 66, 0.45)')
    expect(badgeToneSquareTint('good')).toBe('rgba(118, 150, 86, 0.42)')
    expect(badgeToneSquareTint('inaccuracy')).toBe('rgba(196, 154, 58, 0.48)')
    expect(badgeToneSquareTint('mistake')).toBe('rgba(208, 122, 50, 0.5)')
    expect(badgeToneSquareTint('blunder')).toBe('rgba(224, 90, 79, 0.55)')
  })
})

describe('scoreToWhiteWinProb', () => {
  it('maps cp 0 to 0.5 and applies logistic curve for non-zero cp', () => {
    expect(scoreToWhiteWinProb({ type: 'cp', value: 0 })).toBeCloseTo(0.5, 6)
    expect(scoreToWhiteWinProb({ type: 'cp', value: 150 })).toBeCloseTo(
      1 / (1 + Math.exp(-0.00368208 * 150)),
      6,
    )
    expect(scoreToWhiteWinProb({ type: 'cp', value: -150 })).toBeCloseTo(
      1 / (1 + Math.exp(0.00368208 * 150)),
      6,
    )
  })

  it('maps mate and checkmate scores to 1, 0, or 0.5', () => {
    expect(scoreToWhiteWinProb({ type: 'mate', value: 2 })).toBe(1)
    expect(scoreToWhiteWinProb({ type: 'mate', value: -3 })).toBe(0)
    expect(scoreToWhiteWinProb({ type: 'mate', value: 0 })).toBe(0.5)
    expect(scoreToWhiteWinProb({ type: 'checkmate', winner: 'w' })).toBe(1)
    expect(scoreToWhiteWinProb({ type: 'checkmate', winner: 'b' })).toBe(0)
  })
})

describe('classifyMove', () => {
  it('returns En iyi when played move matches bestMove exactly', () => {
    expect(
      classifyMove({
        mover: 'w',
        played: { from: 'e2', to: 'e4' },
        bestMove: { from: 'e2', to: 'e4' },
        scoreBefore: { type: 'cp', value: 30 },
        scoreAfter: { type: 'cp', value: -10 },
      }),
    ).toBe('En iyi')
  })

  it('distinguishes promotion piece when matching bestMove', () => {
    expect(
      classifyMove({
        mover: 'w',
        played: { from: 'e7', to: 'e8', promotion: 'r' },
        bestMove: { from: 'e7', to: 'e8', promotion: 'q' },
        scoreBefore: { type: 'cp', value: 800 },
        scoreAfter: { type: 'cp', value: 200 },
      }),
    ).toBe('Büyük hata')

    expect(
      classifyMove({
        mover: 'w',
        played: { from: 'e7', to: 'e8', promotion: 'q' },
        bestMove: { from: 'e7', to: 'e8', promotion: 'q' },
        scoreBefore: { type: 'cp', value: 800 },
        scoreAfter: { type: 'cp', value: 800 },
      }),
    ).toBe('En iyi')
  })

  it('classifies small win-prob loss (<= 0.06) as İyi', () => {
    expect(
      classifyMove({
        mover: 'w',
        played: { from: 'd2', to: 'd3' },
        bestMove: { from: 'e2', to: 'e4' },
        scoreBefore: { type: 'cp', value: 0 },
        scoreAfter: { type: 'cp', value: -45 },
      }),
    ).toBe('İyi')
  })

  it('classifies moderate win-prob loss (<= 0.12) as Hatalı', () => {
    expect(
      classifyMove({
        mover: 'w',
        played: { from: 'a2', to: 'a3' },
        bestMove: { from: 'e2', to: 'e4' },
        scoreBefore: { type: 'cp', value: 0 },
        scoreAfter: { type: 'cp', value: -100 },
      }),
    ).toBe('Hatalı')
  })

  it('classifies larger win-prob loss (<= 0.20) as Hata', () => {
    expect(
      classifyMove({
        mover: 'w',
        played: { from: 'f2', to: 'f3' },
        bestMove: { from: 'e2', to: 'e4' },
        scoreBefore: { type: 'cp', value: 0 },
        scoreAfter: { type: 'cp', value: -175 },
      }),
    ).toBe('Hata')
  })

  it('classifies hanging a piece (+30 to -300 for White and -30 to +300 for Black) as Büyük hata', () => {
    expect(
      classifyMove({
        mover: 'w',
        played: { from: 'd1', to: 'h5' },
        bestMove: { from: 'g1', to: 'f3' },
        scoreBefore: { type: 'cp', value: 30 },
        scoreAfter: { type: 'cp', value: -300 },
      }),
    ).toBe('Büyük hata')

    expect(
      classifyMove({
        mover: 'b',
        played: { from: 'd8', to: 'h4' },
        bestMove: { from: 'g8', to: 'f6' },
        scoreBefore: { type: 'cp', value: -30 },
        scoreAfter: { type: 'cp', value: 300 },
      }),
    ).toBe('Büyük hata')
  })

  it('handles missed forced mate naturally via win-prob curve', () => {
    expect(
      classifyMove({
        mover: 'w',
        played: { from: 'e1', to: 'e2' },
        bestMove: { from: 'd1', to: 'h5' },
        scoreBefore: { type: 'mate', value: 2 },
        scoreAfter: { type: 'cp', value: 150 },
      }),
    ).toBe('Büyük hata')

    expect(
      classifyMove({
        mover: 'w',
        played: { from: 'd1', to: 'd8' },
        bestMove: { from: 'd1', to: 'h5' },
        scoreBefore: { type: 'mate', value: 2 },
        scoreAfter: { type: 'cp', value: 900 },
      }),
    ).toBe('İyi')
  })

  it('classifies delivering checkmate as En iyi', () => {
    expect(
      classifyMove({
        mover: 'b',
        played: { from: 'd8', to: 'h4' },
        bestMove: null,
        scoreBefore: { type: 'mate', value: -1 },
        scoreAfter: { type: 'checkmate', winner: 'b' },
      }),
    ).toBe('En iyi')
  })
})
