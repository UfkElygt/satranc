import { Chess } from 'chess.js'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { badgeToneSquareTint } from '../analysis/classify'
import {
  Board,
  type BoardArrow,
  type BoardMove,
  type SquareBadge,
} from '../components/Board'
import { classifyMoveSound, playSound, type SoundType } from '../game/sound'
import {
  getNextLesson,
  isLessonUnlocked,
  LESSON_CHAPTERS,
  LESSONS,
} from '../learn/lessons'
import {
  loadLearnProgress,
  markLessonCompleted,
  saveLearnProgress,
  type LearnProgress,
} from '../learn/progress'
import {
  applyLessonReply,
  lessonExpectedMove,
  lessonHintSquare,
  playLessonMove,
  startLessonSession,
  type LessonSession,
} from '../learn/session'
import type { Lesson } from '../learn/types'
import { useSettings } from '../settings/SettingsContext'

export type LearnPageProps = {
  storage?: Storage
  replyDelayMs?: number
}

type LessonPhase = 'intro' | 'practice'

type FeedbackState =
  | { kind: 'idle' }
  | { kind: 'wrong'; text: string }
  | { kind: 'correct'; note?: string }
  | { kind: 'completed' }

const DEFAULT_REPLY_DELAY_MS = import.meta.env.MODE === 'test' ? 0 : 400
const DEFAULT_INTRO_ARROW_COLOR = '#5c9a42'

