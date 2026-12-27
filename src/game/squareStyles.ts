import type { CSSProperties } from 'react'

export type SquareStylesArgs = {
  selected: string | null
  targets: string[]
  captureTargets?: string[]
  lastMove: { from: string; to: string } | null
  lastMoveColor?: string
  checkSquare: string | null
  hintSquare?: string | null
  highlightColor: string
  showDots: boolean
}

const DOT_GRADIENT =
  'radial-gradient(circle, rgba(0,0,0,.2) 22%, transparent 23%)'
const CAPTURE_RING_GRADIENT =
  'radial-gradient(circle, transparent 55%, rgba(0,0,0,.2) 56%, rgba(0,0,0,.2) 72%, transparent 73%)'
const CHECK_BACKGROUND = 'rgba(235, 64, 52, 0.6)'

export function squareStyles({
  selected,
  targets,
  captureTargets = [],
  lastMove,
  lastMoveColor,
  checkSquare,
  hintSquare = null,
  highlightColor,
  showDots,
}: SquareStylesArgs): Record<string, CSSProperties> {
  const styles: Record<string, CSSProperties> = {}
  const moveBg = lastMoveColor ?? highlightColor

  if (lastMove) {
    styles[lastMove.from] = { background: moveBg }
    styles[lastMove.to] = { background: moveBg }
  }

  if (checkSquare) {
    styles[checkSquare] = { background: CHECK_BACKGROUND }
  }

  if (selected) {
    styles[selected] = { background: highlightColor }
  }

  if (hintSquare) {
    styles[hintSquare] = { background: highlightColor }
  }

  if (showDots) {
    const captureSet = new Set(captureTargets)
    const allTargets = new Set([...targets, ...captureTargets])

    for (const sq of allTargets) {
      const gradient = captureSet.has(sq) ? CAPTURE_RING_GRADIENT : DOT_GRADIENT
      const existing = styles[sq]?.background
      styles[sq] = {
        background:
          typeof existing === 'string' && existing.length > 0
            ? `${gradient}, ${existing}`
            : gradient,
      }
    }
  }

  return styles
}
