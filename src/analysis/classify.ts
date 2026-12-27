import type { EngineMove, EvalScore } from '../engine/engine'

export type MoveLabel = 'En iyi' | 'İyi' | 'Hatalı' | 'Hata' | 'Büyük hata'

export type BadgeTone = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'

export const MOVE_LABELS: readonly MoveLabel[] = [
  'En iyi',
  'İyi',
  'Hatalı',
  'Hata',
  'Büyük hata',
]

/** Maps a Turkish move classification label to its chess badge symbol and flat color tone. */
export function moveLabelBadge(label: MoveLabel): {
  symbol: string
  tone: BadgeTone
} {
  switch (label) {
    case 'En iyi':
      return { symbol: '!!', tone: 'best' }
    case 'İyi':
      return { symbol: '!', tone: 'good' }
    case 'Hatalı':
      return { symbol: '?!', tone: 'inaccuracy' }
    case 'Hata':
      return { symbol: '?', tone: 'mistake' }
    case 'Büyük hata':
      return { symbol: '??', tone: 'blunder' }
  }
}

/** Returns the flat semi-transparent square tint for a move badge tone. */
export function badgeToneSquareTint(tone: BadgeTone): string {
  switch (tone) {
    case 'best':
      return 'rgba(92, 154, 66, 0.45)'
    case 'good':
      return 'rgba(118, 150, 86, 0.42)'
    case 'inaccuracy':
      return 'rgba(196, 154, 58, 0.48)'
    case 'mistake':
      return 'rgba(208, 122, 50, 0.5)'
    case 'blunder':
      return 'rgba(224, 90, 79, 0.55)'
  }
}

/** Returns true when a move label warrants showing a better alternative. */
export function isSuboptimalLabel(label: MoveLabel): boolean {
  return label === 'Hatalı' || label === 'Hata' || label === 'Büyük hata'
}

/** Converts a White-perspective evaluation score into White's expected win probability [0, 1]. */
export function scoreToWhiteWinProb(score: EvalScore): number {
  if (score.type === 'checkmate') {
    return score.winner === 'w' ? 1 : 0
  }
  if (score.type === 'mate') {
    if (score.value > 0) return 1
    if (score.value < 0) return 0
    return 0.5
  }
  return 1 / (1 + Math.exp(-0.00368208 * score.value))
}

function movesEqual(a: EngineMove, b: EngineMove): boolean {
  return (
    a.from === b.from &&
    a.to === b.to &&
    (a.promotion ?? undefined) === (b.promotion ?? undefined)
  )
}

/** Classifies a played move in Turkish based on best-move match and win-probability loss. */
export function classifyMove(args: {
  mover: 'w' | 'b'
  played: EngineMove
  bestMove: EngineMove | null
  scoreBefore: EvalScore
  scoreAfter: EvalScore
}): MoveLabel {
  const { mover, played, bestMove, scoreBefore, scoreAfter } = args
  if (bestMove && movesEqual(played, bestMove)) {
    return 'En iyi'
  }

  const wpBefore = scoreToWhiteWinProb(scoreBefore)
  const wpAfter = scoreToWhiteWinProb(scoreAfter)
  const moverWpBefore = mover === 'w' ? wpBefore : 1 - wpBefore
  const moverWpAfter = mover === 'w' ? wpAfter : 1 - wpAfter
  const wpLoss = Math.max(0, moverWpBefore - moverWpAfter)

  if (wpLoss <= 0.02) return 'En iyi'
  if (wpLoss <= 0.06) return 'İyi'
  if (wpLoss <= 0.12) return 'Hatalı'
  if (wpLoss <= 0.2) return 'Hata'
  return 'Büyük hata'
}
