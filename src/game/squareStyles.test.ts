import { describe, expect, it } from 'vitest'
import { squareStyles } from './squareStyles'

const HIGHLIGHT = 'rgba(255,255,51,0.5)'

describe('squareStyles', () => {
  it('colors selected square with highlightColor and shows target dots when showDots is true', () => {
    const styles = squareStyles({
      selected: 'e2',
      targets: ['e3', 'e4'],
      lastMove: null,
      checkSquare: null,
      highlightColor: HIGHLIGHT,
      showDots: true,
    })

    expect(styles.e2).toEqual({ background: HIGHLIGHT })
    expect(styles.e4).toEqual({
      background: 'radial-gradient(circle, rgba(0,0,0,.2) 22%, transparent 23%)',
    })
  })

  it('omits target dots and capture rings when showDots is false', () => {
    const styles = squareStyles({
      selected: 'e2',
      targets: ['e3', 'e4'],
      captureTargets: ['d3'],
      lastMove: null,
      checkSquare: null,
      highlightColor: HIGHLIGHT,
      showDots: false,
    })

    expect(styles.e2).toEqual({ background: HIGHLIGHT })
    expect(styles.e4).toBeUndefined()
    expect(styles.d3).toBeUndefined()
  })

  it('colors both lastMove squares with highlightColor', () => {
    const styles = squareStyles({
      selected: null,
      targets: [],
      lastMove: { from: 'e2', to: 'e4' },
      checkSquare: null,
      highlightColor: HIGHLIGHT,
      showDots: true,
    })

    expect(styles.e2).toEqual({ background: HIGHLIGHT })
    expect(styles.e4).toEqual({ background: HIGHLIGHT })
  })

  it('renders a ring on captureTargets and a red tint on checkSquare', () => {
    const styles = squareStyles({
      selected: 'e4',
      targets: ['e5', 'd5'],
      captureTargets: ['d5'],
      lastMove: null,
      checkSquare: 'e8',
      highlightColor: HIGHLIGHT,
      showDots: true,
    })

    expect(styles.e5?.background).toContain('22%')
    expect(styles.d5?.background).toContain('radial-gradient')
    expect(styles.d5?.background).not.toEqual(styles.e5?.background)
    expect(styles.e8?.background).toBeTruthy()
  })

  it('colors hintSquare with highlightColor when provided', () => {
    const styles = squareStyles({
      selected: null,
      targets: [],
      lastMove: null,
      checkSquare: null,
      hintSquare: 'c7',
      highlightColor: HIGHLIGHT,
      showDots: true,
    })

    expect(styles.c7).toEqual({ background: HIGHLIGHT })
  })

  it('uses lastMoveColor for lastMove squares while keeping selected and hintSquare on highlightColor', () => {
    const MOVE_TINT = 'rgba(224, 90, 79, 0.55)'
    const styles = squareStyles({
      selected: 'g1',
      targets: [],
      lastMove: { from: 'e2', to: 'e4' },
      lastMoveColor: MOVE_TINT,
      checkSquare: null,
      hintSquare: 'c7',
      highlightColor: HIGHLIGHT,
      showDots: false,
    })

    expect(styles.e2).toEqual({ background: MOVE_TINT })
    expect(styles.e4).toEqual({ background: MOVE_TINT })
    expect(styles.g1).toEqual({ background: HIGHLIGHT })
    expect(styles.c7).toEqual({ background: HIGHLIGHT })
  })
})
