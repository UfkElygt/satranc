import { Chess, DEFAULT_POSITION } from 'chess.js'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Board, type BoardMove, type SquareBadge } from '../components/Board'
import { loadPuzzles } from '../puzzles/loadPuzzles'
import {
  DEFAULT_PROGRESS,
  loadProgress,
  saveProgress,
  type PuzzleProgress,
} from '../puzzles/progress'
import { updateRating, type RatingOutcome } from '../puzzles/rating'
import { pickPuzzle } from '../puzzles/select'
import {
  expectedMove,
  hintSquare as getHintSquare,
  opponentReply,
  playerMove,
  startSession,
  type PuzzleSession,
} from '../puzzles/session'
import { THEME_FILTERS } from '../puzzles/themes'
import type { Puzzle } from '../puzzles/types'

export type PuzzlePageProps = {
  puzzles?: Puzzle[]
  loader?: () => Promise<Puzzle[]>
  storage?: Storage
  replyDelayMs?: number
  random?: () => number
  isActive?: boolean
}

type FeedbackState = 'idle' | 'correct' | 'wrong' | 'solved' | 'solution'

const DEFAULT_REPLY_DELAY_MS = import.meta.env.MODE === 'test' ? 0 : 400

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

export function PuzzlePage({
  puzzles: puzzlesProp,
  loader = loadPuzzles,
  storage,
  replyDelayMs = DEFAULT_REPLY_DELAY_MS,
  random = Math.random,
}: PuzzlePageProps) {
  const activeStorage = useMemo(
    () => storage ?? getDefaultStorage(),
    [storage],
  )

  const initialProgress = useMemo<PuzzleProgress>(
    () =>
      activeStorage
        ? loadProgress(activeStorage)
        : { ...DEFAULT_PROGRESS, solvedIds: [] },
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

  const [feedback, setFeedback] = useState<FeedbackState>('idle')
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0)
  const [usedHint, setUsedHint] = useState<boolean>(false)
  const [replyPending, setReplyPending] = useState<boolean>(false)
  const [showingSolution, setShowingSolution] = useState<boolean>(false)
  const [ended, setEnded] = useState<boolean>(false)
  const [lastDelta, setLastDelta] = useState<number | null>(null)
  const [moveBadge, setMoveBadge] = useState<SquareBadge | null>(null)

  const outcomeAppliedRef = useRef<boolean>(false)
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set())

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

  useEffect(() => {
    return () => {
      clearTimers()
    }
  }, [clearTimers])

  const beginPuzzle = useCallback(
    (
      pool: Puzzle[],
      nextTheme: string,
      curProgress: PuzzleProgress,
      extraExcludeId?: string,
    ) => {
      clearTimers()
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
      setSession(picked ? startSession(picked) : null)
      setFeedback('idle')
      setHintLevel(0)
      setUsedHint(false)
      setReplyPending(false)
      setShowingSolution(false)
      setEnded(false)
      setLastDelta(null)
      setMoveBadge(null)
      outcomeAppliedRef.current = false
    },
    [clearTimers, random],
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

      const nextProgress: PuzzleProgress = {
        rating: nextRating,
        solvedIds: nextSolvedIds,
        streak: nextStreak,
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
    !replyPending &&
    !showingSolution &&
    session?.status === 'playing'

  const canMove = useCallback(
    (color: 'w' | 'b') => {
      if (!canInteract || !session) return false
      return color === session.playerColor
    },
    [canInteract, session],
  )

  const handleMove = useCallback(
    (move: BoardMove): boolean => {
      if (!canInteract || !session) {
        return false
      }

      const res = playerMove(session, move)
      if (res.result === 'wrong') {
        setSession(res.session)
        setFeedback('wrong')
        setMoveBadge({
          square: move.to,
          symbol: '??',
          label: 'Yanlış hamle',
          tone: 'blunder',
        })
        return false
      }

      setHintLevel(0)
      setSession(res.session)
      setMoveBadge({
        square: move.to,
        symbol: '!!',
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
        const replied = opponentReply(pendingSession)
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
    [applyOutcome, canInteract, replyDelayMs, scheduleTimer, session, usedHint],
  )

  const handleHint = useCallback(() => {
    if (!canInteract || !session) return
    setMoveBadge(null)
    setUsedHint(true)
    setHintLevel((prev) => (prev === 0 ? 1 : 2))
  }, [canInteract, session])

  const handleShowSolution = useCallback(() => {
    if (!canInteract || !session) return
    clearTimers()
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

      setSession(next)

      if (next.status === 'solved' || next.ply >= next.puzzle.moves.length) {
        finishSolution(next)
        return
      }

      scheduleTimer(() => step(next), replyDelayMs)
    }

    step(session)
  }, [applyOutcome, canInteract, clearTimers, replyDelayMs, scheduleTimer, session])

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
    const nextProgress = finalizePendingExit()
    beginPuzzle(allPuzzles, themeRef.current, nextProgress, session?.puzzle.id)
  }, [allPuzzles, beginPuzzle, clearTimers, finalizePendingExit, session])

  const handleThemeChange = useCallback(
    (nextTheme: string) => {
      themeRef.current = nextTheme
      setTheme(nextTheme)
      if (!allPuzzles) return
      clearTimers()
      const nextProgress = finalizePendingExit()
      beginPuzzle(allPuzzles, nextTheme, nextProgress, session?.puzzle.id)
    },
    [allPuzzles, beginPuzzle, clearTimers, finalizePendingExit, session],
  )

  const handleRetryLoad = useCallback(() => {
    setLoading(true)
    setLoadError(false)
    setLoadAttempt((n) => n + 1)
  }, [])

  const activeHintSquare = useMemo(() => {
    if (!canInteract || !session || hintLevel !== 1) return null
    return getHintSquare(session)
  }, [canInteract, hintLevel, session])

  const arrows = useMemo<[string, string][]>(() => {
    if (!canInteract || !session || hintLevel !== 2) return []
    const exp = expectedMove(session)
    return exp ? [[exp.from, exp.to]] : []
  }, [canInteract, hintLevel, session])

  const statusText = useMemo(() => {
    if (!session) return ''
    if (feedback === 'solved') return 'Çözüldü!'
    if (feedback === 'solution') return 'Çözüm gösterildi.'
    if (feedback === 'wrong') return 'Yanlış hamle. Tekrar dene.'
    if (feedback === 'correct') return 'Doğru! Devam et.'
    return session.playerColor === 'w'
      ? 'Beyaz oynar — en iyi hamleyi bul'
      : 'Siyah oynar — en iyi hamleyi bul'
  }, [feedback, session])

  const themeLabels = useMemo(() => {
    if (!session || !ended) return []
    return THEME_FILTERS.filter(
      (t) => t.id !== 'all' && session.puzzle.themes.includes(t.id),
    ).map((t) => t.label)
  }, [ended, session])

  const noopMove = useCallback(() => false, [])
  const neverMove = useCallback(() => false, [])

  return (
    <>
      <main className="board-area" aria-label="Satranç tahtası">
        <Board
          id="puzzle-board"
          boardKey={session?.puzzle.id ?? ''}
          fen={session ? session.fen : DEFAULT_POSITION}
          orientation={session?.playerColor === 'b' ? 'black' : 'white'}
          canMove={session ? canMove : neverMove}
          onMove={session ? handleMove : noopMove}
          lastMove={session ? session.lastMove : null}
          hintSquare={activeHintSquare}
          arrows={arrows}
          squareBadge={moveBadge}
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
                feedback === 'solved'
                  ? 'puzzle-status puzzle-status--solved'
                  : feedback === 'wrong'
                    ? 'puzzle-status puzzle-status--wrong'
                    : 'puzzle-status'
              }
              role="status"
            >
              {statusText}
            </p>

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
      </aside>
    </>
  )
}