function getDefaultStorage(): Storage | undefined {
  try {
    return typeof window !== 'undefined' ? window.localStorage : undefined
  } catch {
    return undefined
  }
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

export function LearnPage({
  storage,
  replyDelayMs = DEFAULT_REPLY_DELAY_MS,
}: LearnPageProps) {
  const { settings } = useSettings()
  const soundEnabledRef = useRef<boolean>(settings.soundEnabled)
  useEffect(() => {
    soundEnabledRef.current = settings.soundEnabled
  }, [settings.soundEnabled])

  const activeStorage = useMemo(
    () => storage ?? getDefaultStorage(),
    [storage],
  )

  const initialProgress = useMemo<LearnProgress>(
    () => loadLearnProgress(activeStorage),
    [activeStorage],
  )

  const [progress, setProgress] = useState<LearnProgress>(initialProgress)
  const progressRef = useRef<LearnProgress>(initialProgress)

  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null)
  const [phase, setPhase] = useState<LessonPhase>('intro')
  const [session, setSession] = useState<LessonSession | null>(null)
  const [resetKey, setResetKey] = useState<number>(0)
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0)
  const [feedback, setFeedback] = useState<FeedbackState>({ kind: 'idle' })
  const [moveBadge, setMoveBadge] = useState<SquareBadge | null>(null)
  const [wrongMove, setWrongMove] = useState<{
    from: string
    to: string
  } | null>(null)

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

  const completeLesson = useCallback(
    (lessonId: string) => {
      const next = markLessonCompleted(progressRef.current, lessonId)
      progressRef.current = next
      setProgress(next)
      if (activeStorage) {
        saveLearnProgress(activeStorage, next)
      }
    },
    [activeStorage],
  )

  const resetPracticeOverlays = useCallback(() => {
    setHintLevel(0)
    setFeedback({ kind: 'idle' })
    setMoveBadge(null)
    setWrongMove(null)
  }, [])

  const openLesson = useCallback(
    (lesson: Lesson) => {
      clearTimers()
      resetPracticeOverlays()
      setActiveLesson(lesson)
      setPhase('intro')
      setSession(null)
      setResetKey((k) => k + 1)
    },
    [clearTimers, resetPracticeOverlays],
  )

  const handleBackToList = useCallback(() => {
    clearTimers()
    resetPracticeOverlays()
    setActiveLesson(null)
    setPhase('intro')
    setSession(null)
  }, [clearTimers, resetPracticeOverlays])

  const handleStartPractice = useCallback(() => {
    if (!activeLesson) return
    clearTimers()
    resetPracticeOverlays()
    setSession(startLessonSession(activeLesson))
    setPhase('practice')
    setResetKey((k) => k + 1)
  }, [activeLesson, clearTimers, resetPracticeOverlays])

  const handleRestartPractice = useCallback(() => {
    if (!activeLesson) return
    clearTimers()
    resetPracticeOverlays()
    setSession(startLessonSession(activeLesson))
    setResetKey((k) => k + 1)
  }, [activeLesson, clearTimers, resetPracticeOverlays])

  const handleBackToIntro = useCallback(() => {
    clearTimers()
    resetPracticeOverlays()
    setPhase('intro')
    setSession(null)
  }, [clearTimers, resetPracticeOverlays])

  const nextLesson = useMemo(
    () => (activeLesson ? getNextLesson(activeLesson.id) : null),
    [activeLesson],
  )

  const handleNextLesson = useCallback(() => {
    if (!nextLesson) return
    openLesson(nextLesson)
  }, [nextLesson, openLesson])

  const canInteract =
    Boolean(activeLesson) &&
    phase === 'practice' &&
    Boolean(session) &&
    session?.status === 'playing' &&
    !session.awaitingReply

  const canMove = useCallback(
    (color: 'w' | 'b') => {
      if (!canInteract || !activeLesson) return false
      return color === activeLesson.playerColor
    },
    [activeLesson, canInteract],
  )

  const handleMove = useCallback(
    (move: BoardMove): boolean => {
      if (!canInteract || !activeLesson || !session) {
        return false
      }

      const res = playLessonMove(session, move)
      if (res.result === 'wrong') {
        if (res.session.mistakes <= session.mistakes) {
          return false
        }
        playSound('wrong', settings.soundEnabled)
        setSession(res.session)
        setWrongMove({ from: move.from, to: move.to })
        setMoveBadge(null)
        setHintLevel(0)
        setFeedback({
          kind: 'wrong',
          text: res.hint ?? 'Yanlış hamle. Tekrar dene.',
        })
        return false
      }

      playSound(classifyBoardMove(session.fen, move), settings.soundEnabled)
      setSession(res.session)
      setWrongMove(null)
      setHintLevel(0)
      setMoveBadge({
        square: move.to,
        symbol: '✓',
        label: 'Doğru hamle',
        tone: 'best',
      })

      if (res.result === 'completed') {
        completeLesson(activeLesson.id)
        setFeedback({ kind: 'completed' })
        return true
      }

      const currentStep = activeLesson.steps[session.stepIndex]
      setFeedback({ kind: 'correct', note: currentStep?.successNote })

      if (res.session.awaitingReply) {
        const pendingSession = res.session
        scheduleTimer(() => {
          const replySound = classifyUciMove(
            pendingSession.fen,
            activeLesson.steps[pendingSession.stepIndex]?.reply,
          )
          const replied = applyLessonReply(pendingSession)
          playSound(replySound, soundEnabledRef.current)
          setSession(replied)
          if (replied.status === 'completed') {
            completeLesson(replied.lesson.id)
            setFeedback({ kind: 'completed' })
          } else {
            setMoveBadge(null)
          }
        }, replyDelayMs)
      }

      return true
    },
    [
      activeLesson,
      canInteract,
      completeLesson,
      replyDelayMs,
      scheduleTimer,
      session,
      settings.soundEnabled,
    ],
  )

  const handleHint = useCallback(() => {
    if (!canInteract || !session) return
    setWrongMove(null)
    setMoveBadge(null)
    setFeedback((prev) => (prev.kind === 'wrong' ? { kind: 'idle' } : prev))
    setHintLevel((prev) => (prev === 0 ? 1 : 2))
  }, [canInteract, session])

  const previewLesson = useMemo(() => {
    const firstUnlockedIncomplete = LESSONS.find(
      (lesson) =>
        isLessonUnlocked(lesson.id, progress.completedIds) &&
        !progress.completedIds.includes(lesson.id),
    )
    return firstUnlockedIncomplete ?? LESSONS[0]
  }, [progress.completedIds])

  const activeChapter = useMemo(
    () =>
      activeLesson
        ? (LESSON_CHAPTERS.find((c) => c.id === activeLesson.chapterId) ??
          null)
        : null,
    [activeLesson],
  )

  const boardArrows = useMemo<BoardArrow[] | undefined>(() => {
    if (!activeLesson) {
      return undefined
    }
    if (phase === 'intro') {
      return activeLesson.introArrows?.map((a) => ({
        from: a.from,
        to: a.to,
        color: a.color ?? DEFAULT_INTRO_ARROW_COLOR,
      }))
    }
    if (!canInteract || !session || hintLevel !== 2) {
      return []
    }
    const exp = lessonExpectedMove(session)
    return exp ? [[exp.from, exp.to]] : []
  }, [activeLesson, canInteract, hintLevel, phase, session])

  const activeHintSquare = useMemo(() => {
    if (!canInteract || !session || hintLevel !== 1) return null
    return lessonHintSquare(session)
  }, [canInteract, hintLevel, session])

  const activeBadge = useMemo<SquareBadge | null>(() => {
    if (!activeLesson || phase !== 'practice') return null
    if (wrongMove) {
      return {
        square: wrongMove.to,
        symbol: '✕',
        label: 'Yanlış hamle',
        tone: 'blunder',
      }
    }
    return moveBadge
  }, [activeLesson, moveBadge, phase, wrongMove])

  const activeLastMove = useMemo(() => {
    if (!activeLesson || phase !== 'practice' || !session) return null
    if (wrongMove) return wrongMove
    return session.lastMove
  }, [activeLesson, phase, session, wrongMove])

  const activeLastMoveColor = useMemo(() => {
    if (!activeLesson || phase !== 'practice') return undefined
    if (wrongMove) return badgeToneSquareTint('blunder')
    if (moveBadge?.tone === 'best') return badgeToneSquareTint('best')
    return undefined
  }, [activeLesson, moveBadge, phase, wrongMove])

  const neverMove = useCallback(() => false, [])
  const noopMove = useCallback(() => false, [])

  const boardLesson = activeLesson ?? previewLesson
  const isPractice = Boolean(activeLesson && phase === 'practice' && session)
  const boardKey = !activeLesson
    ? `preview:${previewLesson.id}`
    : phase === 'intro'
      ? `${activeLesson.id}:intro`
      : `${activeLesson.id}:practice:${resetKey}`
  const boardFen =
    isPractice && session ? session.fen : boardLesson.introFen
  const boardOrientation =
    boardLesson.playerColor === 'b' ? 'black' : 'white'

  return (
    <>
      <main className="board-area" aria-label="Satranç tahtası">
        <Board
          id="learn-board"
          boardKey={boardKey}
          fen={boardFen}
          orientation={boardOrientation}
          canMove={isPractice ? canMove : neverMove}
          onMove={isPractice ? handleMove : noopMove}
          lastMove={activeLastMove}
          lastMoveColor={activeLastMoveColor}
          hintSquare={activeHintSquare}
          arrows={boardArrows}
          squareBadge={activeBadge}
        />
      </main>
      <aside className="right-panel learn-panel" aria-label="Öğren">
        <div className="learn-header">
          <h1 className="learn-title">Öğren</h1>
          <p className="learn-progress">
            Tamamlanan: {progress.completedIds.length} / {LESSONS.length}
          </p>
        </div>

        {!activeLesson ? (
          <div className="learn-chapter-list">
            {LESSON_CHAPTERS.map((chapter) => {
              const chapterLessons = LESSONS.filter(
                (lesson) => lesson.chapterId === chapter.id,
              )
              return (
                <section key={chapter.id} className="learn-chapter">
                  <h2 className="learn-chapter-title">{chapter.title}</h2>
                  <p className="learn-chapter-subtitle">{chapter.subtitle}</p>
                  <ul className="learn-lesson-list">
                    {chapterLessons.map((lesson) => {
                      const completed = progress.completedIds.includes(
                        lesson.id,
                      )
                      const unlocked = isLessonUnlocked(
                        lesson.id,
                        progress.completedIds,
                      )
                      return (
                        <li key={lesson.id} className="learn-lesson-item">
                          <button
                            type="button"
                            className={
                              completed
                                ? 'learn-lesson-btn learn-lesson-btn--done'
                                : 'learn-lesson-btn'
                            }
                            disabled={!unlocked}
                            onClick={() => openLesson(lesson)}
                          >
                            <span className="learn-lesson-top">
                              <span className="learn-lesson-name">
                                {lesson.title}
                              </span>
                              <span
                                className={
                                  completed
                                    ? 'learn-lesson-status learn-lesson-status--done'
                                    : unlocked
                                      ? 'learn-lesson-status learn-lesson-status--open'
                                      : 'learn-lesson-status learn-lesson-status--locked'
                                }
                              >
                                {completed
                                  ? '✓ Tamamlandı'
                                  : unlocked
                                    ? 'Açık'
                                    : 'Kilitli'}
                              </span>
                            </span>
                            <span className="learn-lesson-summary">
                              {lesson.summary}
                            </span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              )
            })}
          </div>
        ) : (
          <div className="learn-active">
            <button
              type="button"
              className="bot-action-btn learn-back-btn"
              onClick={handleBackToList}
            >
              ← Ders listesi
            </button>

            <div className="learn-active-header">
              {activeChapter ? (
                <p className="learn-active-chapter">{activeChapter.title}</p>
              ) : null}
              <h2 className="learn-active-title">{activeLesson.title}</h2>
            </div>

            {phase === 'intro' ? (
              <>
                <div className="learn-explanation">
                  {activeLesson.explanation.map((paragraph, idx) => (
                    <p key={idx} className="learn-paragraph">
                      {paragraph}
                    </p>
                  ))}
                </div>
                <button
                  type="button"
                  className="bot-primary-btn"
                  onClick={handleStartPractice}
                >
                  Alıştırmaya geç
                </button>
              </>
            ) : (
              <>
                <p className="learn-prompt">{activeLesson.prompt}</p>

                {feedback.kind === 'wrong' ? (
                  <p
                    className="learn-feedback learn-feedback--wrong"
                    role="status"
                  >
                    {feedback.text}
                  </p>
                ) : feedback.kind === 'correct' ? (
                  <div
                    className="learn-feedback learn-feedback--correct"
                    role="status"
                  >
                    <p className="learn-feedback-title">Doğru! Devam et.</p>
                    {feedback.note ? (
                      <p className="learn-feedback-note">{feedback.note}</p>
                    ) : null}
                  </div>
                ) : feedback.kind === 'completed' ? (
                  <div
                    className="learn-feedback learn-feedback--completed"
                    role="status"
                  >
                    <p className="learn-feedback-title">Ders tamamlandı!</p>
                    <p className="learn-takeaway">{activeLesson.takeaway}</p>
                  </div>
                ) : null}

                <div className="learn-actions">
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
                    onClick={handleRestartPractice}
                  >
                    Tekrar başlat
                  </button>
                  <button
                    type="button"
                    className="bot-action-btn learn-actions-full"
                    onClick={handleBackToIntro}
                  >
                    Anlatıma dön
                  </button>
                </div>

                {session?.status === 'completed' ? (
                  <div className="learn-complete-actions">
                    {nextLesson ? (
                      <button
                        type="button"
                        className="bot-primary-btn"
                        onClick={handleNextLesson}
                      >
                        Sonraki ders
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="bot-action-btn"
                      onClick={handleBackToList}
                    >
                      Ders listesi
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        )}
      </aside>
    </>
  )
}
