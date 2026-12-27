import { Chess } from 'chess.js'
import { describe, expect, it, vi } from 'vitest'
import type { Engine, PositionEvaluation } from '../engine/engine'
import { analyzeGame, parsePgnOrSans } from './analyzeGame'

describe('parsePgnOrSans', () => {
  it('parses valid PGN with headers and result token', () => {
    const pgn = [
      '[Event "Casual Game"]',
      '[Site "Local"]',
      '[Result "1-0"]',
      '',
      '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 1-0',
    ].join('\n')

    expect(parsePgnOrSans(pgn)).toEqual([
      'e4',
      'e5',
      'Nf3',
      'Nc6',
      'Bb5',
      'a6',
    ])
  })

  it('parses space-separated moves with or without move numbers', () => {
    expect(parsePgnOrSans('1. e4 e5 2. Nf3')).toEqual(['e4', 'e5', 'Nf3'])
    expect(parsePgnOrSans('e4 e5 Nf3')).toEqual(['e4', 'e5', 'Nf3'])
  })

  it('returns null for empty, result-only, or invalid strings', () => {
    expect(parsePgnOrSans('')).toBeNull()
    expect(parsePgnOrSans('   \n  ')).toBeNull()
    expect(parsePgnOrSans('1-0')).toBeNull()
    expect(parsePgnOrSans('not valid chess moves')).toBeNull()
    expect(parsePgnOrSans('1. e4 e5 2. Qh5 Kf7')).toBeNull()
  })

  it('returns null for custom-FEN PGNs', () => {
    const customFenPgn = [
      '[Event "Custom"]',
      '[SetUp "1"]',
      '[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]',
      '',
      '1. e4',
    ].join('\n')

    expect(parsePgnOrSans(customFenPgn)).toBeNull()
  })

  it('parses a real Chess.com PGN with Live Chess headers, clk comments, and 1-0 result', () => {
    const chessComPgn = [
      '[Event "Live Chess"]',
      '[Site "Chess.com"]',
      '[Date "2026.12.27"]',
      '[Round "-"]',
      '[White "PlayerOne"]',
      '[Black "PlayerTwo"]',
      '[Result "1-0"]',
      '[TimeControl "600"]',
      '[Termination "PlayerOne won by resignation"]',
      '',
      '1. e4 {[%clk 0:09:58.2]} 1... e5 {[%clk 0:09:57.9]} 2. Nf3 {[%clk 0:09:55.0]} 2... Nc6 {[%clk 0:09:53.4]} 3. Bb5 {[%clk 0:09:50.1]} 1-0',
    ].join('\n')

    expect(parsePgnOrSans(chessComPgn)).toEqual([
      'e4',
      'e5',
      'Nf3',
      'Nc6',
      'Bb5',
    ])
  })
})

