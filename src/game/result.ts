import type { Chess } from 'chess.js'

export type GameResult = {
  over: boolean
  text: string
}

export function gameResult(chess: Chess): GameResult {
  if (chess.isCheckmate()) {
    const winner = chess.turn() === 'w' ? 'Siyah' : 'Beyaz'
    return { over: true, text: `Mat — ${winner} kazandı` }
  }

  if (chess.isStalemate()) {
    return { over: true, text: 'Pat — Berabere' }
  }

  if (chess.isThreefoldRepetition()) {
    return { over: true, text: 'Üç kez tekrar — Berabere' }
  }

  if (chess.isInsufficientMaterial()) {
    return { over: true, text: 'Yetersiz materyal — Berabere' }
  }

  if (chess.isDrawByFiftyMoves()) {
    return { over: true, text: '50 hamle kuralı — Berabere' }
  }

  return { over: false, text: '' }
}
