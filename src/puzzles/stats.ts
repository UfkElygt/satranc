import { THEME_FILTERS } from './themes'
import type { ThemeStat } from './types'

export type ThemeSummaryItem = {
  id: string
  label: string
  solved: number
  attempted: number
  accuracy: number
}

const TRACKED_THEMES = THEME_FILTERS.filter((theme) => theme.id !== 'all')
const TRACKED_THEME_IDS = new Set(TRACKED_THEMES.map((theme) => theme.id))

/**
 * Updates per-theme solved/attempted counts for known puzzle themes (excluding 'all').
 */
export function recordThemeResult(
  themeStats: Record<string, ThemeStat>,
  puzzleThemes: string[],
  solved: boolean,
): Record<string, ThemeStat> {
  const next: Record<string, ThemeStat> = {}
  for (const [id, stat] of Object.entries(themeStats)) {
    next[id] = { solved: stat.solved, attempted: stat.attempted }
  }

  for (const themeId of new Set(puzzleThemes)) {
    if (!TRACKED_THEME_IDS.has(themeId)) {
      continue
    }
    const prev = next[themeId] ?? { solved: 0, attempted: 0 }
    next[themeId] = {
      solved: prev.solved + (solved ? 1 : 0),
      attempted: prev.attempted + 1,
    }
  }

  return next
}

/**
 * Summarizes the player's top 3 strong themes and top 3 weak themes in Turkish.
 */
export function summarizeThemeStrengths(
  themeStats: Record<string, ThemeStat>,
): {
  strengths: ThemeSummaryItem[]
  weaknesses: ThemeSummaryItem[]
} {
  const items: ThemeSummaryItem[] = []

  for (const theme of TRACKED_THEMES) {
    const stat = themeStats[theme.id]
    if (!stat || stat.attempted <= 0) {
      continue
    }
    items.push({
      id: theme.id,
      label: theme.label,
      solved: stat.solved,
      attempted: stat.attempted,
      accuracy: stat.solved / stat.attempted,
    })
  }

  const hasMultiAttempt = items.some((item) => item.attempted >= 2)

  const strengths = items
    .filter((item) =>
      hasMultiAttempt
        ? item.attempted >= 2 && item.accuracy >= 0.7
        : item.solved >= 1 && item.accuracy >= 0.7,
    )
    .sort((a, b) => b.accuracy - a.accuracy || b.solved - a.solved)
    .slice(0, 3)

  const weaknesses = items
    .filter((item) => item.attempted >= 2 && item.accuracy < 0.6)
    .sort((a, b) => a.accuracy - b.accuracy || b.attempted - a.attempted)
    .slice(0, 3)

  return { strengths, weaknesses }
}