describe('analyzeGame', () => {
  it('classifies Fool’s Mate without calling evaluate on the checkmated terminal FEN', async () => {
    const sans = ['f3', 'e5', 'g4', 'Qh4#']
    const chess = new Chess()
    const startFen = chess.fen()
    chess.move('f3')
    const fenAfterF3 = chess.fen()
    chess.move('e5')
    const fenAfterE5 = chess.fen()
    chess.move('g4')
    const fenAfterG4 = chess.fen()
    chess.move('Qh4#')
    const fenAfterQh4 = chess.fen()

    const evals = new Map<string, PositionEvaluation>([
      [
        startFen,
        {
          score: { type: 'cp', value: 20 },
          bestMove: { from: 'e2', to: 'e4' },
        },
      ],
      [
        fenAfterF3,
        {
          score: { type: 'cp', value: -55 },
          bestMove: { from: 'e7', to: 'e5' },
        },
      ],
      [
        fenAfterE5,
        {
          score: { type: 'cp', value: -50 },
          bestMove: { from: 'd2', to: 'd4' },
        },
      ],
      [
        fenAfterG4,
        {
          score: { type: 'mate', value: -1 },
          bestMove: { from: 'd8', to: 'h4' },
        },
      ],
    ])

    const evaluate = vi.fn(async (fen: string) => evals.get(fen) ?? null)
    const cancel = vi.fn()
    const onProgress = vi.fn()

    const result = await analyzeGame({
      sans,
      engine: { evaluate, cancel },
      depth: 12,
      onProgress,
    })

    expect(result).not.toBeNull()
    expect(result!.startBestMove).toEqual({ from: 'e2', to: 'e4' })
    expect(evaluate).toHaveBeenCalledTimes(4)
    expect(evaluate).not.toHaveBeenCalledWith(fenAfterQh4, expect.anything())
    expect(evaluate).toHaveBeenCalledWith(startFen, { depth: 12 })

    expect(onProgress.mock.calls).toEqual([
      [1, 4],
      [2, 4],
      [3, 4],
      [4, 4],
    ])

    const g4Ply = result!.plies[2]
    expect(result!.plies[0].bestMoveAfter).toEqual({ from: 'e7', to: 'e5' })
    expect(result!.plies[1].bestMoveAfter).toEqual({ from: 'd2', to: 'd4' })
    expect(g4Ply.san).toBe('g4')
    expect(g4Ply.label).toBe('Büyük hata')
    expect(g4Ply.bestMove).toEqual({ from: 'd2', to: 'd4' })
    expect(g4Ply.bestSan).toBe('d4')
    expect(g4Ply.bestMoveAfter).toEqual({ from: 'd8', to: 'h4' })

    const matePly = result!.plies[3]
    expect(matePly.ply).toBe(4)
    expect(matePly.moveNumber).toBe(2)
    expect(matePly.color).toBe('b')
    expect(matePly.san).toBe('Qh4#')
    expect(matePly.scoreAfter).toEqual({ type: 'checkmate', winner: 'b' })
    expect(matePly.label).toBe('En iyi')
    expect(matePly.bestMoveAfter).toBeNull()

    expect(result!.counts.w['Büyük hata']).toBe(1)
    expect(result!.counts.b['En iyi']).toBe(2)
  })

  it('short-circuits draw terminal position to cp 0 without calling evaluate', async () => {
    const sans = ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8']
    const chess = new Chess()
    for (const san of sans) {
      chess.move(san)
    }
    const terminalDrawFen = chess.fen()

    const evaluate = vi.fn(async () => ({
      score: { type: 'cp' as const, value: 0 },
      bestMove: null,
    }))
    const cancel = vi.fn()

    const result = await analyzeGame({
      sans,
      engine: { evaluate, cancel },
    })

    expect(result).not.toBeNull()
    expect(evaluate).toHaveBeenCalledTimes(8)
    expect(evaluate).not.toHaveBeenCalledWith(terminalDrawFen, expect.anything())
    expect(result!.plies[7].scoreAfter).toEqual({ type: 'cp', value: 0 })
    expect(result!.plies[7].bestMoveAfter).toBeNull()
  })

  it('evaluates startFen and reports (0, 0) when sans is empty', async () => {
    const evaluate = vi.fn(async () => ({
      score: { type: 'cp' as const, value: 25 },
      bestMove: { from: 'e2', to: 'e4' },
    }))
    const cancel = vi.fn()
    const onProgress = vi.fn()

    const result = await analyzeGame({
      sans: [],
      engine: { evaluate, cancel },
      onProgress,
    })

    expect(evaluate).toHaveBeenCalledTimes(1)
    expect(onProgress).toHaveBeenCalledWith(0, 0)
    expect(result).toEqual({
      startFen: new Chess().fen(),
      startScore: { type: 'cp', value: 25 },
      startBestMove: { from: 'e2', to: 'e4' },
      plies: [],
      counts: {
        w: { 'En iyi': 0, İyi: 0, Hatalı: 0, Hata: 0, 'Büyük hata': 0 },
        b: { 'En iyi': 0, İyi: 0, Hatalı: 0, Hata: 0, 'Büyük hata': 0 },
      },
    })
  })

  it('returns null when any SAN is illegal', async () => {
    const evaluate = vi.fn()
    const cancel = vi.fn()

    const result = await analyzeGame({
      sans: ['e4', 'Ke2'],
      engine: { evaluate, cancel },
    })

    expect(result).toBeNull()
    expect(evaluate).not.toHaveBeenCalled()
  })

  it('aborts mid-analysis cleanly', async () => {
    const controller = new AbortController()
    let pendingResolve: ((v: PositionEvaluation | null) => void) | null = null
    let callCount = 0

    const cancel = vi.fn(() => {
      pendingResolve?.(null)
      pendingResolve = null
    })

    const evaluate: Pick<Engine, 'evaluate'>['evaluate'] = vi.fn(() => {
      callCount += 1
      if (callCount <= 2) {
        return Promise.resolve({
          score: { type: 'cp' as const, value: 15 },
          bestMove: { from: 'e2', to: 'e4' },
        })
      }
      return new Promise<PositionEvaluation | null>((resolve) => {
        pendingResolve = resolve
      })
    })

    const promise = analyzeGame({
      sans: ['e4', 'e5', 'Nf3'],
      engine: { evaluate, cancel },
      signal: controller.signal,
    })

    await vi.waitFor(() => {
      expect(callCount).toBe(3)
    })
    controller.abort()

    await expect(promise).resolves.toBeNull()
    expect(cancel).toHaveBeenCalledTimes(1)
  })

  it('returns null when aborted right before a terminal checkmate ply', async () => {
    const controller = new AbortController()
    const evaluate = vi.fn(async () => ({
      score: { type: 'cp' as const, value: 0 },
      bestMove: null,
    }))
    const cancel = vi.fn()

    const result = await analyzeGame({
      sans: ['f3', 'e5', 'g4', 'Qh4#'],
      engine: { evaluate, cancel },
      signal: controller.signal,
      onProgress: (done) => {
        if (done === 3) {
          controller.abort()
        }
      },
    })

    expect(result).toBeNull()
    expect(cancel).toHaveBeenCalled()
  })
})
