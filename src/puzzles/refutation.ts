import { Chess } from 'chess.js'
import type { PromotionPiece } from './types'

export type WrongMoveRefutation = {
  fenAfterWrong: string
  played: { from: string; to: string }
  refutationMove: { from: string; to: string; san: string } | null
  explanation: string
}

const FALLBACK_EXPLANATION =
  'Yanlış hamle — bu hamle rakibe üstünlük veriyor.'

const CAPTURED_PIECE_LABEL: Record<string, string> = {
  p: 'piyonunu',
  n: 'atını',
  b: 'filini',
  r: 'kaleni',
  q: 'vezirini',
}

/**
 * Formats an opponent refutation move into a concise Turkish explanation.
 */
export function describeRefutation(
  fenAfterWrong: string,
  reply: { from: string; to: string; promotion?: PromotionPiece } | null,
): {
  refutationMove: { from: string; to: string; san: string } | null
  explanation: string
} {
  if (!reply) {
    return { refutationMove: null, explanation: FALLBACK_EXPLANATION }
  }

  let chess: Chess
  try {
    chess = new Chess(fenAfterWrong)
  } catch {
    return { refutationMove: null, explanation: FALLBACK_EXPLANATION }
  }

  let applied: ReturnType<Chess['move']>
  try {
    applied = chess.move({
      from: reply.from,
      to: reply.to,
      promotion: reply.promotion,
    })
  } catch {
    return { refutationMove: null, explanation: FALLBACK_EXPLANATION }
  }

  if (!applied) {
    return { refutationMove: null, explanation: FALLBACK_EXPLANATION }
  }

  const refutationMove = {
    from: applied.from,
    to: applied.to,
    san: applied.san,
  }

  if (chess.isCheckmate()) {
    return {
      refutationMove,
      explanation: `Yanlış hamle — rakip ${applied.san} ile mat ediyor.`,
    }
  }

  if (applied.captured && applied.captured in CAPTURED_PIECE_LABEL) {
    return {
      refutationMove,
      explanation: `Yanlış hamle — rakip ${applied.san} ile ${CAPTURED_PIECE_LABEL[applied.captured]} alıyor.`,
    }
  }

  if (chess.inCheck()) {
    return {
      refutationMove,
      explanation: `Yanlış hamle — rakip ${applied.san} ile şah çekerek üstünlük kuruyor.`,
    }
  }

  return {
    refutationMove,
    explanation: `Yanlış hamle — rakip ${applied.san} ile karşı hamle yapıp üstünlük kuruyor.`,
  }
}
