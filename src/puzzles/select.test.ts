import { describe, expect, it } from 'vitest'
import { pickPuzzle } from './select'
import { THEME_FILTERS } from './themes'
import type { Puzzle } from './types'

const SAMPLE_PUZZLES: Puzzle[] = [
  {
    id: 'p1',
    fen: '8/8/8/8/8/8/8/8 w - - 0 1',
    moves: ['a2a3', 'b2b3'],
    rating: 700,
    themes: ['mateIn1', 'endgame'],
  },
  {
    id: 'p2',
    fen: '8/8/8/8/8/8/8/8 w - - 0 1',
    moves: ['a2a3', 'b2b3'],
    rating: 820,
    themes: ['fork', 'endgame'],
  },
  {
    id: 'p3',
    fen: '8/8/8/8/8/8/8/8 w - - 0 1',
    moves: ['a2a3', 'b2b3'],
    rating: 900,
    themes: ['fork'],
  },
  {
    id: 'p4',
    fen: '8/8/8/8/8/8/8/8 w - - 0 1',
    moves: ['a2a3', 'b2b3'],
    rating: 1400,
    themes: ['pin'],
  },
  {
    id: 'p5',
    fen: '8/8/8/8/8/8/8/8 w - - 0 1',
    moves: ['a2a3', 'b2b3'],
    rating: 1700,
    themes: ['pin'],
  },
]

describe('THEME_FILTERS', () => {
  it('defines all 14 theme filters in exact order with Turkish labels', () => {
    expect(THEME_FILTERS).toEqual([
      { id: 'all', label: 'Tümü' },
      { id: 'mateIn1', label: '1 hamlede mat' },
      { id: 'mateIn2', label: '2 hamlede mat' },
      { id: 'mateIn3', label: '3 hamlede mat' },
      { id: 'fork', label: 'Çatal' },
      { id: 'pin', label: 'Açmaz' },
      { id: 'skewer', label: 'Şiş' },
      { id: 'discoveredAttack', label: 'Açarak saldırı' },
      { id: 'hangingPiece', label: 'Korumasız taş' },
      { id: 'sacrifice', label: 'Feda' },
      { id: 'deflection', label: 'Saptırma' },
      { id: 'backRankMate', label: 'Arka sıra matı' },
      { id: 'promotion', label: 'Terfi' },
      { id: 'endgame', label: 'Oyunsonu' },
    ])
  })
})

describe('pickPuzzle', () => {
  it('filters by theme and treats all as matching any puzzle', () => {
    const mate = pickPuzzle({
      puzzles: SAMPLE_PUZZLES,
      rating: 750,
      theme: 'mateIn1',
      excludeIds: new Set(),
      random: () => 0,
    })
    expect(mate?.id).toBe('p1')

    const any = pickPuzzle({
      puzzles: SAMPLE_PUZZLES,
      rating: 800,
      theme: 'all',
      excludeIds: new Set(),
      random: () => 0.99,
    })
    expect(any).not.toBeNull()
    expect(['p1', 'p2', 'p3']).toContain(any!.id)
  })

  it('picks uniformly within ±150 rating window', () => {
    const first = pickPuzzle({
      puzzles: SAMPLE_PUZZLES,
      rating: 800,
      theme: 'fork',
      excludeIds: new Set(),
      random: () => 0.0,
    })
    const second = pickPuzzle({
      puzzles: SAMPLE_PUZZLES,
      rating: 800,
      theme: 'fork',
      excludeIds: new Set(),
      random: () => 0.75,
    })
    expect(first?.id).toBe('p2')
    expect(second?.id).toBe('p3')
  })

  it('excludes seen ids and ignores excludeIds when all matching puzzles are excluded', () => {
    const picked = pickPuzzle({
      puzzles: SAMPLE_PUZZLES,
      rating: 800,
      theme: 'fork',
      excludeIds: new Set(['p2']),
      random: () => 0,
    })
    expect(picked?.id).toBe('p3')

    const recycled = pickPuzzle({
      puzzles: SAMPLE_PUZZLES,
      rating: 800,
      theme: 'fork',
      excludeIds: new Set(['p2', 'p3']),
      random: () => 0,
    })
    expect(recycled?.id).toBe('p2')
  })

  it('falls back to closest rating', () => {
    const picked = pickPuzzle({
      puzzles: SAMPLE_PUZZLES,
      rating: 800,
      theme: 'pin',
      excludeIds: new Set(),
      random: () => 0.9,
    })
    expect(picked?.id).toBe('p4')
  })

  it('returns null when theme has zero puzzles', () => {
    const picked = pickPuzzle({
      puzzles: SAMPLE_PUZZLES,
      rating: 800,
      theme: 'smotheredMate',
      excludeIds: new Set(),
    })
    expect(picked).toBeNull()
  })
})
