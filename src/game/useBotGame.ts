import { Chess, DEFAULT_POSITION } from 'chess.js'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { BoardMove } from '../components/Board'
import type { Engine } from '../engine/engine'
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

export type UseBotGameResult = {
  fen: string
  sans: string[]
  lastMove: LastMove | null
  playerColor: 'w' | 'b'
  level: BotLevel
  thinking: boolean
  result: GameResult
  hint: [string, string] | null
  play: (m: BoardMove) => boolean
  newGame: (opts: NewGameOptions) => void
  undo: () => void
  showHint: () => void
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
}

export function useBotGame(engine: Engine): UseBotGameResult {
  const chessRef = useRef<Chess | null>(null)
  const playerColorRef = useRef<'w' | 'b'>('w')
  const levelRef = useRef<BotLevel>(BOT_LEVELS[0])
  const thinkingRef = useRef(false)
  const hintRef = useRef<[string, string] | null>(null)
  const hintPendingRef = useRef(false)
  const requestIdRef = useRef(0)
  const mountedRef = useRef(true)

  const [snapshot, setSnapshot] = useState<BotGameSnapshot>(() => ({
    fen: DEFAULT_POSITION,
    sans: [],
    lastMove: null,
    playerColor: 'w',
    level: BOT_LEVELS[0],
    thinking: false,
    result: { over: false, text: '' },
    hint: null,
  }))

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      requestIdRef.current += 1
    }
  }, [])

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
    })
  }, [getChess])

  const requestBotMove = useCallback(
    (reqId: number, reqFen: string, botLevel: BotLevel) => {
      void engine
        .bestMove(reqFen, botLevel)
        .then((move) => {
          if (!mountedRef.current || requestIdRef.current !== reqId) {
            return
          }
          const chess = getChess()
          if (chess.fen() !== reqFen) {
            return
          }
          thinkingRef.current = false
          if (move) {
            try {
              chess.move({
                from: move.from,
                to: move.to,
                promotion: move.promotion,
              })
            } catch {
              // Ignore invalid engine move
            }
          }
          syncState()
        })
        .catch(() => {
          if (!mountedRef.current || requestIdRef.current !== reqId) {
            return
          }
          thinkingRef.current = false
          syncState()
        })
    },
    [engine, getChess, syncState],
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

      const postResult = gameResult(chess)
      const reqId = ++requestIdRef.current

      if (postResult.over) {
        thinkingRef.current = false
        syncState()
        return true
      }

      thinkingRef.current = true
      const postFen = chess.fen()
      syncState()
      requestBotMove(reqId, postFen, levelRef.current)
      return true
    },
    [engine, getChess, requestBotMove, syncState],
  )

  const newGame = useCallback(
    (opts: NewGameOptions) => {
      if (thinkingRef.current || hintPendingRef.current) {
        engine.cancel()
      }
      hintPendingRef.current = false
      hintRef.current = null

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

      const reqId = ++requestIdRef.current

      if (nextColor === 'b') {
        thinkingRef.current = true
        const startFen = freshChess.fen()
        syncState()
        requestBotMove(reqId, startFen, nextLevel)
      } else {
        thinkingRef.current = false
        syncState()
      }
    },
    [engine, requestBotMove, syncState],
  )

  const undo = useCallback(() => {
    const chess = getChess()
    const plyCount = chess.history().length
    const minPlies = playerColorRef.current === 'b' ? 2 : 1
    if (plyCount < minPlies) {
      return
    }

    requestIdRef.current += 1
    hintRef.current = null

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
  }, [engine, getChess, syncState])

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

  return {
    fen: snapshot.fen,
    sans: snapshot.sans,
    lastMove: snapshot.lastMove,
    playerColor: snapshot.playerColor,
    level: snapshot.level,
    thinking: snapshot.thinking,
    result: snapshot.result,
    hint: snapshot.hint,
    play,
    newGame,
    undo,
    showHint,
  }
}
