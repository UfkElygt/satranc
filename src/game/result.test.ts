import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { gameResult } from './result'

describe('result texts', () => {
  it('returns black checkmate text when white is checkmated', () => {
    const chess = new Chess(
      'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3',
    )
    expect(gameResult(chess)).toEqual({
      over: true,
      text: 'Mat — Siyah kazandı',
    })
  })

  it('returns white checkmate text when black is checkmated', () => {
    const chess = new Chess(
      'r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4',
    )
    expect(gameResult(chess)).toEqual({
      over: true,
      text: 'Mat — Beyaz kazandı',
    })
  })

  it('returns stalemate text', () => {
    const chess = new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')
    expect(gameResult(chess)).toEqual({
      over: true,
      text: 'Pat — Berabere',
    })
  })

  it('returns insufficient material text', () => {
    const chess = new Chess('8/8/8/8/8/8/k7/K7 w - - 0 1')
    expect(gameResult(chess)).toEqual({
      over: true,
      text: 'Yetersiz materyal — Berabere',
    })
  })

  it('returns threefold repetition text', () => {
    const chess = new Chess()
    for (const move of ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8']) {
      chess.move(move)
    }
    expect(gameResult(chess)).toEqual({
      over: true,
      text: 'Üç kez tekrar — Berabere',
    })
  })

  it('returns 50-move rule text', () => {
    const chess = new Chess('8/8/8/8/8/2k5/8/2K2R2 w - - 100 1')
    expect(gameResult(chess)).toEqual({
      over: true,
      text: '50 hamle kuralı — Berabere',
    })
  })

  it('returns over: false for starting position', () => {
    const chess = new Chess()
    expect(gameResult(chess)).toEqual({
      over: false,
      text: '',
    })
  })
})
