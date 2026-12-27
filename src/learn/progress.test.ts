import { beforeEach, describe, expect, it } from 'vitest'
import { LESSONS } from './lessons'
import {
  LEARN_STORAGE_KEY,
  loadLearnProgress,
  markLessonCompleted,
  saveLearnProgress,
} from './progress'

describe('learn progress storage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('returns empty completedIds when storage is empty (explicit or default localStorage)', () => {
    expect(loadLearnProgress(localStorage)).toEqual({ completedIds: [] })
    expect(loadLearnProgress()).toEqual({ completedIds: [] })
  })

  it('round-trips valid completed lesson IDs under satranc.ogren', () => {
    const id0 = LESSONS[0].id
    const id1 = LESSONS[1].id
    saveLearnProgress(localStorage, { completedIds: [id0, id1] })

    expect(localStorage.getItem(LEARN_STORAGE_KEY)).not.toBeNull()
    expect(loadLearnProgress(localStorage)).toEqual({
      completedIds: [id0, id1],
    })
  })

  it('filters unknown IDs, non-strings, and deduplicates entries on load', () => {
    const id0 = LESSONS[0].id
    const id2 = LESSONS[2].id
    localStorage.setItem(
      LEARN_STORAGE_KEY,
      JSON.stringify({
        completedIds: [id0, 'unknown-id', 42, null, id0, id2, id2],
      }),
    )

    expect(loadLearnProgress(localStorage)).toEqual({
      completedIds: [id0, id2],
    })
  })

  it('falls back cleanly on corrupt JSON, wrong shapes, and throwing Storage', () => {
    for (const raw of ['{bad-json', 'null', '[]', '"hello"', '{"completedIds":"nope"}']) {
      localStorage.setItem(LEARN_STORAGE_KEY, raw)
      expect(loadLearnProgress(localStorage)).toEqual({ completedIds: [] })
    }

    const throwingStorage = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('quota')
      },
    } as unknown as Storage

    expect(loadLearnProgress(throwingStorage)).toEqual({ completedIds: [] })
    expect(() =>
      saveLearnProgress(throwingStorage, { completedIds: [LESSONS[0].id] }),
    ).not.toThrow()
  })

  it('markLessonCompleted adds known lesson immutably without duplicates', () => {
    const id0 = LESSONS[0].id
    const id1 = LESSONS[1].id
    const p0 = { completedIds: [] }

    const p1 = markLessonCompleted(p0, id0)
    expect(p1).toEqual({ completedIds: [id0] })
    expect(p0.completedIds).toEqual([])

    const p1Again = markLessonCompleted(p1, id0)
    expect(p1Again).toEqual({ completedIds: [id0] })

    const p2 = markLessonCompleted(p1, id1)
    expect(p2).toEqual({ completedIds: [id0, id1] })

    const pUnknown = markLessonCompleted(p2, 'unknown-id')
    expect(pUnknown).toEqual({ completedIds: [id0, id1] })
  })
})
