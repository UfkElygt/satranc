import type { Puzzle } from './types'

const RATING_WINDOW = 150

export type PickPuzzleArgs = {
  puzzles: Puzzle[]
  rating: number
  theme: string
  excludeIds: Set<string>
  random?: () => number
}

/**
 * Picks a puzzle matching the theme and near the player's rating.
 * Recycles excluded puzzles when all matching ones have been seen,
 * and falls back to the closest-rated candidate if none fall within ±150.
 */
export function pickPuzzle({
  puzzles,
  rating,
  theme,
  excludeIds,
  random = Math.random,
}: PickPuzzleArgs): Puzzle | null {
  const byTheme =
    theme === 'all' ? puzzles : puzzles.filter((p) => p.themes.includes(theme))

  if (byTheme.length === 0) {
    return null
  }

  const unexcluded = byTheme.filter((p) => !excludeIds.has(p.id))
  const candidates = unexcluded.length > 0 ? unexcluded : byTheme

  const inWindow = candidates.filter(
    (p) => Math.abs(rating - p.rating) <= RATING_WINDOW,
  )
  if (inWindow.length > 0) {
    const idx = Math.min(
      Math.floor(random() * inWindow.length),
      inWindow.length - 1,
    )
    return inWindow[idx]
  }

  let closest = candidates[0]
  let bestDiff = Math.abs(rating - closest.rating)
  for (let i = 1; i < candidates.length; i += 1) {
    const diff = Math.abs(rating - candidates[i].rating)
    if (diff < bestDiff) {
      bestDiff = diff
      closest = candidates[i]
    }
  }
  return closest
}
