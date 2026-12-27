import type { PuzzleProgress } from './types'

export type { PuzzleProgress } from './types'

export const PUZZLE_STORAGE_KEY = 'satranc.bulmaca'
const MAX_SOLVED_IDS = 2000

export const DEFAULT_PROGRESS: PuzzleProgress = {
  rating: 800,
  solvedIds: [],
  streak: 0,
}

function cloneDefaultProgress(): PuzzleProgress {
  return {
    rating: DEFAULT_PROGRESS.rating,
    solvedIds: [],
    streak: DEFAULT_PROGRESS.streak,
  }
}

function normalizeProgress(raw: unknown): PuzzleProgress {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return cloneDefaultProgress()
  }

  const record = raw as Record<string, unknown>

  const rating =
    typeof record.rating === 'number' &&
    Number.isFinite(record.rating) &&
    record.rating >= 100 &&
    record.rating <= 3000
      ? Math.round(record.rating)
      : DEFAULT_PROGRESS.rating

  const solvedIds = Array.isArray(record.solvedIds)
    ? record.solvedIds
        .filter((id): id is string => typeof id === 'string')
        .slice(-MAX_SOLVED_IDS)
    : []

  const streak =
    typeof record.streak === 'number' &&
    Number.isFinite(record.streak) &&
    record.streak >= 0
      ? Math.floor(record.streak)
      : DEFAULT_PROGRESS.streak

  return { rating, solvedIds, streak }
}

/**
 * Loads puzzle progress from Storage, falling back safely on missing or corrupt data.
 */
export function loadProgress(storage: Storage): PuzzleProgress {
  try {
    const raw = storage.getItem(PUZZLE_STORAGE_KEY)
    if (!raw) return cloneDefaultProgress()
    return normalizeProgress(JSON.parse(raw))
  } catch {
    return cloneDefaultProgress()
  }
}

/**
 * Persists puzzle progress to Storage, capping solvedIds to the last 2000 entries.
 */
export function saveProgress(storage: Storage, progress: PuzzleProgress): void {
  const capped: PuzzleProgress = {
    rating: progress.rating,
    solvedIds: progress.solvedIds.slice(-MAX_SOLVED_IDS),
    streak: progress.streak,
  }
  try {
    storage.setItem(PUZZLE_STORAGE_KEY, JSON.stringify(capped))
  } catch {
    // Ignore storage quota / access errors so UI stays responsive.
  }
}
