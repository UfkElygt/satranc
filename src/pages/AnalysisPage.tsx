import { DEFAULT_POSITION } from 'chess.js'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import {
  analyzeGame,
  parsePgnOrSans,
  type AnalyzedPly,
  type GameAnalysis,
} from '../analysis/analyzeGame'
import {
  fetchChessComGames,
  type ChessComGame,
} from '../analysis/chessCom'
import {
  badgeToneSquareTint,
  isSuboptimalLabel,
  MOVE_LABELS,
  moveLabelBadge,
  type MoveLabel,
} from '../analysis/classify'
import { Board, type BoardArrow, type SquareBadge } from '../components/Board'
import { ChessComImport } from '../components/ChessComImport'
import { EvalBar } from '../components/EvalBar'
import { Engine, type EngineMove, type EvalScore } from '../engine/engine'
import type { BotLevel } from '../engine/levels'
import { classifyMoveSound, isFenGameOver, playSound } from '../game/sound'
import { useSettings } from '../settings/SettingsContext'

export type AnalysisGameInput = {
  id: number
  sans: string[]
  orientation?: 'white' | 'black'
}

export type AnalysisPageProps = {
  game?: AnalysisGameInput | null
  engine?: Engine
  isActive?: boolean
  fetchChessCom?: (username: string) => Promise<ChessComGame[]>
}

type AnalysisJob = {
  jobId: number
  sans: string[]
  orientation: 'white' | 'black'
}

type RunState = {
  jobId: number
  status: 'analyzing' | 'done' | 'error'
  progress: { done: number; total: number }
  analysis: GameAnalysis | null
}

const ZERO_SCORE: EvalScore = { type: 'cp', value: 0 }
const BEST_MOVE_ARROW_COLOR = '#5c9a42'

function labelBadgeModifier(label: MoveLabel): string {
  return `move-badge--${moveLabelBadge(label).tone}`
}

function isDifferentMove(a: EngineMove, b: EngineMove): boolean {
  return (
    a.from !== b.from ||
    a.to !== b.to ||
    (a.promotion ?? undefined) !== (b.promotion ?? undefined)
  )
}

function canMoveNever(): boolean {
  return false
}

function onMoveNever(): boolean {
  return false
}

