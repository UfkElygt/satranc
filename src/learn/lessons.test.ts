import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import {
  getNextLesson,
  isLessonUnlocked,
  LESSON_CHAPTERS,
  LESSONS,
} from './lessons'
import type { LessonChapterId } from './types'

function parseUci(uci: string): {
  from: string
  to: string
  promotion?: 'q' | 'r' | 'b' | 'n'
} {
  const from = uci.slice(0, 2)
  const to = uci.slice(2, 4)
  if (uci.length > 4) {
    return { from, to, promotion: uci[4] as 'q' | 'r' | 'b' | 'n' }
  }
  return { from, to }
}

describe('lesson curriculum', () => {
  it('defines 7 chapters in order and 25 lessons including White openings and Black defenses', () => {
    const expectedOrder: LessonChapterId[] = [
      'ozel',
      'matlar',
      'taktik',
      'acilis',
      'acilis-beyaz',
      'acilis-siyah',
      'oyunsonu',
    ]
    expect(LESSON_CHAPTERS.map((c) => c.id)).toEqual(expectedOrder)
    expect(LESSONS).toHaveLength(25)

    const ids = new Set(LESSONS.map((l) => l.id))
    expect(ids.size).toBe(25)

    const expectedCounts: Record<LessonChapterId, number> = {
      ozel: 3,
      matlar: 3,
      taktik: 3,
      acilis: 3,
      'acilis-beyaz': 5,
      'acilis-siyah': 5,
      oyunsonu: 3,
    }
    for (const chapterId of expectedOrder) {
      const chapterLessons = LESSONS.filter((l) => l.chapterId === chapterId)
      expect(chapterLessons).toHaveLength(expectedCounts[chapterId])
    }

    // Curriculum includes multi-step opening/defense lessons with opponent replies and Black-perspective lessons
    const multiStepLessons = LESSONS.filter((l) =>
      l.steps.some((s) => Boolean(s.reply)),
    )
    expect(multiStepLessons.length).toBeGreaterThanOrEqual(12)
    expect(LESSONS.filter((l) => l.playerColor === 'b').length).toBeGreaterThanOrEqual(6)
  })

  it('every lesson has valid FEN, legal moves, and verified rule properties', () => {
    for (const lesson of LESSONS) {
      expect(lesson.title.trim().length).toBeGreaterThan(0)
      expect(lesson.summary.trim().length).toBeGreaterThan(0)
      expect(lesson.explanation.length).toBeGreaterThanOrEqual(2)
      expect(lesson.prompt.trim().length).toBeGreaterThan(0)
      expect(lesson.takeaway.trim().length).toBeGreaterThan(0)
      expect(lesson.steps.length).toBeGreaterThanOrEqual(1)

      // introFen must be a legal chess position
      expect(() => new Chess(lesson.introFen)).not.toThrow()

      // Every teaching arrow must reference valid board squares
      for (const arrow of lesson.introArrows ?? []) {
        expect(arrow.from).toMatch(/^[a-h][1-8]$/)
        expect(arrow.to).toMatch(/^[a-h][1-8]$/)
      }

      // exerciseFen must be legal and match playerColor to move
      const chess = new Chess(lesson.exerciseFen)
      expect(chess.turn()).toBe(lesson.playerColor)

      let sawCastle = false
      let sawEnPassant = false
      let sawPromotion = false

      for (const step of lesson.steps) {
        expect(step.acceptedMoves.length).toBeGreaterThanOrEqual(1)
        expect(step.wrongHint.trim().length).toBeGreaterThan(0)

        // Verify every accepted move is legal in this position (and its reply, if any)
        for (const uci of step.acceptedMoves) {
          const clone = new Chess(chess.fen())
          const testMove = clone.move(parseUci(uci))
          expect(testMove).not.toBeNull()
          if (lesson.checkRule === 'promotion') {
            expect(testMove.isPromotion()).toBe(true)
          }
          if (lesson.checkRule === 'checkmate' && step === lesson.steps.at(-1)) {
            expect(clone.isCheckmate()).toBe(true)
          }
          if (step.reply) {
            expect(clone.move(parseUci(step.reply))).not.toBeNull()
          }
        }

        // Advance primary line
        const primaryMove = chess.move(parseUci(step.acceptedMoves[0]))
        expect(primaryMove).not.toBeNull()
        if (primaryMove.isKingsideCastle() || primaryMove.isQueensideCastle()) {
          sawCastle = true
        }
        if (primaryMove.isEnPassant()) {
          sawEnPassant = true
        }
        if (primaryMove.isPromotion()) {
          sawPromotion = true
        }

        if (step.reply) {
          const replyMove = chess.move(parseUci(step.reply))
          expect(replyMove).not.toBeNull()
        }
      }

      if (lesson.checkRule === 'castle') {
        expect(sawCastle).toBe(true)
      }
      if (lesson.checkRule === 'enPassant') {
        expect(sawEnPassant).toBe(true)
      }
      if (lesson.checkRule === 'promotion') {
        expect(sawPromotion).toBe(true)
      }
      if (lesson.checkRule === 'checkmate') {
        expect(chess.isCheckmate()).toBe(true)
      }
    }
  })

  it('verifies ozel-terfi-pat stalemate trap (h6h7) vs promotion checkmates (a7a8q, a7a8r)', () => {
    const lesson = LESSONS.find((l) => l.id === 'ozel-terfi-pat')
    expect(lesson).toBeDefined()

    const trapBoard = new Chess(lesson!.exerciseFen)
    const trapMove = trapBoard.move(parseUci('h6h7'))
    expect(trapMove).not.toBeNull()
    expect(trapBoard.isStalemate()).toBe(true)

    for (const promoUci of ['a7a8q', 'a7a8r']) {
      const winBoard = new Chess(lesson!.exerciseFen)
      const promoMove = winBoard.move(parseUci(promoUci))
      expect(promoMove).not.toBeNull()
      expect(promoMove.isPromotion()).toBe(true)
      expect(winBoard.isCheckmate()).toBe(true)
    }
  })

  it('unlocks first lesson of every chapter and unlocks subsequent chapter lessons sequentially', () => {
    const first = LESSONS[0].id
    const second = LESSONS[1].id
    const third = LESSONS[2].id

    expect(isLessonUnlocked(first, [])).toBe(true)
    expect(isLessonUnlocked(second, [])).toBe(false)
    expect(isLessonUnlocked(third, [])).toBe(false)
    expect(isLessonUnlocked('nonexistent-lesson', [])).toBe(false)

    // First lesson of every chapter (e.g. White openings & Black defenses) is unlocked immediately
    expect(isLessonUnlocked('acilis-italyan', [])).toBe(true)
    expect(isLessonUnlocked('acilis-ispanyol', [])).toBe(false)
    expect(isLessonUnlocked('savunma-sicilya', [])).toBe(true)
    expect(isLessonUnlocked('savunma-fransiz', [])).toBe(false)

    // Completing lesson 0 unlocks lesson 1, not lesson 2
    expect(isLessonUnlocked(second, [first])).toBe(true)
    expect(isLessonUnlocked(third, [first])).toBe(false)

    // Completing Italian unlocks Ruy Lopez
    expect(isLessonUnlocked('acilis-ispanyol', ['acilis-italyan'])).toBe(true)

    // Already completed lesson remains unlocked even if prior isn't listed
    expect(isLessonUnlocked(third, [third])).toBe(true)
  })

  it('returns the next lesson or null at the end of curriculum', () => {
    expect(getNextLesson(LESSONS[0].id)?.id).toBe(LESSONS[1].id)
    expect(getNextLesson(LESSONS[LESSONS.length - 1].id)).toBeNull()
    expect(getNextLesson('unknown-id')).toBeNull()
  })
})
