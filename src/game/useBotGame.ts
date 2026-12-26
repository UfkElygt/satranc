import { Chess, DEFAULT_POSITION } from 'chess.js'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { BoardMove } from '../components/Board'
import type { Engine, EngineMove } from '../engine/engine'
import { BOT_LEVELS, type BotLevel } from '../engine/levels'
import { gameResult, type GameResult } from './result'

export type ColorChoice = 'w' | 'b' | 'random'

export type NewGameOptions = {
  color: ColorChoice
  levelId?: string
}

export type LastMove = {
  from: string
  to: string
}

export type UseBotGameOptions = {
  botDelayMs?: number
}

const DEFAULT_BOT_DELAY_MS = import.meta.env.MODE === 'test' ? 0 : 320

export type UseBotGameResult = {
  fen: string
  sans: string[]
  lastMove: LastMove | null
  playerColor: 'w' | 'b'
  level: BotLevel
  thinking: boolean
  result: GameResult
  hint: [string, string] | null
  error: string | null
  play: (m: BoardMove) => boolean
  newGame: (opts: NewGameOptions) => void
  undo: () => void
  showHint: () => void
  retryBotMove: () => void
}

type BotGameSnapshot = {
  fen: string
  sans: string[]
  lastMove: LastMove | null
  playerColor: 'w' | 'b'
  level: BotLevel
  thinking: boolean
  result: GameResult
  hint: [string, string] | null
  error: string | null
}

