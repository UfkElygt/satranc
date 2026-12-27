import { LESSONS } from './lessons'
import type { LearnProgress } from './types'

export type { LearnProgress } from './types'

export const LEARN_STORAGE_KEY = 'satranc.ogren'

const KNOWN_LESSON_IDS = new Set<string>(LESSONS.map((lesson) => lesson.id))

function sanitizeCompletedIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const result: string[] = []
  for (const item of raw) {
    if (
      typeof item === 'string' &&
      KNOWN_LESSON_IDS.has(item) &&
      !seen.has(item)
    ) {
      seen.add(item)
      result.push(item)
    }
  }
  return result
}

function normalizeProgress(raw: unknown): LearnProgress {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { completedIds: [] }
  }
  const record = raw as Record<string, unknown>
  return {
    completedIds: sanitizeCompletedIds(record.completedIds),
  }
}

function resolveStorage(storage?: Storage): Storage | null {
  if (storage) return storage
  try {
    return typeof globalThis.localStorage !== 'undefined'
      ? globalThis.localStorage
      : null
  } catch {
    return null
  }
}

/**
 * Loads lesson completion progress from Storage, falling back cleanly on
 * missing, corrupt, unknown, or inaccessible storage.
 */
export function loadLearnProgress(storage?: Storage): LearnProgress {
  const target = resolveStorage(storage)
  if (!target) return { completedIds: [] }
  try {
    const raw = target.getItem(LEARN_STORAGE_KEY)
    if (!raw) return { completedIds: [] }
    return normalizeProgress(JSON.parse(raw))
  } catch {
    return { completedIds: [] }
  }
}

/**
 * Persists sanitized lesson progress to Storage, swallowing quota/access errors.
 */
export function saveLearnProgress(
  storage: Storage,
  progress: LearnProgress,
): void {
  const clean: LearnProgress = {
    completedIds: sanitizeCompletedIds(progress.completedIds),
  }
  try {
    storage.setItem(LEARN_STORAGE_KEY, JSON.stringify(clean))
  } catch {
    // Ignore storage quota / access errors so UI stays responsive.
  }
}

/**
 * Immutably marks a known lesson ID as completed without creating duplicates.
 */
export function markLessonCompleted(
  progress: LearnProgress,
  lessonId: string,
): LearnProgress {
  if (!KNOWN_LESSON_IDS.has(lessonId)) return progress
  if (progress.completedIds.includes(lessonId)) return progress
  return {
    completedIds: [...progress.completedIds, lessonId],
  }
}
