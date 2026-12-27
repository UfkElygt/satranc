import { Chess } from 'chess.js'
import type { PromotionPiece, Puzzle, PuzzleMove, PuzzleSession } from './types'

export type { PuzzleSession } from './types'

export type PlayerMoveResult = {
  session: PuzzleSession
  result: 'correct' | 'wrong' | 'solved'
}

function parseUci(uci: string): PuzzleMove {
  const from = uci.slice(0, 2)
  const to = uci.slice(2, 4)
  if (uci.length > 4) {
    return { from, to, promotion: uci[4] as PromotionPiece }
  }
  return { from, to }
}

/**
 * Starts a puzzle session by applying the opponent's setup move (moves[0]).
 */
export function startSession(puzzle: Puzzle): PuzzleSession {
  const chess = new Chess(puzzle.fen)
  const setup = parseUci(puzzle.moves[0])
  const applied = chess.move(setup)
  const ply = 1

  return {
    puzzle,
    fen: chess.fen(),
    playerColor: chess.turn(),
    ply,
    status: ply >= puzzle.moves.length ? 'solved' : 'playing',
    mistakes: 0,
    lastMove: { from: applied.from, to: applied.to },
  }
}

/**
 * Validates and applies a player move against the expected solution line.
 * Accepts any alternative checkmate on the final puzzle move.
 */
export function playerMove(
  session: PuzzleSession,
  move: { from: string; to: string; promotion?: string },
): PlayerMoveResult {
  if (
    session.status === 'solved' ||
    session.ply < 0 ||
    session.ply >= session.puzzle.moves.length
  ) {
    return { session, result: 'wrong' }
  }

  const chess = new Chess(session.fen)
  if (chess.turn() !== session.playerColor) {
    return { session, result: 'wrong' }
  }

  let legal = false
  try {
    const applied = chess.move({
      from: move.from,
      to: move.to,
      promotion: move.promotion,
    })
    legal = Boolean(applied)
  } catch {
    return { session, result: 'wrong' }
  }

  if (!legal) {
    return { session, result: 'wrong' }
  }

  const expectedUci = session.puzzle.moves[session.ply]
  const playedUci = `${move.from}${move.to}${move.promotion ?? ''}`
  const isFinalMove = session.ply === session.puzzle.moves.length - 1
  const isMatch =
    playedUci === expectedUci || (isFinalMove && chess.isCheckmate())

  if (!isMatch) {
    return {
      session: { ...session, mistakes: session.mistakes + 1 },
      result: 'wrong',
    }
  }

  const nextPly = session.ply + 1
  const solved = nextPly >= session.puzzle.moves.length
  return {
    session: {
      ...session,
      fen: chess.fen(),
      ply: nextPly,
      status: solved ? 'solved' : 'playing',
      lastMove: { from: move.from, to: move.to },
    },
    result: solved ? 'solved' : 'correct',
  }
}

/**
 * Applies the opponent's scripted reply when it is the opponent's turn.
 */
export function opponentReply(session: PuzzleSession): PuzzleSession {
  if (
    session.status === 'solved' ||
    session.ply < 0 ||
    session.ply >= session.puzzle.moves.length
  ) {
    return session
  }

  const chess = new Chess(session.fen)
  if (chess.turn() === session.playerColor) {
    return session
  }

  const reply = parseUci(session.puzzle.moves[session.ply])
  const applied = chess.move(reply)
  const nextPly = session.ply + 1

  return {
    ...session,
    fen: chess.fen(),
    ply: nextPly,
    status: nextPly >= session.puzzle.moves.length ? 'solved' : 'playing',
    lastMove: { from: applied.from, to: applied.to },
  }
}

/**
 * Returns the origin square of the current expected move, or null if solved/out of bounds.
 */
export function hintSquare(session: PuzzleSession): string | null {
  if (
    session.status === 'solved' ||
    session.ply < 0 ||
    session.ply >= session.puzzle.moves.length
  ) {
    return null
  }
  return session.puzzle.moves[session.ply].slice(0, 2)
}

/**
 * Returns the current expected move, or null if solved/out of bounds.
 */
export function expectedMove(session: PuzzleSession): PuzzleMove | null {
  if (
    session.status === 'solved' ||
    session.ply < 0 ||
    session.ply >= session.puzzle.moves.length
  ) {
    return null
  }
  return parseUci(session.puzzle.moves[session.ply])
}
