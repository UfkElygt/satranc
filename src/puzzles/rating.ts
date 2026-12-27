export type RatingOutcome = 'solved' | 'failed' | 'hinted'

const K_FACTOR = 32
const MIN_RATING = 100
const MAX_RATING = 3000

/**
 * Updates the player's puzzle Elo rating for a solved, failed, or hinted puzzle.
 * Hinted solves never increase the player's rating.
 */
export function updateRating(
  player: number,
  puzzle: number,
  outcome: RatingOutcome,
): number {
  const expected = 1 / (1 + 10 ** ((puzzle - player) / 400))

  let next: number
  if (outcome === 'solved') {
    next = player + K_FACTOR * (1 - expected)
  } else if (outcome === 'failed') {
    next = player + K_FACTOR * (0 - expected)
  } else {
    const drawElo = player + K_FACTOR * (0.5 - expected)
    next = Math.min(player, drawElo)
  }

  return Math.max(MIN_RATING, Math.min(MAX_RATING, Math.round(next)))
}