export function AnalysisPage({
  game,
  engine,
  isActive = true,
  fetchChessCom = fetchChessComGames,
}: AnalysisPageProps) {
  const { settings } = useSettings()
  const ownedEngineRef = useRef<Engine | null>(null)

  const internalEngine = useMemo<Engine>(() => {
    const ensure = (): Engine => {
      if (!ownedEngineRef.current) {
        ownedEngineRef.current = new Engine()
      }
      return ownedEngineRef.current
    }
    return {
      bestMove: (fen: string, level: BotLevel) => ensure().bestMove(fen, level),
      evaluate: (fen: string, opts?: { depth?: number }) =>
        ensure().evaluate(fen, opts),
      cancel: () => {
        ownedEngineRef.current?.cancel()
      },
      terminate: () => {
        ownedEngineRef.current?.terminate()
        ownedEngineRef.current = null
      },
    } as Engine
  }, [])

  useEffect(() => {
    if (engine) return
    if (!ownedEngineRef.current) {
      ownedEngineRef.current = new Engine()
    }
    return () => {
      ownedEngineRef.current?.terminate()
      ownedEngineRef.current = null
    }
  }, [engine])

  const activeEngine = engine ?? internalEngine

  const incomingGameId = game && game.sans.length > 0 ? game.id : null
  const [seenGameId, setSeenGameId] = useState<number | null>(incomingGameId)
  const [job, setJob] = useState<AnalysisJob | null>(() =>
    game && game.sans.length > 0
      ? {
          jobId: 1,
          sans: game.sans,
          orientation: game.orientation ?? 'white',
        }
      : null,
  )
  const [runState, setRunState] = useState<RunState | null>(null)
  const [selectedPlyState, setSelectedPlyState] = useState<{
    jobId: number
    ply: number
  } | null>(null)
  const [showBeforeState, setShowBeforeState] = useState<{
    jobId: number
    ply: number
  } | null>(null)
  const [pgnText, setPgnText] = useState('')
  const [pgnError, setPgnError] = useState<string | null>(null)

  if (incomingGameId !== seenGameId) {
    setSeenGameId(incomingGameId)
    setShowBeforeState(null)
    if (game && game.sans.length > 0) {
      setPgnError(null)
      setJob((prev) => ({
        jobId: (prev?.jobId ?? 0) + 1,
        sans: game.sans,
        orientation: game.orientation ?? 'white',
      }))
    }
  }

  useEffect(() => {
    if (!job) {
      return
    }
    const controller = new AbortController()
    const { jobId, sans } = job
    const total = sans.length

    void analyzeGame({
      sans,
      engine: activeEngine,
      signal: controller.signal,
      onProgress: (done, progressTotal) => {
        if (controller.signal.aborted) {
          return
        }
        setRunState({
          jobId,
          status: 'analyzing',
          progress: { done, total: progressTotal },
          analysis: null,
        })
      },
    })
      .then((result) => {
        if (controller.signal.aborted) {
          return
        }
        if (!result) {
          setRunState({
            jobId,
            status: 'error',
            progress: { done: 0, total },
            analysis: null,
          })
          return
        }
        setRunState({
          jobId,
          status: 'done',
          progress: { done: total, total },
          analysis: result,
        })
      })
      .catch(() => {
        if (controller.signal.aborted) {
          return
        }
        setRunState({
          jobId,
          status: 'error',
          progress: { done: 0, total },
          analysis: null,
        })
      })

    return () => {
      controller.abort()
    }
  }, [activeEngine, job])

  const activeOrientation = job?.orientation ?? 'white'
  const matchingRun = job && runState?.jobId === job.jobId ? runState : null
  const isAnalyzing =
    Boolean(job) && (!matchingRun || matchingRun.status === 'analyzing')
  const hasAnalysisError = matchingRun?.status === 'error'
  const currentAnalysis =
    matchingRun?.status === 'done' ? matchingRun.analysis : null
  const progress = matchingRun
    ? matchingRun.progress
    : { done: 0, total: job?.sans.length ?? 0 }

  const maxPly = currentAnalysis ? currentAnalysis.plies.length : 0
  const defaultPly = maxPly > 0 ? 1 : 0
  const rawSelectedPly =
    job && selectedPlyState?.jobId === job.jobId
      ? selectedPlyState.ply
      : defaultPly
  const effectivePly = currentAnalysis
    ? Math.min(Math.max(rawSelectedPly, 0), maxPly)
    : 0
  const effectivePlyRef = useRef<number>(effectivePly)
  useEffect(() => {
    effectivePlyRef.current = effectivePly
  }, [effectivePly])

  const selectPly = useCallback(
    (ply: number) => {
      if (!job) return
      const prevPly = effectivePlyRef.current
      effectivePlyRef.current = ply
      setShowBeforeState(null)
      setSelectedPlyState({ jobId: job.jobId, ply })
      if (ply >= 1 && ply !== prevPly && currentAnalysis) {
        const target = currentAnalysis.plies[ply - 1]
        if (target) {
          playSound(
            classifyMoveSound(
              { san: target.san },
              {
                isGameOver:
                  target.scoreAfter.type === 'checkmate' ||
                  isFenGameOver(target.fenAfter),
              },
            ),
            settings.soundEnabled,
          )
        }
      }
    },
    [currentAnalysis, job, settings.soundEnabled],
  )

  useEffect(() => {
    if (!isActive || !currentAnalysis || !job) {
      return
    }
    const totalPlies = currentAnalysis.plies.length

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) {
        return
      }
      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        selectPly(Math.max(0, effectivePlyRef.current - 1))
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        selectPly(Math.min(totalPlies, effectivePlyRef.current + 1))
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [currentAnalysis, isActive, job, selectPly])

  const selectedAnalyzedPly: AnalyzedPly | null =
    currentAnalysis && effectivePly >= 1
      ? (currentAnalysis.plies[effectivePly - 1] ?? null)
      : null

  const showBetterMove = Boolean(
    selectedAnalyzedPly &&
      isSuboptimalLabel(selectedAnalyzedPly.label) &&
      selectedAnalyzedPly.bestMove &&
      selectedAnalyzedPly.bestSan &&
      isDifferentMove(selectedAnalyzedPly.played, selectedAnalyzedPly.bestMove),
  )

  const showBefore = Boolean(
    showBetterMove &&
      job &&
      showBeforeState &&
      showBeforeState.jobId === job.jobId &&
      showBeforeState.ply === effectivePly,
  )

  const toggleShowBefore = useCallback(() => {
    if (!job) return
    setShowBeforeState((prev) =>
      prev && prev.jobId === job.jobId && prev.ply === effectivePly
        ? null
        : { jobId: job.jobId, ply: effectivePly },
    )
  }, [effectivePly, job])

  const currentFen = selectedAnalyzedPly
    ? showBefore
      ? selectedAnalyzedPly.fenBefore
      : selectedAnalyzedPly.fenAfter
    : (currentAnalysis?.startFen ?? DEFAULT_POSITION)

  const currentScore = selectedAnalyzedPly
    ? showBefore
      ? selectedAnalyzedPly.scoreBefore
      : selectedAnalyzedPly.scoreAfter
    : (currentAnalysis?.startScore ?? ZERO_SCORE)

  const currentLastMove = useMemo(
    () =>
      selectedAnalyzedPly && !showBefore
        ? {
            from: selectedAnalyzedPly.played.from,
            to: selectedAnalyzedPly.played.to,
          }
        : null,
    [selectedAnalyzedPly, showBefore],
  )

  const currentArrows = useMemo<BoardArrow[] | undefined>(() => {
    const arrowMove = selectedAnalyzedPly
      ? selectedAnalyzedPly.bestMove
      : currentAnalysis?.startBestMove
    if (!arrowMove) {
      return undefined
    }
    return [
      {
        from: arrowMove.from,
        to: arrowMove.to,
        color: BEST_MOVE_ARROW_COLOR,
      },
    ]
  }, [currentAnalysis, selectedAnalyzedPly])

  const currentSquareBadge = useMemo<SquareBadge | null>(() => {
    if (!selectedAnalyzedPly || showBefore) {
      return null
    }
    return {
      square: selectedAnalyzedPly.played.to,
      ...moveLabelBadge(selectedAnalyzedPly.label),
      label: selectedAnalyzedPly.label,
    }
  }, [selectedAnalyzedPly, showBefore])

  const movePairs = useMemo(() => {
    if (!currentAnalysis) {
      return []
    }
    const pairs: {
      moveNumber: number
      white: AnalyzedPly
      black?: AnalyzedPly
    }[] = []
    for (let i = 0; i < currentAnalysis.plies.length; i += 2) {
      const white = currentAnalysis.plies[i]
      if (!white) continue
      pairs.push({
        moveNumber: white.moveNumber,
        white,
        black: currentAnalysis.plies[i + 1],
      })
    }
    return pairs
  }, [currentAnalysis])

  const handleRetry = useCallback(() => {
    setShowBeforeState(null)
    setJob((prev) => (prev ? { ...prev, jobId: prev.jobId + 1 } : null))
  }, [])

  const startAnalysisJob = useCallback(
    (sans: string[], orientation: 'white' | 'black') => {
      setPgnError(null)
      setShowBeforeState(null)
      setJob((prev) => ({
        jobId: (prev?.jobId ?? 0) + 1,
        sans,
        orientation,
      }))
    },
    [],
  )

  const handlePgnSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      const parsed = parsePgnOrSans(pgnText)
      if (!parsed) {
        setPgnError('Geçersiz PGN.')
        return
      }
      startAnalysisJob(parsed, 'white')
    },
    [pgnText, startAnalysisJob],
  )

  const handleSelectChessComGame = useCallback(
    (selectedGame: ChessComGame) => {
      const parsed = parsePgnOrSans(selectedGame.pgn)
      if (!parsed) {
        setPgnError('Geçersiz PGN.')
        return
      }
      startAnalysisJob(
        parsed,
        selectedGame.playerColor === 'b' ? 'black' : 'white',
      )
    },
    [startAnalysisJob],
  )

  return (
    <>
      <main className="board-area" aria-label="Analiz tahtası">
        <div className="analysis-stage">
          <EvalBar score={currentScore} orientation={activeOrientation} />
          <Board
            id="analysis-board"
            boardKey={job?.jobId ?? 0}
            fen={currentFen}
            orientation={activeOrientation}
            canMove={canMoveNever}
            onMove={onMoveNever}
            lastMove={currentLastMove}
            lastMoveColor={
              selectedAnalyzedPly && !showBefore
                ? badgeToneSquareTint(
                    moveLabelBadge(selectedAnalyzedPly.label).tone,
                  )
                : undefined
            }
            arrows={currentArrows}
            squareBadge={currentSquareBadge}
          />
        </div>
      </main>
      <aside className="right-panel analysis-panel" aria-label="Oyun analizi">
        <h1 className="analysis-title">Oyun analizi</h1>

        {isAnalyzing ? (
          <p className="analysis-progress" role="status">
            Analiz ediliyor… ({progress.done} / {progress.total})
          </p>
        ) : null}

        {hasAnalysisError ? (
          <div className="bot-error-banner" role="alert">
            <p className="bot-error-text">Analiz tamamlanamadı.</p>
            <button
              type="button"
              className="bot-action-btn"
              onClick={handleRetry}
            >
              Tekrar dene
            </button>
          </div>
        ) : null}

        {!job && !currentAnalysis && !isAnalyzing && !hasAnalysisError ? (
          <p className="analysis-empty">
            Analiz edilecek oyun yok. Bota karşı bir oyun oynayın veya PGN
            yapıştırın.
          </p>
        ) : null}

        {currentAnalysis ? (
          <>
            <div className="analysis-detail" data-testid="analysis-detail">
              {selectedAnalyzedPly ? (
                <>
                  <div className="analysis-detail-header">
                    <span className="analysis-detail-move">
                      {selectedAnalyzedPly.color === 'w'
                        ? `${selectedAnalyzedPly.moveNumber}. ${selectedAnalyzedPly.san}`
                        : `${selectedAnalyzedPly.moveNumber}... ${selectedAnalyzedPly.san}`}
                    </span>
                    <span
                      className={`move-badge ${labelBadgeModifier(selectedAnalyzedPly.label)}`}
                    >
                      {moveLabelBadge(selectedAnalyzedPly.label).symbol}{' '}
                      {selectedAnalyzedPly.label}
                    </span>
                  </div>
                  {showBetterMove && selectedAnalyzedPly.bestSan ? (
                    <div className="analysis-better-row">
                      <p className="analysis-better">
                        Daha iyisi: {selectedAnalyzedPly.bestSan}
                      </p>
                      <button
                        type="button"
                        className={
                          showBefore
                            ? 'analysis-before-btn analysis-before-btn--active'
                            : 'analysis-before-btn'
                        }
                        aria-pressed={showBefore}
                        onClick={toggleShowBefore}
                      >
                        Hamle öncesini göster
                      </button>
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="analysis-detail-start">Başlangıç konumu</p>
              )}
            </div>

            <div className="analysis-nav">
              <button
                type="button"
                className="bot-action-btn"
                disabled={effectivePly <= 0}
                onClick={() => selectPly(0)}
              >
                İlk
              </button>
              <button
                type="button"
                className="bot-action-btn"
                disabled={effectivePly <= 0}
                onClick={() => selectPly(Math.max(0, effectivePly - 1))}
              >
                Önceki
              </button>
              <button
                type="button"
                className="bot-action-btn"
                disabled={effectivePly >= maxPly}
                onClick={() => selectPly(Math.min(maxPly, effectivePly + 1))}
              >
                Sonraki
              </button>
              <button
                type="button"
                className="bot-action-btn"
                disabled={effectivePly >= maxPly}
                onClick={() => selectPly(maxPly)}
              >
                Son
              </button>
            </div>

            <table className="analysis-summary" aria-label="Hamle özeti">
              <thead>
                <tr>
                  <th scope="col">Sınıf</th>
                  <th scope="col">Beyaz</th>
                  <th scope="col">Siyah</th>
                </tr>
              </thead>
              <tbody>
                {MOVE_LABELS.map((label) => (
                  <tr key={label}>
                    <th scope="row">
                      <span
                        className={`move-badge ${labelBadgeModifier(label)}`}
                      >
                        {label}
                      </span>
                    </th>
                    <td>{currentAnalysis.counts.w[label]}</td>
                    <td>{currentAnalysis.counts.b[label]}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ol className="analysis-move-list" aria-label="Analiz hamleleri">
              {movePairs.map((pair) => {
                const blackPly = pair.black
                return (
                  <li key={pair.moveNumber} className="analysis-move-row">
                    <span className="move-number">{pair.moveNumber}.</span>
                    <button
                      type="button"
                      className={
                        effectivePly === pair.white.ply
                          ? 'analysis-move-btn analysis-move-btn--active'
                          : 'analysis-move-btn'
                      }
                      aria-current={
                        effectivePly === pair.white.ply ? 'step' : undefined
                      }
                      onClick={() => selectPly(pair.white.ply)}
                    >
                      <span className="analysis-move-san">
                        {pair.white.san}
                      </span>
                      <span
                        className={`move-badge ${labelBadgeModifier(pair.white.label)}`}
                      >
                        {moveLabelBadge(pair.white.label).symbol}{' '}
                        {pair.white.label}
                      </span>
                    </button>
                    {blackPly ? (
                      <button
                        type="button"
                        className={
                          effectivePly === blackPly.ply
                            ? 'analysis-move-btn analysis-move-btn--active'
                            : 'analysis-move-btn'
                        }
                        aria-current={
                          effectivePly === blackPly.ply ? 'step' : undefined
                        }
                        onClick={() => selectPly(blackPly.ply)}
                      >
                        <span className="analysis-move-san">
                          {blackPly.san}
                        </span>
                        <span
                          className={`move-badge ${labelBadgeModifier(blackPly.label)}`}
                        >
                          {moveLabelBadge(blackPly.label).symbol}{' '}
                          {blackPly.label}
                        </span>
                      </button>
                    ) : (
                      <span />
                    )}
                  </li>
                )
              })}
            </ol>
          </>
        ) : null}

        <div className="analysis-imports">
          <ChessComImport
            fetchChessCom={fetchChessCom}
            onSelectGame={handleSelectChessComGame}
          />

          <form className="pgn-form" onSubmit={handlePgnSubmit}>
            <label className="settings-group-label" htmlFor="pgn-textarea">
              PGN ile analiz
            </label>
            <textarea
              id="pgn-textarea"
              className="pgn-textarea"
              aria-label="PGN metni"
              placeholder="1. e4 e5 2. Nf3 …"
              rows={3}
              value={pgnText}
              onChange={(event) => {
                setPgnText(event.target.value)
                if (pgnError) {
                  setPgnError(null)
                }
              }}
            />
            {pgnError ? (
              <p className="pgn-error" role="alert">
                {pgnError}
              </p>
            ) : null}
            <button type="submit" className="bot-primary-btn">
              PGN analiz et
            </button>
          </form>
        </div>
      </aside>
    </>
  )
}
