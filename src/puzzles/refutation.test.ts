import { describe, expect, it } from 'vitest'
import { describeRefutation } from './refutation'

describe('describeRefutation', () => {
  it('describes checkmate refutation in Turkish', () => {
    // Black to move: Qh4# is checkmate
    const fen = 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2'
    const res = describeRefutation(fen, { from: 'd8', to: 'h4' })
    expect(res).toEqual({
      refutationMove: { from: 'd8', to: 'h4', san: 'Qh4#' },
      explanation: 'Yanlış hamle — rakip Qh4# ile mat ediyor.',
    })
  })

  it('describes captures for queen, rook, bishop, knight, and pawn in Turkish', () => {
    const cases: Array<{
      fen: string
      reply: { from: string; to: string }
      san: string
      pieceText: string
    }> = [
      {
        fen: '4k3/8/8/3q4/3Q4/8/8/4K3 w - - 0 1',
        reply: { from: 'd4', to: 'd5' },
        san: 'Qxd5',
        pieceText: 'vezirini',
      },
      {
        fen: '4k3/8/8/3r4/3Q4/8/8/4K3 w - - 0 1',
        reply: { from: 'd4', to: 'd5' },
        san: 'Qxd5',
        pieceText: 'kaleni',
      },
      {
        fen: '4k3/8/8/3b4/3Q4/8/8/4K3 w - - 0 1',
        reply: { from: 'd4', to: 'd5' },
        san: 'Qxd5',
        pieceText: 'filini',
      },
      {
        fen: '4k3/8/8/3n4/3Q4/8/8/4K3 w - - 0 1',
        reply: { from: 'd4', to: 'd5' },
        san: 'Qxd5',
        pieceText: 'atını',
      },
      {
        fen: '4k3/8/8/3p4/3Q4/8/8/4K3 w - - 0 1',
        reply: { from: 'd4', to: 'd5' },
        san: 'Qxd5',
        pieceText: 'piyonunu',
      },
    ]

    for (const c of cases) {
      const res = describeRefutation(c.fen, c.reply)
      expect(res).toEqual({
        refutationMove: { from: c.reply.from, to: c.reply.to, san: c.san },
        explanation: `Yanlış hamle — rakip ${c.san} ile ${c.pieceText} alıyor.`,
      })
    }
  })

  it('describes non-capturing check refutation in Turkish', () => {
    // White to move: Rd8+ gives check (not mate, king can go to f7)
    const fen = '4k3/8/8/8/8/8/8/3RK3 w - - 0 1'
    const res = describeRefutation(fen, { from: 'd1', to: 'd8' })
    expect(res).toEqual({
      refutationMove: { from: 'd1', to: 'd8', san: 'Rd8+' },
      explanation: 'Yanlış hamle — rakip Rd8+ ile şah çekerek üstünlük kuruyor.',
    })
  })

  it('describes quiet legal refutation in Turkish', () => {
    const fen = '4k3/8/8/8/8/8/8/3RK3 w - - 0 1'
    const res = describeRefutation(fen, { from: 'd1', to: 'd4' })
    expect(res).toEqual({
      refutationMove: { from: 'd1', to: 'd4', san: 'Rd4' },
      explanation:
        'Yanlış hamle — rakip Rd4 ile karşı hamle yapıp üstünlük kuruyor.',
    })
  })

  it('falls back gracefully on null or illegal reply', () => {
    const fen = '4k3/8/8/8/8/8/8/3RK3 w - - 0 1'
    expect(describeRefutation(fen, null)).toEqual({
      refutationMove: null,
      explanation: 'Yanlış hamle — bu hamle rakibe üstünlük veriyor.',
    })
    expect(describeRefutation(fen, { from: 'a1', to: 'h8' })).toEqual({
      refutationMove: null,
      explanation: 'Yanlış hamle — bu hamle rakibe üstünlük veriyor.',
    })
  })
})
