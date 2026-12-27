import { describe, expect, it } from 'vitest'
import { recordThemeResult, summarizeThemeStrengths } from './stats'
import type { ThemeStat } from './types'

describe('puzzle theme stats', () => {
  it('recordThemeResult tracks known themes, ignores unknown themes and all, and does not mutate input', () => {
    const initial: Record<string, ThemeStat> = {
      mateIn1: { solved: 1, attempted: 1 },
    }

    const next = recordThemeResult(
      initial,
      ['all', 'mateIn1', 'mateIn1', 'backRankMate', 'middlegame', 'short'],
      true,
    )

    expect(initial).toEqual({ mateIn1: { solved: 1, attempted: 1 } })
    expect(next).toEqual({
      mateIn1: { solved: 2, attempted: 2 },
      backRankMate: { solved: 1, attempted: 1 },
    })

    const afterFail = recordThemeResult(next, ['fork', 'backRankMate'], false)
    expect(afterFail).toEqual({
      mateIn1: { solved: 2, attempted: 2 },
      backRankMate: { solved: 1, attempted: 2 },
      fork: { solved: 0, attempted: 1 },
    })
  })

  it('summarizeThemeStrengths returns empty lists when stats are empty or have no qualifying themes', () => {
    expect(summarizeThemeStrengths({})).toEqual({
      strengths: [],
      weaknesses: [],
    })

    expect(
      summarizeThemeStrengths({
        fork: { solved: 0, attempted: 1 },
      }),
    ).toEqual({
      strengths: [],
      weaknesses: [],
    })
  })

  it('falls back to solved >= 1 && accuracy >= 0.7 when no theme has attempted >= 2', () => {
    const summary = summarizeThemeStrengths({
      mateIn1: { solved: 1, attempted: 1 },
      fork: { solved: 0, attempted: 1 },
    })

    expect(summary.strengths).toEqual([
      {
        id: 'mateIn1',
        label: '1 hamlede mat',
        solved: 1,
        attempted: 1,
        accuracy: 1,
      },
    ])
    expect(summary.weaknesses).toEqual([])
  })

  it('ranks top 3 strengths (>= 70%, >= 2 attempts) and top 3 weaknesses (< 60%, >= 2 attempts)', () => {
    const summary = summarizeThemeStrengths({
      mateIn1: { solved: 4, attempted: 4 }, // 100%, 4 solved
      mateIn2: { solved: 2, attempted: 2 }, // 100%, 2 solved
      fork: { solved: 4, attempted: 5 }, // 80%
      pin: { solved: 7, attempted: 10 }, // 70% -> 4th strength, excluded by top 3
      skewer: { solved: 1, attempted: 1 }, // ignored once >=2 exists
      sacrifice: { solved: 2, attempted: 3 }, // 66.7% -> neither strength nor weakness
      endgame: { solved: 1, attempted: 2 }, // 50%, 2 attempts
      promotion: { solved: 0, attempted: 2 }, // 0%, 2 attempts
      deflection: { solved: 0, attempted: 4 }, // 0%, 4 attempts
      backRankMate: { solved: 1, attempted: 3 }, // 33.3%
      unknownTheme: { solved: 10, attempted: 10 }, // ignored
    })

    expect(summary.strengths.map((s) => s.id)).toEqual([
      'mateIn1',
      'mateIn2',
      'fork',
    ])
    expect(summary.strengths[0]).toEqual({
      id: 'mateIn1',
      label: '1 hamlede mat',
      solved: 4,
      attempted: 4,
      accuracy: 1,
    })

    expect(summary.weaknesses.map((w) => w.id)).toEqual([
      'deflection',
      'promotion',
      'backRankMate',
    ])
    expect(summary.weaknesses[0]).toEqual({
      id: 'deflection',
      label: 'Saptırma',
      solved: 0,
      attempted: 4,
      accuracy: 0,
    })
  })
})
