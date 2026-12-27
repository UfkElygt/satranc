import type { PuzzleProgress, ThemeStat } from './types'

export type { PuzzleProgress, ThemeStat } from './types'

export const PUZZLE_STORAGE_KEY = 'satranc.bulmaca'
const MAX_SOLVED_IDS = 2000
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

export const DEFAULT_PROGRESS: PuzzleProgress = {
  rating: 800,
  solvedIds: [],
  streak: 0,
  themeStats: {},
}

function cloneDefaultProgress(): PuzzleProgress {
  return {
    rating: DEFAULT_PROGRESS.rating,
    solvedIds: [],
    streak: DEFAULT_PROGRESS.streak,
    themeStats: {},
  }
}

function normalizeThemeStats(raw: unknown): Record<string, ThemeStat> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return {}
  }

  const result: Record<string, ThemeStat> = {}
  for (const [key, value] of Object.entries(raw)) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue
    }
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      continue
    }
    const entry = value as Record<string, unknown>
    if (
      typeof entry.attempted !== 'number' ||
      !Number.isFinite(entry.attempted) ||
      entry.attempted < 0 ||
      typeof entry.solved !== 'number' ||
      !Number.isFinite(entry.solved) ||
      entry.solved < 0
    ) {
      continue
    }
    const attempted = Math.floor(entry.attempted)
    const solved = Math.min(Math.floor(entry.solved), attempted)
    result[key] = { solved, attempted }
  }
  return result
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

  const themeStats = normalizeThemeStats(record.themeStats)

  return { rating, solvedIds, streak, themeStats }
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
    themeStats: normalizeThemeStats(progress.themeStats),
  }
  try {
    storage.setItem(PUZZLE_STORAGE_KEY, JSON.stringify(capped))
  } catch {
    // Ignore storage quota / access errors so UI stays responsive.
  }
}
