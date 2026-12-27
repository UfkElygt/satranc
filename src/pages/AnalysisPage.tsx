import { Chess, DEFAULT_POSITION } from 'chess.js'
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
  extractPgnPlayers,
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
} from '../analysis/classify'
import { BadgeGlyph } from '../components/BadgeGlyph'
import {
  Board,
  type BoardArrow,
  type BoardMove,
  type SquareBadge,
} from '../components/Board'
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
  whiteName?: string
  blackName?: string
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
  whiteName?: string
  blackName?: string
}

type RunState = {
  jobId: number
  status: 'analyzing' | 'done' | 'error'
  progress: { done: number; total: number }
  analysis: GameAnalysis | null
}

type VariationMove = {
  san: string
  from: string
  to: string
  fenAfter: string
}

type VariationState = {
  jobId: number
  baseFen: string
  baseScore: EvalScore
  moves: VariationMove[]
  score: EvalScore
  bestMove: EngineMove | null
  evaluating: boolean
}

const ZERO_SCORE: EvalScore = { type: 'cp', value: 0 }
const BEST_MOVE_ARROW_COLOR = '#5c9a42'
const VARIATION_EVAL_DEPTH = 12

function isDifferentMove(a: EngineMove, b: EngineMove): boolean {
  return (
    a.from !== b.from ||
    a.to !== b.to ||
    (a.promotion ?? undefined) !== (b.promotion ?? undefined)
  )
}

function terminalScoreForChess(chess: Chess): EvalScore | null {
  if (chess.isCheckmate()) {
    return { type: 'checkmate', winner: chess.turn() === 'w' ? 'b' : 'w' }
  }
  if (chess.isGameOver()) {
    return ZERO_SCORE
  }
  return null
}

