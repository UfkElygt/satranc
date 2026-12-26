import { act, renderHook } from '@testing-library/react'
import { DEFAULT_POSITION } from 'chess.js'
import { describe, expect, it, vi } from 'vitest'
import type { Engine, EngineMove } from '../engine/engine'
import { BOT_LEVELS, type BotLevel } from '../engine/levels'
import { useBotGame } from './useBotGame'

type PendingCall = {
  fen: string
  level: BotLevel
  resolve: (move: EngineMove | null) => void
  reject: (err?: unknown) => void
}

function createFakeEngine() {
  const calls: PendingCall[] = []
  const cancel = vi.fn()
  const terminate = vi.fn()

  const bestMove = vi.fn((fen: string, level: BotLevel) => {
    return new Promise<EngineMove | null>((resolve, reject) => {
      calls.push({ fen, level, resolve, reject })
    })
  })

  const engine = {
    bestMove,
    cancel,
    terminate,
  } as unknown as Engine

  return {
    engine,
    calls,
    bestMove,
    cancel,
    terminate,
    lastCall() {
      const call = calls[calls.length - 1]
      if (!call) throw new Error('Expected at least one bestMove call')
      return call
    },
  }
}

describe('useBotGame', () => {
  it('initializes with default white player, yeni level, start fen, and idle state', () => {
    const fake = createFakeEngine()
    const { result } = renderHook(() => useBotGame(fake.engine))

    expect(result.current.fen).toBe(DEFAULT_POSITION)
    expect(result.current.sans).toEqual([])
    expect(result.current.lastMove).toBeNull()
    expect(result.current.playerColor).toBe('w')
    expect(result.current.level).toEqual(BOT_LEVELS[0])
    expect(result.current.thinking).toBe(false)
    expect(result.current.result).toEqual({ over: false, text: '' })
    expect(result.current.hint).toBeNull()
    expect(fake.bestMove).not.toHaveBeenCalled()
  })

  it('bot replies after player move', async () => {
    const fake = createFakeEngine()
    const { result } = renderHook(() => useBotGame(fake.engine))

    let moved = false
    act(() => {
      moved = result.current.play({ from: 'e2', to: 'e4' })
    })

    expect(moved).toBe(true)
    expect(result.current.thinking).toBe(true)
    expect(result.current.sans).toEqual(['e4'])
    expect(result.current.lastMove).toEqual({ from: 'e2', to: 'e4' })

    const postPlayerFen = result.current.fen
    expect(fake.bestMove).toHaveBeenCalledTimes(1)
    expect(fake.lastCall().fen).toBe(postPlayerFen)
    expect(fake.lastCall().level.id).toBe('yeni')

    await act(async () => {
      fake.lastCall().resolve({ from: 'e7', to: 'e5' })
    })

    expect(result.current.thinking).toBe(false)
    expect(result.current.sans).toEqual(['e4', 'e5'])
    expect(result.current.lastMove).toEqual({ from: 'e7', to: 'e5' })
    expect(result.current.fen).toContain('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w')
  })

  it('ignores moves on bot turn, illegal moves, and after game over', async () => {
    const fake = createFakeEngine()
    const { result } = renderHook(() => useBotGame(fake.engine))

    // Illegal move on player turn
    let illegalAccepted = true
    act(() => {
      illegalAccepted = result.current.play({ from: 'e2', to: 'e5' })
    })
    expect(illegalAccepted).toBe(false)
    expect(result.current.fen).toBe(DEFAULT_POSITION)
    expect(fake.bestMove).not.toHaveBeenCalled()

    // Fool's mate: 1. f3 e5 2. g4 Qh4#
    act(() => {
      expect(result.current.play({ from: 'f2', to: 'f3' })).toBe(true)
    })
    const fenDuringThinking = result.current.fen

    // Attempt moves while bot is thinking
    let duringThinkingWhite = true
    let duringThinkingBlack = true
    act(() => {
      duringThinkingWhite = result.current.play({ from: 'g2', to: 'g4' })
      duringThinkingBlack = result.current.play({ from: 'e7', to: 'e5' })
    })
    expect(duringThinkingWhite).toBe(false)
    expect(duringThinkingBlack).toBe(false)
    expect(result.current.fen).toBe(fenDuringThinking)

    await act(async () => {
      fake.lastCall().resolve({ from: 'e7', to: 'e5' })
    })

    act(() => {
      expect(result.current.play({ from: 'g2', to: 'g4' })).toBe(true)
    })
    await act(async () => {
      fake.lastCall().resolve({ from: 'd8', to: 'h4' })
    })

    expect(result.current.result).toEqual({
      over: true,
      text: 'Mat — Siyah kazandı',
    })
    const mateFen = result.current.fen

    // Attempt move after game over
    let afterGameOver = true
    act(() => {
      afterGameOver = result.current.play({ from: 'a2', to: 'a3' })
    })
    expect(afterGameOver).toBe(false)
    expect(result.current.fen).toBe(mateFen)
  })

  it('does not query engine when player move ends the game and allows 1-ply undo', async () => {
    const fake = createFakeEngine()
    const { result } = renderHook(() => useBotGame(fake.engine))

    // Scholar's mate: 1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#
    act(() => {
      result.current.play({ from: 'e2', to: 'e4' })
    })
    await act(async () => {
      fake.lastCall().resolve({ from: 'e7', to: 'e5' })
    })
    act(() => {
      result.current.play({ from: 'f1', to: 'c4' })
    })
    await act(async () => {
      fake.lastCall().resolve({ from: 'b8', to: 'c6' })
    })
    act(() => {
      result.current.play({ from: 'd1', to: 'h5' })
    })
    await act(async () => {
      fake.lastCall().resolve({ from: 'g8', to: 'f6' })
    })

    const callsBeforeMate = fake.bestMove.mock.calls.length
    act(() => {
      expect(result.current.play({ from: 'h5', to: 'f7' })).toBe(true)
    })

    expect(result.current.thinking).toBe(false)
    expect(result.current.result).toEqual({
      over: true,
      text: 'Mat — Beyaz kazandı',
    })
    expect(fake.bestMove).toHaveBeenCalledTimes(callsBeforeMate)

    // Undo after player delivered mate pops 1 ply so it's player's turn again
    act(() => {
      result.current.undo()
    })
    expect(result.current.result.over).toBe(false)
    expect(result.current.sans).toEqual(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6'])
  })

  it('undo during thinking cancels engine, reverts player move, and ignores late reply', async () => {
    const fake = createFakeEngine()
    const { result } = renderHook(() => useBotGame(fake.engine))

    act(() => {
      result.current.play({ from: 'e2', to: 'e4' })
    })
    const staleCall = fake.lastCall()
    expect(result.current.thinking).toBe(true)

    act(() => {
      result.current.undo()
    })

    expect(fake.cancel).toHaveBeenCalledTimes(1)
    expect(result.current.thinking).toBe(false)
    expect(result.current.fen).toBe(DEFAULT_POSITION)
    expect(result.current.sans).toEqual([])
    expect(result.current.lastMove).toBeNull()

    // Late resolution from the cancelled search must be ignored
    await act(async () => {
      staleCall.resolve({ from: 'e7', to: 'e5' })
    })

    expect(result.current.fen).toBe(DEFAULT_POSITION)
    expect(result.current.sans).toEqual([])
    expect(result.current.thinking).toBe(false)
  })

  it('undo removes player+bot pair when not thinking and is no-op before player moves', async () => {
    const fake = createFakeEngine()
    const { result } = renderHook(() => useBotGame(fake.engine))

    // No-op at game start
    act(() => {
      result.current.undo()
    })
    expect(result.current.fen).toBe(DEFAULT_POSITION)
    expect(fake.cancel).not.toHaveBeenCalled()

    act(() => {
      result.current.play({ from: 'e2', to: 'e4' })
    })
    await act(async () => {
      fake.lastCall().resolve({ from: 'e7', to: 'e5' })
    })
    act(() => {
      result.current.play({ from: 'g1', to: 'f3' })
    })
    await act(async () => {
      fake.lastCall().resolve({ from: 'b8', to: 'c6' })
    })

    expect(result.current.sans).toEqual(['e4', 'e5', 'Nf3', 'Nc6'])

    act(() => {
      result.current.undo()
    })

    expect(result.current.sans).toEqual(['e4', 'e5'])
    expect(result.current.lastMove).toEqual({ from: 'e7', to: 'e5' })

    act(() => {
      result.current.undo()
    })

    expect(result.current.sans).toEqual([])
    expect(result.current.lastMove).toBeNull()
    expect(result.current.fen).toBe(DEFAULT_POSITION)
  })

  it('black player: asks engine immediately on start position and prevents undo before black moves', async () => {
    const fake = createFakeEngine()
    const { result } = renderHook(() => useBotGame(fake.engine))

    act(() => {
      result.current.newGame({ color: 'b', levelId: 'kolay' })
    })

    expect(result.current.playerColor).toBe('b')
    expect(result.current.level.id).toBe('kolay')
    expect(result.current.thinking).toBe(true)
    expect(fake.bestMove).toHaveBeenCalledTimes(1)
    expect(fake.lastCall().fen).toBe(DEFAULT_POSITION)
    expect(fake.lastCall().level.id).toBe('kolay')

    // Undo is no-op while bot makes opening move as white
    act(() => {
      result.current.undo()
    })
    expect(result.current.thinking).toBe(true)
    expect(fake.cancel).not.toHaveBeenCalled()

    await act(async () => {
      fake.lastCall().resolve({ from: 'e2', to: 'e4' })
    })

    expect(result.current.thinking).toBe(false)
    expect(result.current.sans).toEqual(['e4'])

    // Still no-op because black player hasn't moved yet (history.length === 1)
    act(() => {
      result.current.undo()
    })
    expect(result.current.sans).toEqual(['e4'])

    // Black makes first move
    act(() => {
      expect(result.current.play({ from: 'e7', to: 'e5' })).toBe(true)
    })
    await act(async () => {
      fake.lastCall().resolve({ from: 'g1', to: 'f3' })
    })
    expect(result.current.sans).toEqual(['e4', 'e5', 'Nf3'])

    // Undo pops bot's Nf3 and black's e5, leaving white's opening e4
    act(() => {
      result.current.undo()
    })
    expect(result.current.sans).toEqual(['e4'])
    expect(result.current.lastMove).toEqual({ from: 'e2', to: 'e4' })
  })

  it('newGame supports random color and discards stale replies from prior game', async () => {
    const fake = createFakeEngine()
    const { result } = renderHook(() => useBotGame(fake.engine))

    act(() => {
      result.current.play({ from: 'e2', to: 'e4' })
    })
    const oldGameCall = fake.lastCall()

    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0.8)
    act(() => {
      result.current.newGame({ color: 'random', levelId: 'zor' })
    })
    randomSpy.mockRestore()

    expect(fake.cancel).toHaveBeenCalledTimes(1)
    expect(result.current.playerColor).toBe('b')
    expect(result.current.level.id).toBe('zor')
    expect(result.current.thinking).toBe(true)

    // Old game's late reply must not mutate the new game
    await act(async () => {
      oldGameCall.resolve({ from: 'c7', to: 'c5' })
    })
    expect(result.current.sans).toEqual([])
    expect(result.current.fen).toBe(DEFAULT_POSITION)
  })

  it('hint queries engine at usta level without setting thinking, and clears on play, undo, or newGame', async () => {
    const fake = createFakeEngine()
    const { result } = renderHook(() => useBotGame(fake.engine))

    act(() => {
      result.current.showHint()
    })

    expect(result.current.thinking).toBe(false)
    expect(fake.bestMove).toHaveBeenCalledTimes(1)
    expect(fake.lastCall().fen).toBe(DEFAULT_POSITION)
    expect(fake.lastCall().level.id).toBe('usta')

    await act(async () => {
      fake.lastCall().resolve({ from: 'g1', to: 'f3' })
    })

    expect(result.current.hint).toEqual(['g1', 'f3'])

    // Cleared on next move
    act(() => {
      result.current.play({ from: 'e2', to: 'e4' })
    })
    expect(result.current.hint).toBeNull()

    // showHint ignored while thinking
    const callsDuringThinking = fake.bestMove.mock.calls.length
    act(() => {
      result.current.showHint()
    })
    expect(fake.bestMove).toHaveBeenCalledTimes(callsDuringThinking)

    await act(async () => {
      fake.lastCall().resolve({ from: 'e7', to: 'e5' })
    })

    // Stale hint discarded if user moves before hint resolves
    act(() => {
      result.current.showHint()
    })
    const staleHintCall = fake.lastCall()

    act(() => {
      result.current.play({ from: 'g1', to: 'f3' })
    })
    const botReplyCall = fake.lastCall()

    await act(async () => {
      staleHintCall.resolve({ from: 'd2', to: 'd4' })
    })
    expect(result.current.hint).toBeNull()

    await act(async () => {
      botReplyCall.resolve({ from: 'b8', to: 'c6' })
    })

    // Hint cleared on undo
    act(() => {
      result.current.showHint()
    })
    await act(async () => {
      fake.lastCall().resolve({ from: 'f1', to: 'b5' })
    })
    expect(result.current.hint).toEqual(['f1', 'b5'])

    act(() => {
      result.current.undo()
    })
    expect(result.current.hint).toBeNull()

    // Hint cleared on newGame
    act(() => {
      result.current.showHint()
    })
    await act(async () => {
      fake.lastCall().resolve({ from: 'd2', to: 'd4' })
    })
    expect(result.current.hint).toEqual(['d2', 'd4'])

    act(() => {
      result.current.newGame({ color: 'w', levelId: 'yeni' })
    })
    expect(result.current.hint).toBeNull()
  })

  it('supports player underpromotion and bot promotion moves, plus optional levelId in newGame', async () => {
    const fake = createFakeEngine()
    const { result } = renderHook(() => useBotGame(fake.engine))

    // 1. a4 b5 2. axb5 a6 3. bxa6 Nc6 4. a7 Nb8 5. axb8=N
    const pairs: [{ from: string; to: string }, { from: string; to: string }][] = [
      [{ from: 'a2', to: 'a4' }, { from: 'b7', to: 'b5' }],
      [{ from: 'a4', to: 'b5' }, { from: 'a7', to: 'a6' }],
      [{ from: 'b5', to: 'a6' }, { from: 'b8', to: 'c6' }],
      [{ from: 'a6', to: 'a7' }, { from: 'c6', to: 'b8' }],
    ]
    for (const [w, b] of pairs) {
      act(() => {
        expect(result.current.play(w)).toBe(true)
      })
      await act(async () => {
        fake.lastCall().resolve(b)
      })
    }

    act(() => {
      expect(
        result.current.play({ from: 'a7', to: 'b8', promotion: 'n' }),
      ).toBe(true)
    })
    expect(result.current.sans[result.current.sans.length - 1]).toBe('axb8=N')

    // Now test newGame({ color: 'b' }) omitting levelId and bot promoting on ply
    act(() => {
      result.current.newGame({ color: 'b' })
    })
    expect(result.current.playerColor).toBe('b')
    expect(result.current.level.id).toBe('yeni')

    // White bot promotes in 5 moves: 1. a4 b5 2. axb5 a6 3. bxa6 h6 4. a7 h5 5. axb8=Q
    const blackGamePairs: [
      { from: string; to: string },
      { from: string; to: string },
    ][] = [
      [{ from: 'a2', to: 'a4' }, { from: 'b7', to: 'b5' }],
      [{ from: 'a4', to: 'b5' }, { from: 'a7', to: 'a6' }],
      [{ from: 'b5', to: 'a6' }, { from: 'h7', to: 'h6' }],
      [{ from: 'a6', to: 'a7' }, { from: 'h6', to: 'h5' }],
    ]
    for (const [botW, playerB] of blackGamePairs) {
      await act(async () => {
        fake.lastCall().resolve(botW)
      })
      act(() => {
        expect(result.current.play(playerB)).toBe(true)
      })
    }
    await act(async () => {
      fake.lastCall().resolve({ from: 'a7', to: 'b8', promotion: 'q' })
    })
    expect(result.current.sans[result.current.sans.length - 1]).toBe('axb8=Q')
  })

  it('sets error when engine resolves null, rejects, or returns an illegal move, and recovers via retryBotMove', async () => {
    const fake = createFakeEngine()
    const { result } = renderHook(() => useBotGame(fake.engine))

    expect(result.current.error).toBeNull()

    act(() => {
      expect(result.current.play({ from: 'e2', to: 'e4' })).toBe(true)
    })
    const postPlayerFen = result.current.fen

    // 1. Engine resolves null
    await act(async () => {
      fake.lastCall().resolve(null)
    })
    expect(result.current.thinking).toBe(false)
    expect(result.current.error).toBe('Bot hamlesi hesaplanamadı.')
    expect(result.current.sans).toEqual(['e4'])

    // Retry clears error and re-queries engine
    act(() => {
      result.current.retryBotMove()
    })
    expect(result.current.error).toBeNull()
    expect(result.current.thinking).toBe(true)
    expect(fake.bestMove).toHaveBeenCalledTimes(2)
    expect(fake.lastCall().fen).toBe(postPlayerFen)

    // 2. Engine rejects
    await act(async () => {
      fake.lastCall().reject(new Error('worker error'))
    })
    expect(result.current.thinking).toBe(false)
    expect(result.current.error).toBe('Bot hamlesi hesaplanamadı.')

    // Retry again
    act(() => {
      result.current.retryBotMove()
    })
    expect(result.current.error).toBeNull()
    expect(result.current.thinking).toBe(true)
    expect(fake.bestMove).toHaveBeenCalledTimes(3)

    // 3. Engine returns illegal move for black
    await act(async () => {
      fake.lastCall().resolve({ from: 'e2', to: 'e4' })
    })
    expect(result.current.thinking).toBe(false)
    expect(result.current.error).toBe('Bot hamlesi hesaplanamadı.')

    // 4. Retry succeeds with legal move
    act(() => {
      result.current.retryBotMove()
    })
    expect(fake.bestMove).toHaveBeenCalledTimes(4)
    await act(async () => {
      fake.lastCall().resolve({ from: 'e7', to: 'e5' })
    })
    expect(result.current.thinking).toBe(false)
    expect(result.current.error).toBeNull()
    expect(result.current.sans).toEqual(['e4', 'e5'])
  })

  it('clears error on undo and newGame, ignores retryBotMove on player turn, and cancels on unmount', async () => {
    const fake = createFakeEngine()
    const { result, unmount } = renderHook(() => useBotGame(fake.engine))

    // No-op on player's turn
    act(() => {
      result.current.retryBotMove()
    })
    expect(fake.bestMove).not.toHaveBeenCalled()

    // Error cleared by undo
    act(() => {
      result.current.play({ from: 'e2', to: 'e4' })
    })
    await act(async () => {
      fake.lastCall().resolve(null)
    })
    expect(result.current.error).toBe('Bot hamlesi hesaplanamadı.')

    act(() => {
      result.current.undo()
    })
    expect(result.current.error).toBeNull()
    expect(result.current.fen).toBe(DEFAULT_POSITION)

    // Error cleared by newGame
    act(() => {
      result.current.play({ from: 'd2', to: 'd4' })
    })
    await act(async () => {
      fake.lastCall().resolve(null)
    })
    expect(result.current.error).toBe('Bot hamlesi hesaplanamadı.')

    act(() => {
      result.current.newGame({ color: 'w', levelId: 'kolay' })
    })
    expect(result.current.error).toBeNull()
    expect(result.current.fen).toBe(DEFAULT_POSITION)

    // In-flight request cancelled cleanly on unmount
    act(() => {
      result.current.play({ from: 'e2', to: 'e4' })
    })
    expect(result.current.thinking).toBe(true)
    unmount()
    expect(fake.cancel).toHaveBeenCalledTimes(1)
  })

  it('waits for botDelayMs before applying instant bot reply and cancels cleanly during delay', async () => {
    vi.useFakeTimers()
    try {
      const fake = createFakeEngine()
      const { result } = renderHook(() =>
        useBotGame(fake.engine, { botDelayMs: 320 }),
      )

      act(() => {
        result.current.play({ from: 'e2', to: 'e4' })
      })
      expect(result.current.thinking).toBe(true)

      await act(async () => {
        fake.lastCall().resolve({ from: 'e7', to: 'e5' })
      })

      // Not applied yet before delay elapses
      expect(result.current.thinking).toBe(true)
      expect(result.current.sans).toEqual(['e4'])

      act(() => {
        vi.advanceTimersByTime(320)
      })

      expect(result.current.thinking).toBe(false)
      expect(result.current.sans).toEqual(['e4', 'e5'])

      // Undo during delay cancels pending delayed move
      act(() => {
        result.current.play({ from: 'g1', to: 'f3' })
      })
      await act(async () => {
        fake.lastCall().resolve({ from: 'b8', to: 'c6' })
      })
      expect(result.current.thinking).toBe(true)

      act(() => {
        result.current.undo()
      })
      expect(result.current.thinking).toBe(false)
      expect(result.current.sans).toEqual(['e4', 'e5'])

      act(() => {
        vi.advanceTimersByTime(500)
      })
      expect(result.current.sans).toEqual(['e4', 'e5'])
    } finally {
      vi.useRealTimers()
    }
  })
})
