import { describe, expect, it, vi } from 'vitest'
import { loadPuzzles } from './loadPuzzles'

describe('loadPuzzles', () => {
  it('fetches puzzles.json from BASE_URL and returns parsed puzzles', async () => {
    const sample = [
      {
        id: 'p1',
        fen: '8/8/8/8/8/8/8/8 w - - 0 1',
        moves: ['a2a3', 'b2b3'],
        rating: 800,
        themes: ['endgame'],
      },
    ]
    const fetchFn = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => sample,
    }))

    const puzzles = await loadPuzzles(fetchFn)
    expect(fetchFn).toHaveBeenCalledWith(`${import.meta.env.BASE_URL}puzzles.json`)
    expect(puzzles).toEqual(sample)
  })

  it('throws on non-OK response', async () => {
    const fetchFn = vi.fn(async () => ({
      ok: false,
      status: 500,
      json: async () => [],
    }))

    await expect(loadPuzzles(fetchFn)).rejects.toThrow()
  })
})
