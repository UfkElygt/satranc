import { scoreToWhiteWinProb } from '../analysis/classify'
import type { EvalScore } from '../engine/engine'

export type EvalBarProps = {
  score: EvalScore
  orientation?: 'white' | 'black'
}

/* oxlint-disable-next-line react/only-export-components */
export function formatEvalScore(score: EvalScore): string {
  if (score.type === 'checkmate') {
    return score.winner === 'w' ? '1-0' : '0-1'
  }
  if (score.type === 'mate') {
    return score.value >= 0 ? `M${score.value}` : `-M${Math.abs(score.value)}`
  }
  const fixed = (score.value / 100).toFixed(1)
  if (fixed === '0.0' || fixed === '-0.0') {
    return '0.0'
  }
  if (score.value > 0) {
    return `+${fixed}`
  }
  return fixed
}

/* oxlint-disable-next-line react/only-export-components */
export function computeWhiteFillPercent(score: EvalScore): number {
  if (score.type === 'checkmate') {
    return score.winner === 'w' ? 100 : 0
  }
  if (score.type === 'mate') {
    if (score.value > 0) return 98
    if (score.value < 0) return 2
    return 50
  }
  const raw = scoreToWhiteWinProb(score) * 100
  const clamped = Math.min(95, Math.max(5, raw))
  return Math.round(clamped * 10) / 10
}

export function EvalBar({ score, orientation = 'white' }: EvalBarProps) {
  const formatted = formatEvalScore(score)
  const whitePercent = computeWhiteFillPercent(score)
  const whiteAheadOrEqual = whitePercent >= 50

  // Place score text on whichever side occupies >= 50% of the bar for guaranteed contrast.
  const placeAtBottom =
    orientation === 'white' ? whiteAheadOrEqual : !whiteAheadOrEqual
  const scoreClass = [
    'eval-bar-score',
    placeAtBottom ? 'eval-bar-score--bottom' : 'eval-bar-score--top',
    whiteAheadOrEqual
      ? 'eval-bar-score--on-white'
      : 'eval-bar-score--on-black',
  ].join(' ')

  return (
    <div
      className="eval-bar"
      role="region"
      aria-label="Değerlendirme çubuğu"
      data-orientation={orientation}
    >
      <div
        className={
          orientation === 'black'
            ? 'eval-bar-white eval-bar-white--top'
            : 'eval-bar-white'
        }
        data-testid="eval-bar-white"
        style={{ height: `${whitePercent}%` }}
      />
      <span className={scoreClass}>{formatted}</span>
    </div>
  )
}
