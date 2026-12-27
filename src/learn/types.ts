export type LessonChapterId =
  | 'ozel'
  | 'matlar'
  | 'taktik'
  | 'acilis'
  | 'acilis-beyaz'
  | 'acilis-siyah'
  | 'oyunsonu'

export type LessonChapter = {
  id: LessonChapterId
  title: string
  subtitle: string
}

export type LessonArrow = {
  from: string
  to: string
  color?: string
}

export type LessonStep = {
  /** Accepted UCI moves, e.g. 'e1g1', 'a7a8q' */
  acceptedMoves: string[]
  /** Optional opponent UCI reply played automatically after a correct move */
  reply?: string
  /** Helpful Turkish feedback shown when the learner plays a legal but wrong move */
  wrongHint: string
  /** Optional encouraging note shown when the step succeeds */
  successNote?: string
}

export type Lesson = {
  id: string
  chapterId: LessonChapterId
  title: string
  summary: string
  explanation: string[]
  introFen: string
  introArrows?: LessonArrow[]
  exerciseFen: string
  playerColor: 'w' | 'b'
  prompt: string
  steps: LessonStep[]
  takeaway: string
  checkRule?: 'castle' | 'enPassant' | 'promotion' | 'checkmate'
}

export type LearnProgress = {
  completedIds: string[]
}

export type LessonSession = {
  lesson: Lesson
  fen: string
  stepIndex: number
  awaitingReply: boolean
  status: 'playing' | 'completed'
  lastMove: { from: string; to: string } | null
  mistakes: number
}
