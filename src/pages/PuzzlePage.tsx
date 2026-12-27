import { Chess, DEFAULT_POSITION } from 'chess.js'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { badgeToneSquareTint } from '../analysis/classify'
import {
  Board,
  type BoardArrow,
  type BoardMove,
  type SquareBadge,
} from '../components/Board'
import { Engine, type EngineMove } from '../engine/engine'
import type { BotLevel } from '../engine/levels'
import { classifyMoveSound, playSound, type SoundType } from '../game/sound'
import { loadPuzzles } from '../puzzles/loadPuzzles'
import {
  DEFAULT_PROGRESS,
  loadProgress,
  saveProgress,
  type PuzzleProgress,
} from '../puzzles/progress'
import { updateRating, type RatingOutcome } from '../puzzles/rating'
import {
  describeRefutation,
  type WrongMoveRefutation,
} from '../puzzles/refutation'
import { pickPuzzle } from '../puzzles/select'
import {
  expectedMove,
  hintSquare as getHintSquare,
  opponentReply,
  playerMove,
  startSession,
  type PuzzleSession,
} from '../puzzles/session'
import { recordThemeResult, summarizeThemeStrengths } from '../puzzles/stats'
import { THEME_FILTERS } from '../puzzles/themes'
import type { Puzzle } from '../puzzles/types'
import { useSettings } from '../settings/SettingsContext'

export type PuzzlePageProps = {
  puzzles?: Puzzle[]
  loader?: () => Promise<Puzzle[]>
  storage?: Storage
  engine?: Pick<Engine, 'bestMove' | 'cancel' | 'terminate'>
  replyDelayMs?: number
  random?: () => number
  isActive?: boolean
}

type FeedbackState = 'idle' | 'correct' | 'wrong' | 'solved' | 'solution'

type WrongAttemptState = WrongMoveRefutation & {
  loading: boolean
}

const DEFAULT_REPLY_DELAY_MS = import.meta.env.MODE === 'test' ? 0 : 400
const REFUTATION_LEVEL: BotLevel = {
  id: 'refutation',
  name: 'Refutation',
  skill: 20,
  depth: 8,
}
const REFUTATION_ARROW_COLOR = '#e05a4f'

function getDefaultStorage(): Storage | undefined {
  try {
    return typeof window !== 'undefined' ? window.localStorage : undefined
  } catch {
    return undefined
  }
}

function formatDelta(delta: number): string {
  return delta > 0 ? `+${delta}` : `${delta}`
}

function classifyBoardMove(
  fen: string,
  move: { from: string; to: string; promotion?: string },
): SoundType {
  try {
    const chess = new Chess(fen)
    const applied = chess.move({
      from: move.from,
      to: move.to,
      promotion: move.promotion,
    })
    if (!applied) return 'move'
    return classifyMoveSound(applied, {
      inCheck: chess.inCheck(),
      isGameOver: chess.isGameOver(),
    })
  } catch {
    return 'move'
  }
}

function classifyUciMove(fen: string, uci: string | undefined): SoundType {
  if (!uci || uci.length < 4) return 'move'
  return classifyBoardMove(fen, {
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promotion: uci.length > 4 ? uci[4] : undefined,
  })
}

