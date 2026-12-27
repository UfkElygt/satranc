import { beforeEach, describe, expect, it } from 'vitest'
import { loadProgress, PUZZLE_STORAGE_KEY, saveProgress } from './progress'

describe('puzzle progress', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('returns defaults when empty', () => {
    expect(loadProgress(localStorage)).toEqual({
      rating: 800,
      solvedIds: [],
      streak: 0,
      themeStats: {},
    })
  })

  it('round-trips valid progress including themeStats under satranc.bulmaca', () => {
    const progress = {
      rating: 1125,
      solvedIds: ['p1', 'p2'],
      streak: 4,
      themeStats: {
        mateIn1: { solved: 3, attempted: 3 },
        fork: { solved: 1, attempted: 3 },
      },
    }
    saveProgress(localStorage, progress)
    expect(localStorage.getItem(PUZZLE_STORAGE_KEY)).not.toBeNull()
    expect(loadProgress(localStorage)).toEqual(progress)
  })

  it('migrates legacy saved JSON without themeStats to themeStats: {}', () => {
    localStorage.setItem(
      PUZZLE_STORAGE_KEY,
      JSON.stringify({
        rating: 1050,
        solvedIds: ['legacy-1'],
        streak: 2,
      }),
    )
    expect(loadProgress(localStorage)).toEqual({
      rating: 1050,
      solvedIds: ['legacy-1'],
      streak: 2,
      themeStats: {},
    })
  })

  it('sanitizes corrupt themeStats entries defensively', () => {
    localStorage.setItem(
      PUZZLE_STORAGE_KEY,
      JSON.stringify({
        rating: 900,
        solvedIds: [],
        streak: 1,
        themeStats: {
          mateIn1: { solved: 5, attempted: 3 },
          fork: { solved: -1, attempted: 2 },
          pin: 'bad',
          skewer: { solved: 1.9, attempted: 2.7 },
        },
      }),
    )
    expect(loadProgress(localStorage)).toEqual({
      rating: 900,
      solvedIds: [],
      streak: 1,
      themeStats: {
        mateIn1: { solved: 3, attempted: 3 },
        skewer: { solved: 1, attempted: 2 },
      },
    })
  })

  it('corrupt storage falls back', () => {
    localStorage.setItem(PUZZLE_STORAGE_KEY, '{bad-json')
    expect(loadProgress(localStorage)).toEqual({
      rating: 800,
      solvedIds: [],
      streak: 0,
      themeStats: {},
    })

    localStorage.setItem(PUZZLE_STORAGE_KEY, 'null')
    expect(loadProgress(localStorage)).toEqual({
      rating: 800,
      solvedIds: [],
      streak: 0,
      themeStats: {},
    })

    localStorage.setItem(PUZZLE_STORAGE_KEY, '[]')
    expect(loadProgress(localStorage)).toEqual({
      rating: 800,
      solvedIds: [],
      streak: 0,
      themeStats: {},
    })

    localStorage.setItem(
      PUZZLE_STORAGE_KEY,
      JSON.stringify({
        rating: 9999,
        solvedIds: ['ok', 42, null, 'ok2'],
        streak: -3,
        themeStats: ['not-an-object'],
      }),
    )
    expect(loadProgress(localStorage)).toEqual({
      rating: 800,
      solvedIds: ['ok', 'ok2'],
      streak: 0,
      themeStats: {},
    })

    localStorage.setItem(
      PUZZLE_STORAGE_KEY,
      JSON.stringify({
        rating: '1000',
        solvedIds: 'not-an-array',
        streak: '5',
      }),
    )
    expect(loadProgress(localStorage)).toEqual({
      rating: 800,
      solvedIds: [],
      streak: 0,
      themeStats: {},
    })

    const throwingStorage = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('quota')
      },
    } as unknown as Storage

    expect(loadProgress(throwingStorage)).toEqual({
      rating: 800,
      solvedIds: [],
      streak: 0,
      themeStats: {},
    })
    expect(() =>
      saveProgress(throwingStorage, {
        rating: 900,
        solvedIds: ['a'],
        streak: 1,
        themeStats: {},
      }),
    ).not.toThrow()
  })

  it('caps solvedIds to the last 2000 entries on load and save', () => {
    const ids = Array.from({ length: 2050 }, (_, i) => `id-${i}`)
    saveProgress(localStorage, {
      rating: 1000,
      solvedIds: ids,
      streak: 2,
      themeStats: {},
    })

    const raw = JSON.parse(localStorage.getItem(PUZZLE_STORAGE_KEY)!) as {
      solvedIds: string[]
    }
    expect(raw.solvedIds).toHaveLength(2000)
    expect(raw.solvedIds[0]).toBe('id-50')
    expect(raw.solvedIds[1999]).toBe('id-2049')

    localStorage.setItem(
      PUZZLE_STORAGE_KEY,
      JSON.stringify({ rating: 1000, solvedIds: ids, streak: 2 }),
    )
    const loaded = loadProgress(localStorage)
    expect(loaded.solvedIds).toHaveLength(2000)
    expect(loaded.solvedIds[0]).toBe('id-50')
    expect(loaded.solvedIds[1999]).toBe('id-2049')
  })
})