function resolveMoveSan(
  fen: string,
  move: EngineMove | null | undefined,
): string | null {
  if (!move) {
    return null
  }
  try {
    const probe = new Chess(fen)
    return (
      probe.move(
        move.promotion
          ? { from: move.from, to: move.to, promotion: move.promotion }
          : { from: move.from, to: move.to },
      )?.san ?? null
    )
  } catch {
    return null
  }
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
          whiteName: game.whiteName,
          blackName: game.blackName,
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
  const [importsOpen, setImportsOpen] = useState<boolean>(
    () => !(game && game.sans.length > 0),
  )
  const [variation, setVariation] = useState<VariationState | null>(null)
  const moveListRef = useRef<HTMLOListElement | null>(null)
  const variationRef = useRef<VariationState | null>(null)
  const variationReqIdRef = useRef<number>(0)
  const variationEvaluatingRef = useRef<boolean>(false)
  const mountedRef = useRef<boolean>(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      variationReqIdRef.current += 1
      if (variationEvaluatingRef.current) {
        variationEvaluatingRef.current = false
        activeEngine.cancel()
      }
    }
  }, [activeEngine])

  useEffect(() => {
    variationRef.current = variation
  }, [variation])

  const clearVariation = useCallback(() => {
    variationReqIdRef.current += 1
    if (variationEvaluatingRef.current) {
      variationEvaluatingRef.current = false
      activeEngine.cancel()
    }
    variationRef.current = null
    setVariation(null)
  }, [activeEngine])

  if (incomingGameId !== seenGameId) {
    setSeenGameId(incomingGameId)
    setShowBeforeState(null)
    setVariation(null)
    if (game && game.sans.length > 0) {
      setPgnError(null)
      setImportsOpen(false)
      setJob((prev) => ({
        jobId: (prev?.jobId ?? 0) + 1,
        sans: game.sans,
        orientation: game.orientation ?? 'white',
        whiteName: game.whiteName,
        blackName: game.blackName,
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
      clearVariation()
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
    [clearVariation, currentAnalysis, job, settings.soundEnabled],
  )

  const evaluateVariationFen = useCallback(
    (fen: string, expectedJobId: number) => {
      const chess = new Chess(fen)
      const terminal = terminalScoreForChess(chess)
      if (terminal) {
        variationReqIdRef.current += 1
        variationEvaluatingRef.current = false
        setVariation((prev) =>
          prev && prev.jobId === expectedJobId
            ? { ...prev, score: terminal, bestMove: null, evaluating: false }
            : prev,
        )
        return
      }

      const reqId = ++variationReqIdRef.current
      if (variationEvaluatingRef.current) {
        activeEngine.cancel()
      }
      variationEvaluatingRef.current = true
      setVariation((prev) =>
        prev && prev.jobId === expectedJobId
          ? { ...prev, evaluating: true }
          : prev,
      )

      void activeEngine
        .evaluate(fen, { depth: VARIATION_EVAL_DEPTH })
        .then((result) => {
          if (!mountedRef.current || reqId !== variationReqIdRef.current) {
            return
          }
          variationEvaluatingRef.current = false
          setVariation((prev) =>
            prev && prev.jobId === expectedJobId
              ? {
                  ...prev,
                  score: result ? result.score : prev.score,
                  bestMove: result ? result.bestMove : null,
                  evaluating: false,
                }
              : prev,
          )
        })
        .catch(() => {
          if (!mountedRef.current || reqId !== variationReqIdRef.current) {
            return
          }
          variationEvaluatingRef.current = false
          setVariation((prev) =>
            prev && prev.jobId === expectedJobId
              ? { ...prev, bestMove: null, evaluating: false }
              : prev,
          )
        })
    },
    [activeEngine],
  )

  const handleUndoVariation = useCallback(() => {
    const cur = variationRef.current
    if (!cur || cur.moves.length === 0) {
      return
    }
    if (cur.moves.length === 1) {
      clearVariation()
      return
    }
    const nextMoves = cur.moves.slice(0, -1)
    const topMove = nextMoves[nextMoves.length - 1]
    const nextVar: VariationState = {
      ...cur,
      moves: nextMoves,
      bestMove: null,
      evaluating: true,
    }
    variationRef.current = nextVar
    setVariation(nextVar)
    evaluateVariationFen(topMove.fenAfter, cur.jobId)
  }, [clearVariation, evaluateVariationFen])

  useEffect(() => {
    if (!isActive) {
      return
    }
    const totalPlies = currentAnalysis ? currentAnalysis.plies.length : 0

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
        if (variationRef.current && variationRef.current.moves.length > 0) {
          event.preventDefault()
          handleUndoVariation()
        } else if (currentAnalysis && job) {
          event.preventDefault()
          selectPly(Math.max(0, effectivePlyRef.current - 1))
        }
      } else if (event.key === 'ArrowRight') {
        if (
          currentAnalysis &&
          job &&
          (!variationRef.current || variationRef.current.moves.length === 0)
        ) {
          event.preventDefault()
          selectPly(Math.min(totalPlies, effectivePlyRef.current + 1))
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [currentAnalysis, handleUndoVariation, isActive, job, selectPly])

  const selectedAnalyzedPly: AnalyzedPly | null =
    currentAnalysis && effectivePly >= 1
      ? (currentAnalysis.plies[effectivePly - 1] ?? null)
      : null

  const hasDifferentBestMove = Boolean(
    selectedAnalyzedPly &&
      selectedAnalyzedPly.bestMove &&
      selectedAnalyzedPly.bestSan &&
      isDifferentMove(selectedAnalyzedPly.played, selectedAnalyzedPly.bestMove),
  )

  const showBetterMove = Boolean(
    selectedAnalyzedPly &&
      isSuboptimalLabel(selectedAnalyzedPly.label) &&
      hasDifferentBestMove,
  )

  const showBefore = Boolean(
    hasDifferentBestMove &&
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

  const activeJobId = job?.jobId ?? 0
  const activeVariation =
    variation && variation.jobId === activeJobId && variation.moves.length > 0
      ? variation
      : null
  const inVariation = activeVariation !== null

  const mainFen = selectedAnalyzedPly
    ? showBefore
      ? selectedAnalyzedPly.fenBefore
      : selectedAnalyzedPly.fenAfter
    : (currentAnalysis?.startFen ?? DEFAULT_POSITION)

  const mainScore = selectedAnalyzedPly
    ? showBefore
      ? selectedAnalyzedPly.scoreBefore
      : selectedAnalyzedPly.scoreAfter
    : (currentAnalysis?.startScore ?? ZERO_SCORE)

  const currentFen = activeVariation
    ? activeVariation.moves[activeVariation.moves.length - 1].fenAfter
    : mainFen

  const currentScore = activeVariation ? activeVariation.score : mainScore

  const startBestSan = useMemo(
    () =>
      currentAnalysis
        ? resolveMoveSan(currentAnalysis.startFen, currentAnalysis.startBestMove)
        : null,
    [currentAnalysis],
  )

  const nextContinuationSan = useMemo(
    () =>
      selectedAnalyzedPly
        ? resolveMoveSan(
            selectedAnalyzedPly.fenAfter,
            selectedAnalyzedPly.bestMoveAfter,
          )
        : null,
    [selectedAnalyzedPly],
  )

  const variationBestSan = useMemo(
    () =>
      activeVariation && !activeVariation.evaluating
        ? resolveMoveSan(currentFen, activeVariation.bestMove)
        : null,
    [activeVariation, currentFen],
  )

  useEffect(() => {
    const listEl = moveListRef.current
    if (!listEl) return
    const activeBtn = listEl.querySelector<HTMLElement>(
      '.analysis-move-btn--active',
    )
    activeBtn?.scrollIntoView?.({ block: 'nearest' })
  }, [effectivePly])

  const currentLastMove = useMemo(() => {
    if (activeVariation) {
      const lastVar = activeVariation.moves[activeVariation.moves.length - 1]
      return { from: lastVar.from, to: lastVar.to }
    }
    return selectedAnalyzedPly && !showBefore
      ? {
          from: selectedAnalyzedPly.played.from,
          to: selectedAnalyzedPly.played.to,
        }
      : null
  }, [activeVariation, selectedAnalyzedPly, showBefore])

  const currentArrows = useMemo<BoardArrow[] | undefined>(() => {
    const arrowMove = activeVariation
      ? activeVariation.bestMove
      : selectedAnalyzedPly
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
  }, [activeVariation, currentAnalysis, selectedAnalyzedPly])

  const currentSquareBadge = useMemo<SquareBadge | null>(() => {
    if (activeVariation || !selectedAnalyzedPly || showBefore) {
      return null
    }
    return {
      square: selectedAnalyzedPly.played.to,
      ...moveLabelBadge(selectedAnalyzedPly.label),
      label: selectedAnalyzedPly.label,
    }
  }, [activeVariation, selectedAnalyzedPly, showBefore])

  const canMoveBoard = useCallback(() => !isAnalyzing, [isAnalyzing])

  const handleBoardMove = useCallback(
    (move: BoardMove): boolean => {
      if (isAnalyzing) {
        return false
      }
      const chess = new Chess(currentFen)
      let applied
      try {
        applied = chess.move({
          from: move.from,
          to: move.to,
          promotion: move.promotion,
        })
      } catch {
        return false
      }
      if (!applied) {
        return false
      }

      playSound(
        classifyMoveSound(applied, {
          inCheck: chess.inCheck(),
          isGameOver: chess.isGameOver(),
        }),
        settings.soundEnabled,
      )

      const nextFen = chess.fen()
      const newMove: VariationMove = {
        san: applied.san,
        from: applied.from,
        to: applied.to,
        fenAfter: nextFen,
      }
      const base =
        variationRef.current && variationRef.current.jobId === activeJobId
          ? variationRef.current
          : {
              jobId: activeJobId,
              baseFen: mainFen,
              baseScore: mainScore,
              moves: [],
              score: mainScore,
              bestMove: null,
              evaluating: false,
            }

      const nextVar: VariationState = {
        ...base,
        moves: [...base.moves, newMove],
        bestMove: null,
        evaluating: true,
      }
      variationRef.current = nextVar
      setVariation(nextVar)
      evaluateVariationFen(nextFen, activeJobId)
      return true
    },
    [
      activeJobId,
      currentFen,
      evaluateVariationFen,
      isAnalyzing,
      mainFen,
      mainScore,
      settings.soundEnabled,
    ],
  )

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
    clearVariation()
    setShowBeforeState(null)
    setJob((prev) => (prev ? { ...prev, jobId: prev.jobId + 1 } : null))
  }, [clearVariation])

  const startAnalysisJob = useCallback(
    (
      sans: string[],
      orientation: 'white' | 'black',
      players?: { whiteName?: string; blackName?: string },
    ) => {
      clearVariation()
      setPgnError(null)
      setShowBeforeState(null)
      setImportsOpen(false)
      setJob((prev) => ({
        jobId: (prev?.jobId ?? 0) + 1,
        sans,
        orientation,
        whiteName: players?.whiteName,
        blackName: players?.blackName,
      }))
    },
    [clearVariation],
  )

  const handlePgnSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      const parsed = parsePgnOrSans(pgnText)
      if (!parsed) {
        setPgnError('Geçersiz PGN.')
        return
      }
      const players = extractPgnPlayers(pgnText)
      startAnalysisJob(parsed, 'white', {
        whiteName: players.white,
        blackName: players.black,
      })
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
        {
          whiteName: selectedGame.white.username || undefined,
          blackName: selectedGame.black.username || undefined,
        },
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
            canMove={canMoveBoard}
            onMove={handleBoardMove}
            lastMove={currentLastMove}
            lastMoveColor={
              !inVariation && selectedAnalyzedPly && !showBefore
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
        <div className="analysis-header-row">
          <h1 className="analysis-title">Oyun analizi</h1>
          {job ? (
            <button
              type="button"
              className={
                importsOpen
                  ? 'bot-action-btn analysis-import-toggle analysis-import-toggle--active'
                  : 'bot-action-btn analysis-import-toggle'
              }
              aria-expanded={importsOpen}
              onClick={() => setImportsOpen((prev) => !prev)}
            >
              {importsOpen ? 'Kapat' : 'Oyun yükle'}
            </button>
          ) : null}
        </div>

        <div
          className={
            job
              ? 'analysis-imports analysis-imports--drawer'
              : 'analysis-imports'
          }
          hidden={Boolean(job) && !importsOpen}
          style={{
            display: Boolean(job) && !importsOpen ? 'none' : undefined,
          }}
        >
          {job ? (
            <div className="analysis-drawer-header">
              <span className="analysis-drawer-title">
                Başka oyun yükle (Chess.com / PGN)
              </span>
            </div>
          ) : null}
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

        {activeVariation ? (
          <div
            className="analysis-variation"
            role="region"
            aria-label="Deneme varyantı"
          >
            <div className="analysis-variation-header">
              <span className="analysis-variation-title">Deneme varyantı</span>
              {activeVariation.evaluating ? (
                <span className="analysis-variation-status">
                  Değerlendiriliyor…
                </span>
              ) : null}
            </div>
            <p className="analysis-variation-moves">
              {activeVariation.moves.map((m) => m.san).join(' ')}
            </p>
            {variationBestSan ? (
              <p className="analysis-best-line">
                En iyi hamle: <strong>{variationBestSan}</strong>
              </p>
            ) : null}
            <div className="analysis-variation-actions">
              <button
                type="button"
                className="bot-action-btn"
                onClick={handleUndoVariation}
              >
                Geri al
              </button>
              <button
                type="button"
                className="bot-action-btn"
                onClick={clearVariation}
              >
                {currentAnalysis ? 'Ana oyuna dön' : 'Tahtayı sıfırla'}
              </button>
            </div>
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
            <div
              className={
                selectedAnalyzedPly
                  ? `analysis-detail analysis-detail--${moveLabelBadge(selectedAnalyzedPly.label).tone}`
                  : 'analysis-detail'
              }
              data-testid="analysis-detail"
            >
              {selectedAnalyzedPly ? (
                <>
                  <div className="analysis-detail-header">
                    <span className="analysis-detail-move">
                      {selectedAnalyzedPly.color === 'w'
                        ? `${selectedAnalyzedPly.moveNumber}. ${selectedAnalyzedPly.san}`
                        : `${selectedAnalyzedPly.moveNumber}... ${selectedAnalyzedPly.san}`}
                    </span>
                    <span
                      className={`analysis-quality-pill analysis-quality-pill--${moveLabelBadge(selectedAnalyzedPly.label).tone}`}
                    >
                      <span
                        className={`badge-medallion badge-medallion--${moveLabelBadge(selectedAnalyzedPly.label).tone}`}
                      >
                        <BadgeGlyph
                          symbol={moveLabelBadge(selectedAnalyzedPly.label).symbol}
                        />
                      </span>
                      <span className="analysis-quality-text">
                        {selectedAnalyzedPly.label}
                      </span>
                    </span>
                  </div>
                  <div className="analysis-better-row">
                    {showBetterMove && selectedAnalyzedPly.bestSan ? (
                      <p className="analysis-better">
                        Daha iyisi: <strong>{selectedAnalyzedPly.bestSan}</strong>
                      </p>
                    ) : hasDifferentBestMove && selectedAnalyzedPly.bestSan ? (
                      <p className="analysis-best-line">
                        En iyi hamle:{' '}
                        <strong>{selectedAnalyzedPly.bestSan}</strong>
                      </p>
                    ) : (
                      <p className="analysis-best-line">
                        En iyi hamle:{' '}
                        <strong>
                          {selectedAnalyzedPly.bestSan ??
                            selectedAnalyzedPly.san}
                        </strong>
                        {nextContinuationSan
                          ? ` · Sonraki: ${nextContinuationSan}`
                          : ''}
                      </p>
                    )}
                    {hasDifferentBestMove && selectedAnalyzedPly.bestSan ? (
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
                    ) : null}
                  </div>
                </>
              ) : (
                <>
                  <p className="analysis-detail-start">Başlangıç konumu</p>
                  {startBestSan ? (
                    <p className="analysis-best-line">
                      En iyi hamle: <strong>{startBestSan}</strong>
                    </p>
                  ) : null}
                </>
              )}
            </div>

            <table className="analysis-summary" aria-label="Hamle özeti">
              <thead>
                <tr>
                  <th scope="col">Sınıf</th>
                  <th scope="col">
                    <span>Beyaz</span>
                    {job?.whiteName ? (
                      <span className="analysis-player-nick">
                        {' '}
                        ({job.whiteName})
                      </span>
                    ) : null}
                  </th>
                  <th scope="col">
                    <span>Siyah</span>
                    {job?.blackName ? (
                      <span className="analysis-player-nick">
                        {' '}
                        ({job.blackName})
                      </span>
                    ) : null}
                  </th>
                </tr>
              </thead>
              <tbody>
                {MOVE_LABELS.map((label) => {
                  const badge = moveLabelBadge(label)
                  return (
                    <tr key={label}>
                      <th scope="row">
                        <span className="analysis-summary-class">
                          <span
                            className={`badge-medallion badge-medallion--sm badge-medallion--${badge.tone}`}
                          >
                            <BadgeGlyph symbol={badge.symbol} />
                          </span>
                          <span>{label}</span>
                        </span>
                      </th>
                      <td>{currentAnalysis.counts.w[label]}</td>
                      <td>{currentAnalysis.counts.b[label]}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            <div className="analysis-move-card">
              <div className="analysis-move-table-head" aria-hidden="true">
                <span>#</span>
                <span className="analysis-col-player">
                  <span>Beyaz</span>
                  {job?.whiteName ? (
                    <span className="analysis-player-nick">
                      {' '}
                      ({job.whiteName})
                    </span>
                  ) : null}
                </span>
                <span className="analysis-col-player">
                  <span>Siyah</span>
                  {job?.blackName ? (
                    <span className="analysis-player-nick">
                      {' '}
                      ({job.blackName})
                    </span>
                  ) : null}
                </span>
              </div>
              <ol
                ref={moveListRef}
                className="analysis-move-list"
                aria-label="Analiz hamleleri"
              >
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
                        title={pair.white.label}
                        onClick={() => selectPly(pair.white.ply)}
                      >
                        <span className="analysis-move-san">
                          {pair.white.san}
                        </span>
                        <span
                          className={`badge-medallion badge-medallion--sm badge-medallion--${moveLabelBadge(pair.white.label).tone}`}
                        >
                          <BadgeGlyph
                            symbol={moveLabelBadge(pair.white.label).symbol}
                          />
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
                          title={blackPly.label}
                          onClick={() => selectPly(blackPly.ply)}
                        >
                          <span className="analysis-move-san">
                            {blackPly.san}
                          </span>
                          <span
                            className={`badge-medallion badge-medallion--sm badge-medallion--${moveLabelBadge(blackPly.label).tone}`}
                          >
                            <BadgeGlyph
                              symbol={moveLabelBadge(blackPly.label).symbol}
                            />
                          </span>
                        </button>
                      ) : (
                        <span />
                      )}
                    </li>
                  )
                })}
              </ol>
            </div>
          </>
        ) : null}

        {currentAnalysis ? (
          <div className="panel-footer">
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
                disabled={effectivePly <= 0 && !inVariation}
                onClick={() => {
                  if (inVariation) {
                    handleUndoVariation()
                  } else {
                    selectPly(Math.max(0, effectivePly - 1))
                  }
                }}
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
          </div>
        ) : null}
      </aside>
    </>
  )
}
