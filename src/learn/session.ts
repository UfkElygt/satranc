import { Chess } from 'chess.js'
import type { Lesson, LessonSession } from './types'

export type { LessonSession } from './types'

export type LessonMoveInput = {
  from: string
  to: string
  promotion?: 'q' | 'r' | 'b' | 'n'
}

export type PlayLessonMoveResult = {
  session: LessonSession
  result: 'correct' | 'wrong' | 'completed'
  hint?: string
}

function parseUci(uci: string): LessonMoveInput {
  const from = uci.slice(0, 2)
  const to = uci.slice(2, 4)
  if (uci.length > 4) {
    return { from, to, promotion: uci[4] as 'q' | 'r' | 'b' | 'n' }
  }
  return { from, to }
}

/**
 * Creates a fresh exercise session at the start of the lesson's exercise position.
 */
export function startLessonSession(lesson: Lesson): LessonSession {
  return {
    lesson,
    fen: lesson.exerciseFen,
    stepIndex: 0,
    awaitingReply: false,
    status: lesson.steps.length === 0 ? 'completed' : 'playing',
    lastMove: null,
    mistakes: 0,
  }
}

/**
 * Validates and applies a player's move in the active lesson exercise.
 * Illegal, out-of-turn, or post-completion moves leave the session unchanged.
 */
export function playLessonMove(
  session: LessonSession,
  move: LessonMoveInput,
): PlayLessonMoveResult {
  if (
    session.status === 'completed' ||
    session.awaitingReply ||
    session.stepIndex < 0 ||
    session.stepIndex >= session.lesson.steps.length
  ) {
    return { session, result: 'wrong' }
  }

  const chess = new Chess(session.fen)
  if (chess.turn() !== session.lesson.playerColor) {
    return { session, result: 'wrong' }
  }

  let applied = null
  try {
    applied = chess.move({
      from: move.from,
      to: move.to,
      promotion: move.promotion,
    })
  } catch {
    return { session, result: 'wrong' }
  }

  if (!applied) {
    return { session, result: 'wrong' }
  }

  const step = session.lesson.steps[session.stepIndex]
  const playedUci = `${move.from}${move.to}${move.promotion ?? ''}`
  const isFinalStep = session.stepIndex === session.lesson.steps.length - 1
  const isMatch =
    step.acceptedMoves.includes(playedUci) ||
    (isFinalStep &&
      session.lesson.checkRule === 'checkmate' &&
      chess.isCheckmate())

  if (!isMatch) {
    return {
      session: { ...session, mistakes: session.mistakes + 1 },
      result: 'wrong',
      hint: step.wrongHint,
    }
  }

  if (step.reply) {
    return {
      session: {
        ...session,
        fen: chess.fen(),
        awaitingReply: true,
        lastMove: { from: applied.from, to: applied.to },
      },
      result: 'correct',
    }
  }

  const nextStepIndex = session.stepIndex + 1
  const completed = nextStepIndex >= session.lesson.steps.length
  return {
    session: {
      ...session,
      fen: chess.fen(),
      stepIndex: nextStepIndex,
      awaitingReply: false,
      status: completed ? 'completed' : 'playing',
      lastMove: { from: applied.from, to: applied.to },
    },
    result: completed ? 'completed' : 'correct',
  }
}

/**
 * Applies the scripted opponent reply for the current step and advances stepIndex.
 */
export function applyLessonReply(session: LessonSession): LessonSession {
  if (
    session.status === 'completed' ||
    !session.awaitingReply ||
    session.stepIndex < 0 ||
    session.stepIndex >= session.lesson.steps.length
  ) {
    return session
  }

  const replyUci = session.lesson.steps[session.stepIndex].reply
  if (!replyUci) {
    return session
  }

  const chess = new Chess(session.fen)
  const applied = chess.move(parseUci(replyUci))
  const nextStepIndex = session.stepIndex + 1
  const completed = nextStepIndex >= session.lesson.steps.length

  return {
    ...session,
    fen: chess.fen(),
    stepIndex: nextStepIndex,
    awaitingReply: false,
    status: completed ? 'completed' : 'playing',
    lastMove: { from: applied.from, to: applied.to },
  }
}

/**
 * Returns the origin square of the primary expected move for the current step.
 */
export function lessonHintSquare(session: LessonSession): string | null {
  if (
    session.status === 'completed' ||
    session.awaitingReply ||
    session.stepIndex < 0 ||
    session.stepIndex >= session.lesson.steps.length
  ) {
    return null
  }
  const uci = session.lesson.steps[session.stepIndex].acceptedMoves[0]
  return uci ? uci.slice(0, 2) : null
}

/**
 * Returns the parsed primary expected move for the current step.
 */
export function lessonExpectedMove(
  session: LessonSession,
): LessonMoveInput | null {
  if (
    session.status === 'completed' ||
    session.awaitingReply ||
    session.stepIndex < 0 ||
    session.stepIndex >= session.lesson.steps.length
  ) {
    return null
  }
  const uci = session.lesson.steps[session.stepIndex].acceptedMoves[0]
  return uci ? parseUci(uci) : null
}