export function useBotGame(
  engine: Engine,
  options?: UseBotGameOptions,
): UseBotGameResult {
  const botDelayMs = options?.botDelayMs ?? DEFAULT_BOT_DELAY_MS
  const botDelayRef = useRef(botDelayMs)
  useEffect(() => {
    botDelayRef.current = botDelayMs
  }, [botDelayMs])
  const delayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const chessRef = useRef<Chess | null>(null)
  const playerColorRef = useRef<'w' | 'b'>('w')
  const levelRef = useRef<BotLevel>(BOT_LEVELS[0])
  const thinkingRef = useRef(false)
  const hintRef = useRef<[string, string] | null>(null)
  const hintPendingRef = useRef(false)
  const errorRef = useRef<string | null>(null)
  const requestIdRef = useRef(0)
  const mountedRef = useRef(true)

  const clearDelayTimer = useCallback(() => {
    if (delayTimerRef.current !== null) {
      clearTimeout(delayTimerRef.current)
      delayTimerRef.current = null
    }
  }, [])

  const [snapshot, setSnapshot] = useState<BotGameSnapshot>(() => ({
    fen: DEFAULT_POSITION,
    sans: [],
    lastMove: null,
    playerColor: 'w',
    level: BOT_LEVELS[0],
    thinking: false,
    result: { over: false, text: '' },
    hint: null,
    error: null,
  }))

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      requestIdRef.current += 1
      clearDelayTimer()
      if (thinkingRef.current || hintPendingRef.current) {
        thinkingRef.current = false
        hintPendingRef.current = false
        engine.cancel()
      }
    }
  }, [clearDelayTimer, engine])

  const getChess = useCallback((): Chess => {
    if (!chessRef.current) {
      chessRef.current = new Chess()
    }
    return chessRef.current
  }, [])

  const syncState = useCallback(() => {
    if (!mountedRef.current) return
    const chess = getChess()
    const history = chess.history({ verbose: true })
    const last = history.length > 0 ? history[history.length - 1] : null
    setSnapshot({
      fen: chess.fen(),
      sans: history.map((m) => m.san),
      lastMove: last ? { from: last.from, to: last.to } : null,
      playerColor: playerColorRef.current,
      level: levelRef.current,
      thinking: thinkingRef.current,
      result: gameResult(chess),
      hint: hintRef.current,
      error: errorRef.current,
    })
  }, [getChess])

  const requestBotMove = useCallback(
    (reqId: number, reqFen: string, botLevel: BotLevel) => {
      clearDelayTimer()
      errorRef.current = null
      thinkingRef.current = true
      syncState()

      const startedAt = Date.now()
      let movePromise: Promise<EngineMove | null>
      try {
        movePromise = engine.bestMove(reqFen, botLevel)
      } catch {
        movePromise = Promise.resolve(null)
      }

      const applyReply = (move: EngineMove | null) => {
        if (!mountedRef.current || requestIdRef.current !== reqId) {
          return
        }
        const chess = getChess()
        if (chess.fen() !== reqFen) {
          thinkingRef.current = false
          syncState()
          return
        }
        thinkingRef.current = false
        let applied = false
        if (move) {
          try {
            const moved = chess.move({
              from: move.from,
              to: move.to,
              promotion: move.promotion,
            })
            applied = Boolean(moved)
          } catch {
            applied = false
          }
        }
        if (!applied && !gameResult(chess).over) {
          errorRef.current = 'Bot hamlesi hesaplanamadı.'
        }
        syncState()
      }

      void movePromise
        .then(
          (move) => move,
          () => null,
        )
        .then((move) => {
          if (!mountedRef.current || requestIdRef.current !== reqId) {
            return
          }
          const remaining = Math.max(
            0,
            botDelayRef.current - (Date.now() - startedAt),
          )
          if (remaining > 0 && move !== null) {
            delayTimerRef.current = setTimeout(() => {
              delayTimerRef.current = null
              applyReply(move)
            }, remaining)
          } else {
            applyReply(move)
          }
        })
    },
    [clearDelayTimer, engine, getChess, syncState],
  )

  const play = useCallback(
    (m: BoardMove): boolean => {
      if (thinkingRef.current) {
        return false
      }
      const chess = getChess()
      if (chess.turn() !== playerColorRef.current) {
        return false
      }
      if (gameResult(chess).over) {
        return false
      }

      try {
        const moved = chess.move({
          from: m.from,
          to: m.to,
          promotion: m.promotion,
        })
        if (!moved) {
          return false
        }
      } catch {
        return false
      }

      if (hintPendingRef.current) {
        hintPendingRef.current = false
        engine.cancel()
      }
      hintRef.current = null
      errorRef.current = null

      const postResult = gameResult(chess)
      const reqId = ++requestIdRef.current

      if (postResult.over) {
        thinkingRef.current = false
        syncState()
        return true
      }

      const postFen = chess.fen()
      requestBotMove(reqId, postFen, levelRef.current)
      return true
    },
    [engine, getChess, requestBotMove, syncState],
  )

  const newGame = useCallback(
    (opts: NewGameOptions) => {
      const reqId = ++requestIdRef.current
      clearDelayTimer()
      if (thinkingRef.current || hintPendingRef.current) {
        engine.cancel()
      }
      hintPendingRef.current = false
      hintRef.current = null
      errorRef.current = null

      const nextColor: 'w' | 'b' =
        opts.color === 'random'
          ? Math.random() < 0.5
            ? 'w'
            : 'b'
          : opts.color
      const nextLevel =
        (opts.levelId
          ? BOT_LEVELS.find((l) => l.id === opts.levelId)
          : undefined) ?? levelRef.current

      const freshChess = new Chess()
      chessRef.current = freshChess
      playerColorRef.current = nextColor
      levelRef.current = nextLevel

      if (nextColor === 'b') {
        const startFen = freshChess.fen()
        requestBotMove(reqId, startFen, nextLevel)
      } else {
        thinkingRef.current = false
        syncState()
      }
    },
    [clearDelayTimer, engine, requestBotMove, syncState],
  )

  const undo = useCallback(() => {
    const chess = getChess()
    const plyCount = chess.history().length
    const minPlies = playerColorRef.current === 'b' ? 2 : 1
    if (plyCount < minPlies) {
      return
    }

    requestIdRef.current += 1
    clearDelayTimer()
    hintRef.current = null
    errorRef.current = null

    if (thinkingRef.current) {
      thinkingRef.current = false
      hintPendingRef.current = false
      engine.cancel()
      chess.undo()
      syncState()
      return
    }

    if (hintPendingRef.current) {
      hintPendingRef.current = false
      engine.cancel()
    }

    if (chess.turn() === playerColorRef.current) {
      chess.undo()
      chess.undo()
    } else {
      chess.undo()
    }
    syncState()
  }, [clearDelayTimer, engine, getChess, syncState])

  const showHint = useCallback(() => {
    if (thinkingRef.current) {
      return
    }
    const chess = getChess()
    if (chess.turn() !== playerColorRef.current) {
      return
    }
    if (gameResult(chess).over) {
      return
    }

    const ustaLevel =
      BOT_LEVELS.find((l) => l.id === 'usta') ??
      BOT_LEVELS[BOT_LEVELS.length - 1]
    const reqId = ++requestIdRef.current
    const reqFen = chess.fen()
    hintPendingRef.current = true

    void engine
      .bestMove(reqFen, ustaLevel)
      .then((move) => {
        if (!mountedRef.current || requestIdRef.current !== reqId) {
          return
        }
        if (getChess().fen() !== reqFen || thinkingRef.current) {
          return
        }
        hintPendingRef.current = false
        if (move) {
          hintRef.current = [move.from, move.to]
          syncState()
        }
      })
      .catch(() => {
        if (!mountedRef.current || requestIdRef.current !== reqId) {
          return
        }
        hintPendingRef.current = false
      })
  }, [engine, getChess, syncState])

  const retryBotMove = useCallback(() => {
    const chess = getChess()
    if (
      thinkingRef.current ||
      gameResult(chess).over ||
      chess.turn() === playerColorRef.current
    ) {
      return
    }
    const reqId = ++requestIdRef.current
    requestBotMove(reqId, chess.fen(), levelRef.current)
  }, [getChess, requestBotMove])

  return {
    fen: snapshot.fen,
    sans: snapshot.sans,
    lastMove: snapshot.lastMove,
    playerColor: snapshot.playerColor,
    level: snapshot.level,
    thinking: snapshot.thinking,
    result: snapshot.result,
    hint: snapshot.hint,
    error: snapshot.error,
    play,
    newGame,
    undo,
    showHint,
    retryBotMove,
  }
}
