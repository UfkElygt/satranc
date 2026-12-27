import { describe, expect, it } from 'vitest'
import { LESSONS } from './lessons'
import {
  applyLessonReply,
  lessonExpectedMove,
  lessonHintSquare,
  playLessonMove,
  startLessonSession,
} from './session'
import type { Lesson } from './types'

const SINGLE_STEP_MATE: Lesson = {
  id: 'test-mate',
  chapterId: 'matlar',
  title: 'Test Mat',
  summary: 'Test',
  explanation: ['Satır 1', 'Satır 2'],
  introFen: '7k/p5pp/5Q2/8/8/8/8/1R2K3 w - - 0 1',
  exerciseFen: '7k/p5pp/5Q2/8/8/8/8/1R2K3 w - - 0 1',
  playerColor: 'w',
  prompt: 'Mat yap',
  steps: [
    {
      acceptedMoves: ['b1b8'],
      wrongHint: '8. yataydan mat ara.',
    },
  ],
  takeaway: 'Mat tamamlandı.',
  checkRule: 'checkmate',
}

const MULTI_STEP_LESSON: Lesson = {
  id: 'test-multi',
  chapterId: 'taktik',
  title: 'Test Çok Adım',
  summary: 'Test',
  explanation: ['Satır 1', 'Satır 2'],
  introFen: '4k3/5ppp/q7/3N4/8/8/5PPP/6K1 w - - 0 1',
  exerciseFen: '4k3/5ppp/q7/3N4/8/8/5PPP/6K1 w - - 0 1',
  playerColor: 'w',
  prompt: 'Çatal at ve veziri al',
  steps: [
    {
      acceptedMoves: ['d5c7'],
      reply: 'e8d7',
      wrongHint: 'c7 karesinden çatal at.',
    },
    {
      acceptedMoves: ['c7a6'],
      wrongHint: 'Veziri al.',
    },
  ],
  takeaway: 'Çatal kazandı.',
}

describe('lesson session', () => {
  it('completes a single-step lesson and accepts alternative checkmate when checkRule is checkmate', () => {
    const s0 = startLessonSession(SINGLE_STEP_MATE)
    expect(s0.status).toBe('playing')
    expect(s0.stepIndex).toBe(0)
    expect(s0.awaitingReply).toBe(false)
    expect(s0.mistakes).toBe(0)
    expect(s0.lastMove).toBeNull()
    expect(lessonHintSquare(s0)).toBe('b1')
    expect(lessonExpectedMove(s0)).toEqual({ from: 'b1', to: 'b8' })

    // Alternative checkmate f6f8 is accepted because checkRule === 'checkmate'
    const res = playLessonMove(s0, { from: 'f6', to: 'f8' })
    expect(res.result).toBe('completed')
    expect(res.session.status).toBe('completed')
    expect(res.session.lastMove).toEqual({ from: 'f6', to: 'f8' })
    expect(lessonHintSquare(res.session)).toBeNull()
    expect(lessonExpectedMove(res.session)).toBeNull()

    // No-op after completed
    const after = playLessonMove(res.session, { from: 'e1', to: 'd1' })
    expect(after.result).toBe('wrong')
    expect(after.session).toBe(res.session)
  })

  it('handles illegal moves without incrementing mistakes and returns wrongHint on wrong legal moves', () => {
    const s0 = startLessonSession(MULTI_STEP_LESSON)

    // Illegal move: unchanged session, mistakes still 0
    const illegal = playLessonMove(s0, { from: 'd5', to: 'a8' })
    expect(illegal.result).toBe('wrong')
    expect(illegal.session).toBe(s0)
    expect(illegal.session.mistakes).toBe(0)
    expect(illegal.hint).toBeUndefined()

    // Legal but wrong move: increments mistakes, keeps FEN, returns wrongHint
    const wrong = playLessonMove(s0, { from: 'd5', to: 'e3' })
    expect(wrong.result).toBe('wrong')
    expect(wrong.hint).toBe('c7 karesinden çatal at.')
    expect(wrong.session.mistakes).toBe(1)
    expect(wrong.session.fen).toBe(s0.fen)
    expect(wrong.session.stepIndex).toBe(0)
  })

  it('plays through a multi-step lesson with opponent reply and blocks input while awaitingReply', () => {
    const s0 = startLessonSession(MULTI_STEP_LESSON)

    const step1 = playLessonMove(s0, { from: 'd5', to: 'c7' })
    expect(step1.result).toBe('correct')
    expect(step1.session.status).toBe('playing')
    expect(step1.session.awaitingReply).toBe(true)
    expect(step1.session.stepIndex).toBe(0)
    expect(step1.session.lastMove).toEqual({ from: 'd5', to: 'c7' })
    expect(lessonHintSquare(step1.session)).toBeNull()
    expect(lessonExpectedMove(step1.session)).toBeNull()

    // Out-of-turn move while awaitingReply is ignored cleanly
    const blocked = playLessonMove(step1.session, { from: 'c7', to: 'a6' })
    expect(blocked.result).toBe('wrong')
    expect(blocked.session).toBe(step1.session)

    // Apply opponent reply
    const afterReply = applyLessonReply(step1.session)
    expect(afterReply.awaitingReply).toBe(false)
    expect(afterReply.stepIndex).toBe(1)
    expect(afterReply.lastMove).toEqual({ from: 'e8', to: 'd7' })
    expect(lessonHintSquare(afterReply)).toBe('c7')
    expect(lessonExpectedMove(afterReply)).toEqual({ from: 'c7', to: 'a6' })

    // Applying reply when not awaiting is a no-op
    expect(applyLessonReply(afterReply)).toBe(afterReply)

    // Step 2 completes the lesson
    const step2 = playLessonMove(afterReply, { from: 'c7', to: 'a6' })
    expect(step2.result).toBe('completed')
    expect(step2.session.status).toBe('completed')
    expect(step2.session.stepIndex).toBe(2)
    expect(step2.session.lastMove).toEqual({ from: 'c7', to: 'a6' })
  })

  it('handles promotion lesson moves including queen and rook promotions', () => {
    const promoLesson = LESSONS.find((l) => l.checkRule === 'promotion')
    expect(promoLesson).toBeDefined()

    const s0 = startLessonSession(promoLesson!)
    expect(lessonExpectedMove(s0)).toEqual({
      from: 'a7',
      to: 'a8',
      promotion: 'q',
    })

    // Under-promoting to knight fails with wrongHint
    const badPromo = playLessonMove(s0, {
      from: 'a7',
      to: 'a8',
      promotion: 'n',
    })
    expect(badPromo.result).toBe('wrong')
    expect(badPromo.hint).toBe(promoLesson!.steps[0].wrongHint)
    expect(badPromo.session.mistakes).toBe(1)

    // Promoting to rook is also accepted
    const rookPromo = playLessonMove(s0, {
      from: 'a7',
      to: 'a8',
      promotion: 'r',
    })
    expect(rookPromo.result).toBe('completed')
    expect(rookPromo.session.status).toBe('completed')
  })
})
