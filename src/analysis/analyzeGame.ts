import { Chess, DEFAULT_POSITION, type Move } from 'chess.js'
import type {
  Engine,
  EngineMove,
  EvalScore,
  PositionEvaluation,
  PromotionPiece,
} from '../engine/engine'
import { classifyMove, type MoveLabel } from './classify'

export type AnalyzedPly = {
  ply: number
  moveNumber: number
  color: 'w' | 'b'
  san: string
  played: EngineMove
  fenBefore: string
  fenAfter: string
  scoreBefore: EvalScore
  scoreAfter: EvalScore
  label: MoveLabel
  bestMove: EngineMove | null
  bestSan: string | null
  bestMoveAfter: EngineMove | null
}

export type GameAnalysis = {
  startFen: string
  startScore: EvalScore
  startBestMove: EngineMove | null
  plies: AnalyzedPly[]
  counts: {
    w: Record<MoveLabel, number>
    b: Record<MoveLabel, number>
  }
}

function createEmptyCounts(): Record<MoveLabel, number> {
  return {
    'En iyi': 0,
    İyi: 0,
    Hatalı: 0,
    Hata: 0,
    'Büyük hata': 0,
  }
}

function toEngineMove(move: Move): EngineMove {
  const promo = move.promotion
  if (promo === 'q' || promo === 'r' || promo === 'b' || promo === 'n') {
    return { from: move.from, to: move.to, promotion: promo as PromotionPiece }
  }
  return { from: move.from, to: move.to }
}

function resolveBestSan(fenBefore: string, bestMove: EngineMove | null): string | null {
  if (!bestMove) {
    return null
  }
  try {
    const probe = new Chess(fenBefore)
    const moveArg = bestMove.promotion
      ? { from: bestMove.from, to: bestMove.to, promotion: bestMove.promotion }
      : { from: bestMove.from, to: bestMove.to }
    return probe.move(moveArg).san
  } catch {
    return null
  }
}

function cleanHeaderName(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim()
  if (!trimmed || trimmed === '?') {
    return undefined
  }
  return trimmed
}

/** Extracts optional White and Black player nicknames from PGN tag pairs. */
export function extractPgnPlayers(input: string): {
  white?: string
  black?: string
} {
  const whiteMatch = /^\s*\[\s*White\s+"([^"]*)"\s*\]/im.exec(input)
  const blackMatch = /^\s*\[\s*Black\s+"([^"]*)"\s*\]/im.exec(input)
  return {
    white: cleanHeaderName(whiteMatch?.[1]),
    black: cleanHeaderName(blackMatch?.[1]),
  }
}

/** Parses pasted PGN or space-separated SAN moves into a list of SAN strings, or null if invalid/empty. */
export function parsePgnOrSans(input: string): string[] | null {
  const trimmed = input.trim()
  if (!trimmed) {
    return null
  }
  const chess = new Chess()
  try {
    chess.loadPgn(trimmed)
    const fenHeader = chess.getHeaders().FEN
    if (fenHeader && fenHeader !== DEFAULT_POSITION) {
      return null
    }
    const history = chess.history()
    return history.length > 0 ? history : null
  } catch {
    const fallback = new Chess()
    const tokens = trimmed.split(/\s+/)
    try {
      for (const token of tokens) {
        if (/^\d+\.+$/.test(token) || /^(1-0|0-1|1\/2-1\/2|\*)$/.test(token)) {
          continue
        }
        fallback.move(token)
      }
      const history = fallback.history()
      return history.length > 0 ? history : null
    } catch {
      return null
    }
  }
}

/** Evaluates a sequence of SAN moves ply-by-ply using the engine and classifies each move. */
export async function analyzeGame(args: {
  sans: string[]
  engine: Pick<Engine, 'evaluate' | 'cancel'>
  depth?: number
  signal?: AbortSignal
  onProgress?: (done: number, total: number) => void
}): Promise<GameAnalysis | null> {
  const { sans, engine, depth = 10, signal, onProgress } = args

  if (signal?.aborted) {
    engine.cancel()
    return null
  }

  const validator = new Chess()
  for (const san of sans) {
    try {
      validator.move(san)
    } catch {
      return null
    }
  }

  const onAbort = () => {
    engine.cancel()
  }
  signal?.addEventListener('abort', onAbort, { once: true })

  try {
    const chess = new Chess()
    const startFen = chess.fen()
    const counts = {
      w: createEmptyCounts(),
      b: createEmptyCounts(),
    }

    const startEval = await engine.evaluate(startFen, { depth })
    if (signal?.aborted || !startEval) {
      return null
    }

    const total = sans.length
    if (total === 0) {
      onProgress?.(0, 0)
      return {
        startFen,
        startScore: startEval.score,
        startBestMove: startEval.bestMove,
        plies: [],
        counts,
      }
    }

    const plies: AnalyzedPly[] = []
    let prevEval: PositionEvaluation = startEval

    for (let i = 0; i < total; i += 1) {
      if (signal?.aborted) {
        engine.cancel()
        return null
      }
      const fenBefore = chess.fen()
      const bestMove = prevEval.bestMove
      const bestSan = resolveBestSan(fenBefore, bestMove)

      const moveObj = chess.move(sans[i])
      const played = toEngineMove(moveObj)
      const color = moveObj.color
      const fenAfter = chess.fen()

      let evalAfter: PositionEvaluation
      if (chess.isCheckmate()) {
        evalAfter = {
          score: {
            type: 'checkmate',
            winner: chess.turn() === 'w' ? 'b' : 'w',
          },
          bestMove: null,
        }
      } else if (chess.isDraw()) {
        evalAfter = {
          score: { type: 'cp', value: 0 },
          bestMove: null,
        }
      } else {
        const evaluated = await engine.evaluate(fenAfter, { depth })
        if (signal?.aborted || !evaluated) {
          return null
        }
        evalAfter = evaluated
      }

      const label = classifyMove({
        mover: color,
        played,
        bestMove,
        scoreBefore: prevEval.score,
        scoreAfter: evalAfter.score,
      })

      counts[color][label] += 1
      plies.push({
        ply: i + 1,
        moveNumber: Math.floor(i / 2) + 1,
        color,
        san: moveObj.san,
        played,
        fenBefore,
        fenAfter,
        scoreBefore: prevEval.score,
        scoreAfter: evalAfter.score,
        label,
        bestMove,
        bestSan,
        bestMoveAfter: evalAfter.bestMove,
      })

      onProgress?.(i + 1, total)
      prevEval = evalAfter
    }

    return {
      startFen,
      startScore: startEval.score,
      startBestMove: startEval.bestMove,
      plies,
      counts,
    }
  } finally {
    signal?.removeEventListener('abort', onAbort)
  }
}