export function PuzzlePage({
  puzzles: puzzlesProp,
  loader = loadPuzzles,
  storage,
  engine,
  replyDelayMs = DEFAULT_REPLY_DELAY_MS,
  random = Math.random,
}: PuzzlePageProps) {
  const { settings } = useSettings()
  const soundEnabledRef = useRef<boolean>(settings.soundEnabled)
  useEffect(() => {
    soundEnabledRef.current = settings.soundEnabled
  }, [settings.soundEnabled])

  const activeStorage = useMemo(
    () => storage ?? getDefaultStorage(),
    [storage],
  )

  const initialProgress = useMemo<PuzzleProgress>(
    () =>
      activeStorage
        ? loadProgress(activeStorage)
        : { ...DEFAULT_PROGRESS, solvedIds: [], themeStats: {} },
    // Intentionally read storage only on initial mount / storage prop change
    [activeStorage],
  )

  const [progress, setProgress] = useState<PuzzleProgress>(initialProgress)
  const progressRef = useRef<PuzzleProgress>(initialProgress)

  const [allPuzzles, setAllPuzzles] = useState<Puzzle[] | null>(
    () => puzzlesProp ?? null,
  )
  const [loading, setLoading] = useState<boolean>(() => !puzzlesProp)
  const [loadError, setLoadError] = useState<boolean>(false)
  const [loadAttempt, setLoadAttempt] = useState<number>(0)

  const [theme, setTheme] = useState<string>('all')
  const themeRef = useRef<string>('all')

  const setupDelayMs = replyDelayMs > 0 ? Math.min(replyDelayMs, 260) : 0

  const [session, setSession] = useState<PuzzleSession | null>(() => {
    if (!puzzlesProp) return null
    const picked = pickPuzzle({
      puzzles: puzzlesProp,
      rating: initialProgress.rating,
      theme: 'all',
      excludeIds: new Set(initialProgress.solvedIds),
      random,
    })
    return picked ? startSession(picked) : null
  })

  const [setupPending, setSetupPending] = useState<boolean>(
    () => Boolean(puzzlesProp && setupDelayMs > 0),
  )
  const [feedback, setFeedback] = useState<FeedbackState>('idle')
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0)
  const [usedHint, setUsedHint] = useState<boolean>(false)
  const [replyPending, setReplyPending] = useState<boolean>(false)
  const [showingSolution, setShowingSolution] = useState<boolean>(false)
  const [ended, setEnded] = useState<boolean>(false)
  const [lastDelta, setLastDelta] = useState<number | null>(null)
  const [moveBadge, setMoveBadge] = useState<SquareBadge | null>(null)
  const [wrongAttempt, setWrongAttempt] = useState<WrongAttemptState | null>(
    null,
  )

  const outcomeAppliedRef = useRef<boolean>(false)
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set())
  const ownedEngineRef = useRef<Engine | null>(null)
  const mountedRef = useRef<boolean>(true)
  const refutationReqIdRef = useRef<number>(0)
  const refutationLoadingRef = useRef<boolean>(false)

  const clearTimers = useCallback(() => {
    for (const timer of timersRef.current) {
      clearTimeout(timer)
    }
    timersRef.current.clear()
  }, [])

  const scheduleTimer = useCallback((fn: () => void, delay: number) => {
    const id = setTimeout(() => {
      timersRef.current.delete(id)
      fn()
    }, delay)
    timersRef.current.add(id)
    return id
  }, [])

  const cancelRefutation = useCallback(() => {
    refutationReqIdRef.current += 1
    if (refutationLoadingRef.current) {
      refutationLoadingRef.current = false
      const active = engine ?? ownedEngineRef.current
      active?.cancel()
    }
    setWrongAttempt(null)
  }, [engine])

  useEffect(() => {
    if (engine && ownedEngineRef.current) {
      ownedEngineRef.current.terminate()
      ownedEngineRef.current = null
    }
    return () => {
      refutationReqIdRef.current += 1
      if (engine && refutationLoadingRef.current) {
        refutationLoadingRef.current = false
        engine.cancel()
      }
    }
  }, [engine])

  useEffect(() => {
    mountedRef.current = true
    if (puzzlesProp && setupDelayMs > 0) {
      scheduleTimer(() => {
        setSetupPending(false)
        playSound('move', soundEnabledRef.current)
      }, setupDelayMs)
    }
    return () => {
      mountedRef.current = false
      refutationReqIdRef.current += 1
      clearTimers()
      refutationLoadingRef.current = false
      ownedEngineRef.current?.terminate()
      ownedEngineRef.current = null
    }
  }, [clearTimers, puzzlesProp, scheduleTimer, setupDelayMs])

  const beginPuzzle = useCallback(
    (
      pool: Puzzle[],
      nextTheme: string,
      curProgress: PuzzleProgress,
      extraExcludeId?: string,
    ) => {
      clearTimers()
      cancelRefutation()
      const excludeIds = new Set(curProgress.solvedIds)
      if (extraExcludeId) {
        excludeIds.add(extraExcludeId)
      }
      const picked = pickPuzzle({
        puzzles: pool,
        rating: curProgress.rating,
        theme: nextTheme,
        excludeIds,
        random,
      })
      const nextSession = picked ? startSession(picked) : null
      setSession(nextSession)
      setFeedback('idle')
      setHintLevel(0)
      setUsedHint(false)
      setReplyPending(false)
      setShowingSolution(false)
      setEnded(false)
      setLastDelta(null)
      setMoveBadge(null)
      outcomeAppliedRef.current = false
      if (nextSession && setupDelayMs > 0) {
        setSetupPending(true)
        scheduleTimer(() => {
          setSetupPending(false)
          playSound('move', soundEnabledRef.current)
        }, setupDelayMs)
      } else {
        setSetupPending(false)
      }
    },
    [cancelRefutation, clearTimers, random, scheduleTimer, setupDelayMs],
  )

  useEffect(() => {
    if (puzzlesProp) {
      return
    }
    let cancelled = false
    loader()
      .then((loaded) => {
        if (cancelled) return
        setAllPuzzles(loaded)
        setLoading(false)
        setLoadError(false)
        beginPuzzle(loaded, themeRef.current, progressRef.current)
      })
      .catch(() => {
        if (cancelled) return
        setLoading(false)
        setLoadError(true)
      })
    return () => {
      cancelled = true
    }
  }, [puzzlesProp, loader, loadAttempt, beginPuzzle])

  const applyOutcome = useCallback(
    (puzzle: Puzzle, outcome: RatingOutcome): PuzzleProgress => {
      if (outcomeAppliedRef.current) {
        return progressRef.current
      }
      outcomeAppliedRef.current = true

      const cur = progressRef.current
      const nextRating = updateRating(cur.rating, puzzle.rating, outcome)
      const delta = nextRating - cur.rating
      const nextStreak = outcome === 'solved' ? cur.streak + 1 : 0
      const nextSolvedIds = cur.solvedIds.includes(puzzle.id)
        ? cur.solvedIds
        : [...cur.solvedIds, puzzle.id]
      const nextThemeStats = recordThemeResult(
        cur.themeStats,
        puzzle.themes,
        outcome === 'solved',
      )

      const nextProgress: PuzzleProgress = {
        rating: nextRating,
        solvedIds: nextSolvedIds,
        streak: nextStreak,
        themeStats: nextThemeStats,
      }

      progressRef.current = nextProgress
      setProgress(nextProgress)
      setLastDelta(delta)

      if (activeStorage) {
        saveProgress(activeStorage, nextProgress)
      }
      return nextProgress
    },
    [activeStorage],
  )

  const canInteract =
    Boolean(session) &&
    !ended &&
    !setupPending &&
    !replyPending &&
    !showingSolution &&
    session?.status === 'playing'

  const canMove = useCallback(
    (color: 'w' | 'b') => {
      if (!canInteract || !session || wrongAttempt) return false
      return color === session.playerColor
    },
    [canInteract, session, wrongAttempt],
  )

  const handleMove = useCallback(
    (move: BoardMove): boolean => {
      if (!canInteract || !session || wrongAttempt) {
        return false
      }

      const res = playerMove(session, move)
      if (res.result === 'wrong') {
        if (res.session.mistakes <= session.mistakes) {
          return false
        }

        const chessAfterWrong = new Chess(session.fen)
        const appliedWrong = chessAfterWrong.move({
          from: move.from,
          to: move.to,
          promotion: move.promotion,
        })
        if (!appliedWrong) {
          return false
        }

        const fenAfterWrong = chessAfterWrong.fen()
        const played = { from: move.from, to: move.to }

        playSound('wrong', settings.soundEnabled)
        setSession(res.session)
        setFeedback('wrong')
        setHintLevel(0)
        setMoveBadge(null)

        if (chessAfterWrong.isDraw() || chessAfterWrong.isStalemate()) {
          setWrongAttempt({
            fenAfterWrong,
            played,
            loading: false,
            refutationMove: null,
            explanation: 'Yanlış hamle — bu hamle berabere bırakıyor.',
          })
          return true
        }

        if (chessAfterWrong.isGameOver()) {
          const fallback = describeRefutation(fenAfterWrong, null)
          setWrongAttempt({
            fenAfterWrong,
            played,
            loading: false,
            refutationMove: fallback.refutationMove,
            explanation: fallback.explanation,
          })
          return true
        }

        let activeEngine: Pick<Engine, 'bestMove' | 'cancel' | 'terminate'> | null =
          null
        if (engine) {
          activeEngine = engine
        } else if (typeof Worker !== 'undefined') {
          if (!ownedEngineRef.current) {
            ownedEngineRef.current = new Engine()
          }
          activeEngine = ownedEngineRef.current
        }

        if (!activeEngine) {
          const fallback = describeRefutation(fenAfterWrong, null)
          setWrongAttempt({
            fenAfterWrong,
            played,
            loading: false,
            refutationMove: fallback.refutationMove,
            explanation: fallback.explanation,
          })
          return true
        }

        const reqId = refutationReqIdRef.current + 1
        refutationReqIdRef.current = reqId
        refutationLoadingRef.current = true

        setWrongAttempt({
          fenAfterWrong,
          played,
          loading: true,
          refutationMove: null,
          explanation: 'Rakibin yanıtı inceleniyor…',
        })

        let bestMovePromise: Promise<EngineMove | null>
        try {
          bestMovePromise = activeEngine.bestMove(
            fenAfterWrong,
            REFUTATION_LEVEL,
          )
        } catch {
          bestMovePromise = Promise.resolve(null)
        }

        bestMovePromise
          .then(
            (reply) => reply,
            () => null,
          )
          .then((reply) => {
            if (!mountedRef.current || refutationReqIdRef.current !== reqId) {
              return
            }
            refutationLoadingRef.current = false
            const described = describeRefutation(fenAfterWrong, reply)
            setWrongAttempt((prev) =>
              prev && prev.fenAfterWrong === fenAfterWrong
                ? {
                    ...prev,
                    loading: false,
                    refutationMove: described.refutationMove,
                    explanation: described.explanation,
                  }
                : prev,
            )
          })

        return true
      }

      playSound(classifyBoardMove(session.fen, move), settings.soundEnabled)
      setHintLevel(0)
      setSession(res.session)
      setMoveBadge({
        square: move.to,
        symbol: '✓',
        label: 'Doğru hamle',
        tone: 'best',
      })

      if (res.result === 'solved') {
        setFeedback('solved')
        setEnded(true)
        const outcome: RatingOutcome =
          res.session.mistakes > 0
            ? 'failed'
            : usedHint
              ? 'hinted'
              : 'solved'
        applyOutcome(res.session.puzzle, outcome)
        return true
      }

      setFeedback('correct')
      setReplyPending(true)
      const pendingSession = res.session
      scheduleTimer(() => {
        const replySound = classifyUciMove(
          pendingSession.fen,
          pendingSession.puzzle.moves[pendingSession.ply],
        )
        const replied = opponentReply(pendingSession)
        playSound(replySound, soundEnabledRef.current)
        setSession(replied)
        setReplyPending(false)
        if (replied.status !== 'solved') {
          setMoveBadge(null)
        }
        if (replied.status === 'solved') {
          setFeedback('solved')
          setEnded(true)
          const outcome: RatingOutcome =
            replied.mistakes > 0 ? 'failed' : usedHint ? 'hinted' : 'solved'
          applyOutcome(replied.puzzle, outcome)
        }
      }, replyDelayMs)

      return true
    },
    [
      applyOutcome,
      canInteract,
      engine,
      replyDelayMs,
      scheduleTimer,
      session,
      settings.soundEnabled,
      usedHint,
      wrongAttempt,
    ],
  )

  const handleRetryMove = useCallback(() => {
    cancelRefutation()
    setFeedback('idle')
  }, [cancelRefutation])

  const handleHint = useCallback(() => {
    if (!canInteract || !session) return
    cancelRefutation()
    setMoveBadge(null)
    setFeedback('idle')
    setUsedHint(true)
    setHintLevel((prev) => (prev === 0 ? 1 : 2))
  }, [canInteract, cancelRefutation, session])

  const handleShowSolution = useCallback(() => {
    if (!canInteract || !session) return
    clearTimers()
    cancelRefutation()
    setMoveBadge(null)
    setFeedback('idle')
    setHintLevel(0)
    setUsedHint(true)
    setShowingSolution(true)

    const finishSolution = (finalSession: PuzzleSession) => {
      setShowingSolution(false)
      setEnded(true)
      setFeedback('solution')
      applyOutcome(
        finalSession.puzzle,
        finalSession.mistakes > 0 ? 'failed' : 'hinted',
      )
    }

    const step = (cur: PuzzleSession) => {
      if (cur.status === 'solved' || cur.ply >= cur.puzzle.moves.length) {
        finishSolution(cur)
        return
      }

      const stepSound = classifyUciMove(cur.fen, cur.puzzle.moves[cur.ply])
      const chess = new Chess(cur.fen)
      let next: PuzzleSession
      if (chess.turn() === cur.playerColor) {
        const exp = expectedMove(cur)
        if (!exp) {
          finishSolution(cur)
          return
        }
        next = playerMove(cur, exp).session
      } else {
        next = opponentReply(cur)
      }

      playSound(stepSound, soundEnabledRef.current)
      setSession(next)

      if (next.status === 'solved' || next.ply >= next.puzzle.moves.length) {
        finishSolution(next)
        return
      }

      scheduleTimer(() => step(next), replyDelayMs)
    }

    step(session)
  }, [
    applyOutcome,
    canInteract,
    cancelRefutation,
    clearTimers,
    replyDelayMs,
    scheduleTimer,
    session,
  ])

  const finalizePendingExit = useCallback((): PuzzleProgress => {
    if (!session || ended || outcomeAppliedRef.current) {
      return progressRef.current
    }
    if (showingSolution) {
      return applyOutcome(
        session.puzzle,
        session.mistakes > 0 ? 'failed' : 'hinted',
      )
    }
    if (session.mistakes > 0 || session.ply > 1) {
      return applyOutcome(session.puzzle, 'failed')
    }
    return progressRef.current
  }, [applyOutcome, ended, session, showingSolution])

  const handleNextPuzzle = useCallback(() => {
    if (!allPuzzles) return
    clearTimers()
    cancelRefutation()
    const nextProgress = finalizePendingExit()
    beginPuzzle(allPuzzles, themeRef.current, nextProgress, session?.puzzle.id)
  }, [
    allPuzzles,
    beginPuzzle,
    cancelRefutation,
    clearTimers,
    finalizePendingExit,
    session,
  ])

  const handleThemeChange = useCallback(
    (nextTheme: string) => {
      themeRef.current = nextTheme
      setTheme(nextTheme)
      if (!allPuzzles) return
      clearTimers()
      cancelRefutation()
      const nextProgress = finalizePendingExit()
      beginPuzzle(allPuzzles, nextTheme, nextProgress, session?.puzzle.id)
    },
    [
      allPuzzles,
      beginPuzzle,
      cancelRefutation,
      clearTimers,
      finalizePendingExit,
      session,
    ],
  )

  const handleRetryLoad = useCallback(() => {
    setLoading(true)
    setLoadError(false)
    setLoadAttempt((n) => n + 1)
  }, [])

  const activeHintSquare = useMemo(() => {
    if (!canInteract || !session || wrongAttempt || hintLevel !== 1) return null
    return getHintSquare(session)
  }, [canInteract, hintLevel, session, wrongAttempt])

  const arrows = useMemo<BoardArrow[] | undefined>(() => {
    if (wrongAttempt) {
      return wrongAttempt.refutationMove
        ? [
            {
              from: wrongAttempt.refutationMove.from,
              to: wrongAttempt.refutationMove.to,
              color: REFUTATION_ARROW_COLOR,
            },
          ]
        : undefined
    }
    if (!canInteract || !session || hintLevel !== 2) return []
    const exp = expectedMove(session)
    return exp ? [[exp.from, exp.to]] : []
  }, [canInteract, hintLevel, session, wrongAttempt])

  const activeBadge = useMemo<SquareBadge | null>(() => {
    if (wrongAttempt) {
      return {
        square: wrongAttempt.played.to,
        symbol: '✕',
        label: 'Yanlış hamle',
        tone: 'blunder',
      }
    }
    return moveBadge
  }, [moveBadge, wrongAttempt])

  const activeLastMoveColor = useMemo(() => {
    if (wrongAttempt) {
      return badgeToneSquareTint('blunder')
    }
    if (moveBadge?.tone === 'best') {
      return badgeToneSquareTint('best')
    }
    return undefined
  }, [moveBadge, wrongAttempt])

  const statusText = useMemo(() => {
    if (!session) return ''
    if (wrongAttempt) return wrongAttempt.explanation
    if (feedback === 'solved') return 'Çözüldü!'
    if (feedback === 'solution') return 'Çözüm gösterildi.'
    if (feedback === 'correct') return 'Doğru! Devam et.'
    return session.playerColor === 'w'
      ? 'Beyaz oynar — en iyi hamleyi bul'
      : 'Siyah oynar — en iyi hamleyi bul'
  }, [feedback, session, wrongAttempt])

  const themeLabels = useMemo(() => {
    if (!session || !ended) return []
    return THEME_FILTERS.filter(
      (t) => t.id !== 'all' && session.puzzle.themes.includes(t.id),
    ).map((t) => t.label)
  }, [ended, session])

  const { strengths, weaknesses } = useMemo(
    () => summarizeThemeStrengths(progress.themeStats),
    [progress.themeStats],
  )

  const noopMove = useCallback(() => false, [])
  const neverMove = useCallback(() => false, [])

  return (
    <>
      <main className="board-area" aria-label="Satranç tahtası">
        <Board
          id="puzzle-board"
          boardKey={session?.puzzle.id ?? ''}
          fen={
            wrongAttempt
              ? wrongAttempt.fenAfterWrong
              : session
                ? setupPending
                  ? session.puzzle.fen
                  : session.fen
                : DEFAULT_POSITION
          }
          orientation={session?.playerColor === 'b' ? 'black' : 'white'}
          canMove={session && !wrongAttempt ? canMove : neverMove}
          onMove={session && !wrongAttempt ? handleMove : noopMove}
          lastMove={
            wrongAttempt
              ? wrongAttempt.played
              : session && !setupPending
                ? session.lastMove
                : null
          }
          lastMoveColor={activeLastMoveColor}
          hintSquare={activeHintSquare}
          arrows={arrows}
          squareBadge={activeBadge}
        />
      </main>
      <aside className="right-panel puzzle-panel" aria-label="Bulmacalar">
        <h1 className="puzzle-title">Bulmacalar</h1>

        <div className="puzzle-stats">
          <div className="puzzle-stat-row">
            <span>Puanın: {progress.rating}</span>
            {lastDelta !== null ? (
              <span
                className={
                  lastDelta > 0
                    ? 'puzzle-delta puzzle-delta--up'
                    : lastDelta < 0
                      ? 'puzzle-delta puzzle-delta--down'
                      : 'puzzle-delta'
                }
              >
                {formatDelta(lastDelta)}
              </span>
            ) : null}
          </div>
          <div className="puzzle-stat-row">
            <span>Seri: {progress.streak}</span>
          </div>
        </div>

        <label className="puzzle-theme-field">
          <span className="settings-group-label">Konu</span>
          <select
            className="puzzle-select"
            aria-label="Konu"
            value={theme}
            onChange={(e) => handleThemeChange(e.target.value)}
            disabled={loading || loadError}
          >
            {THEME_FILTERS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        {loading ? (
          <p className="puzzle-status" role="status">
            Bulmacalar yükleniyor…
          </p>
        ) : null}

        {loadError ? (
          <div className="bot-error-banner" role="alert">
            <p className="bot-error-text">Bulmacalar yüklenemedi.</p>
            <button
              type="button"
              className="bot-action-btn"
              onClick={handleRetryLoad}
            >
              Tekrar dene
            </button>
          </div>
        ) : null}

        {!loading && !loadError && session ? (
          <>
            <p
              className={
                wrongAttempt
                  ? 'puzzle-status puzzle-status--wrong'
                  : feedback === 'solved'
                    ? 'puzzle-status puzzle-status--solved'
                    : 'puzzle-status'
              }
              role="status"
            >
              {statusText}
            </p>

            {wrongAttempt ? (
              <button
                type="button"
                className="bot-action-btn puzzle-retry-btn"
                onClick={handleRetryMove}
              >
                Tekrar dene
              </button>
            ) : null}

            <div className="puzzle-actions">
              <button
                type="button"
                className="bot-action-btn"
                onClick={handleHint}
                disabled={!canInteract}
              >
                İpucu
              </button>
              <button
                type="button"
                className="bot-action-btn"
                onClick={handleShowSolution}
                disabled={!canInteract}
              >
                Çözümü göster
              </button>
            </div>

            <button
              type="button"
              className="bot-primary-btn"
              onClick={handleNextPuzzle}
            >
              Sonraki bulmaca
            </button>

            {ended ? (
              <div className="puzzle-meta">
                <p className="puzzle-meta-rating">
                  Bulmaca puanı: {session.puzzle.rating}
                </p>
                {themeLabels.length > 0 ? (
                  <div className="puzzle-theme-tags">
                    {themeLabels.map((label) => (
                      <span key={label} className="puzzle-theme-tag">
                        {label}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </>
        ) : null}

        <section
          className="puzzle-performance"
          aria-label="Konu performansın"
        >
          <h2 className="puzzle-performance-title">Konu performansın</h2>
          {strengths.length === 0 && weaknesses.length === 0 ? (
            <p className="puzzle-performance-empty">
              Birkaç bulmaca çözdükçe güçlü olduğun konular burada görünür.
            </p>
          ) : (
            <>
              {strengths.length > 0 ? (
                <div className="puzzle-performance-group">
                  <p className="puzzle-performance-subtitle puzzle-performance-subtitle--strength">
                    Güçlü yönlerin
                  </p>
                  <ul className="puzzle-performance-list">
                    {strengths.map((item) => (
                      <li key={item.id} className="puzzle-performance-item">
                        {item.label} (%{Math.round(item.accuracy * 100)} ·{' '}
                        {item.solved}/{item.attempted})
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {weaknesses.length > 0 ? (
                <div className="puzzle-performance-group">
                  <p className="puzzle-performance-subtitle puzzle-performance-subtitle--weakness">
                    Geliştirilebilir
                  </p>
                  <div className="puzzle-performance-list">
                    {weaknesses.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className="puzzle-performance-btn"
                        onClick={() => handleThemeChange(item.id)}
                        disabled={loading || loadError}
                      >
                        {item.label} (%{Math.round(item.accuracy * 100)} ·{' '}
                        {item.solved}/{item.attempted})
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          )}
        </section>
      </aside>
    </>
  )
}
