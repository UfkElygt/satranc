import { describe, expect, it } from 'vitest'
import {
  expectedMove,
  hintSquare,
  opponentReply,
  playerMove,
  startSession,
} from './session'
import type { Puzzle } from './types'

const TWO_MOVE_PUZZLE: Puzzle = {
  id: '1Cyy9',
  fen: '6k1/2q2rp1/b4PNp/3Q4/pp1B4/P3P3/1P3RPP/6K1 w - - 0 32',
  moves: ['f6g7', 'c7c1', 'f2f1', 'c1f1'],
  rating: 507,
  themes: ['mate', 'mateIn2', 'middlegame', 'short'],
}

const ALT_MATE_PUZZLE: Puzzle = {
  id: 'alt-mate',
  fen: '7k/p5pp/5Q2/8/8/8/8/1R2K3 b - - 0 1',
  moves: ['a7a6', 'b1b8'],
  rating: 600,
  themes: ['mateIn1'],
}

const PROMO_PUZZLE: Puzzle = {
  id: 'promo-1',
  fen: 'k7/4P2p/8/8/8/8/8/4K3 b - - 0 1',
  moves: ['h7h6', 'e7e8q'],
  rating: 700,
  themes: ['promotion'],
}

describe('puzzle session', () => {
  it('starts session by applying setup move and setting player color', () => {
    const s = startSession(TWO_MOVE_PUZZLE)

    expect(s.playerColor).toBe('b')
    expect(s.ply).toBe(1)
    expect(s.status).toBe('playing')
    expect(s.mistakes).toBe(0)
    expect(s.lastMove).toEqual({ from: 'f6', to: 'g7' })
    expect(hintSquare(s)).toBe('c7')
    expect(expectedMove(s)).toEqual({ from: 'c7', to: 'c1' })
  })

  it('plays through correct, wrong, illegal, opponentReply, and solved flow', () => {
    const s0 = startSession(TWO_MOVE_PUZZLE)

    // Illegal move does not count a mistake or change session
    const illegal = playerMove(s0, { from: 'c7', to: 'a8' })
    expect(illegal.result).toBe('wrong')
    expect(illegal.session).toBe(s0)
    expect(illegal.session.mistakes).toBe(0)

    // Legal wrong move increments mistakes, leaves fen & ply unchanged
    const wrong = playerMove(s0, { from: 'c7', to: 'c6' })
    expect(wrong.result).toBe('wrong')
    expect(wrong.session.mistakes).toBe(1)
    expect(wrong.session.fen).toBe(s0.fen)
    expect(wrong.session.ply).toBe(1)

    // First player move: correct
    const first = playerMove(wrong.session, { from: 'c7', to: 'c1' })
    expect(first.result).toBe('correct')
    expect(first.session.status).toBe('playing')
    expect(first.session.ply).toBe(2)
    expect(first.session.mistakes).toBe(1)
    expect(first.session.lastMove).toEqual({ from: 'c7', to: 'c1' })

    // Moving before opponent reply is ignored without counting a mistake
    const outOfTurn = playerMove(first.session, { from: 'a6', to: 'b5' })
    expect(outOfTurn.result).toBe('wrong')
    expect(outOfTurn.session).toBe(first.session)

    // Opponent reply advances ply and updates board
    const replied = opponentReply(first.session)
    expect(replied.ply).toBe(3)
    expect(replied.lastMove).toEqual({ from: 'f2', to: 'f1' })
    expect(hintSquare(replied)).toBe('c1')
    expect(expectedMove(replied)).toEqual({ from: 'c1', to: 'f1' })

    // Final player move solves puzzle
    const solved = playerMove(replied, { from: 'c1', to: 'f1' })
    expect(solved.result).toBe('solved')
    expect(solved.session.status).toBe('solved')
    expect(solved.session.ply).toBe(4)
    expect(hintSquare(solved.session)).toBeNull()
    expect(expectedMove(solved.session)).toBeNull()

    // No-op after solved
    const afterSolved = playerMove(solved.session, { from: 'a4', to: 'a3' })
    expect(afterSolved.result).toBe('wrong')
    expect(afterSolved.session).toBe(solved.session)
    expect(opponentReply(solved.session)).toBe(solved.session)
  })

  it('accepts alternative mate on last move', () => {
    const s = startSession(ALT_MATE_PUZZLE)
    expect(s.playerColor).toBe('w')

    const res = playerMove(s, { from: 'f6', to: 'f8' })
    expect(res.result).toBe('solved')
    expect(res.session.status).toBe('solved')
    expect(res.session.lastMove).toEqual({ from: 'f6', to: 'f8' })
  })

  it('promotion move must match piece', () => {
    const s = startSession(PROMO_PUZZLE)
    expect(expectedMove(s)).toEqual({ from: 'e7', to: 'e8', promotion: 'q' })

    const wrongPromo = playerMove(s, { from: 'e7', to: 'e8', promotion: 'n' })
    expect(wrongPromo.result).toBe('wrong')
    expect(wrongPromo.session.mistakes).toBe(1)
    expect(wrongPromo.session.ply).toBe(1)

    const rightPromo = playerMove(wrongPromo.session, {
      from: 'e7',
      to: 'e8',
      promotion: 'q',
    })
    expect(rightPromo.result).toBe('solved')
    expect(rightPromo.session.status).toBe('solved')
  })
})
