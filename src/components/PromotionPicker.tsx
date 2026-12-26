import { useEffect } from 'react'
import { defaultPieces } from 'react-chessboard'

export type PromotionPiece = 'q' | 'r' | 'b' | 'n'

const PROMOTION_OPTIONS: {
  piece: PromotionPiece
  label: string
  pieceCode: 'Q' | 'R' | 'B' | 'N'
}[] = [
  { piece: 'q', label: 'Vezir', pieceCode: 'Q' },
  { piece: 'r', label: 'Kale', pieceCode: 'R' },
  { piece: 'b', label: 'Fil', pieceCode: 'B' },
  { piece: 'n', label: 'At', pieceCode: 'N' },
]

export type PromotionPickerProps = {
  color: 'w' | 'b'
  onSelect: (piece: PromotionPiece) => void
  onCancel: () => void
}

export function PromotionPicker({
  color,
  onSelect,
  onCancel,
}: PromotionPickerProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onCancel])

  return (
    <div
      className="promotion-backdrop"
      data-testid="promotion-backdrop"
      onClick={onCancel}
    >
      <div
        className="promotion-picker"
        role="dialog"
        aria-modal="true"
        aria-label="Terfi taşı seçin"
        onClick={(e) => e.stopPropagation()}
      >
        {PROMOTION_OPTIONS.map(({ piece, label, pieceCode }) => {
          const PieceSvg = defaultPieces[`${color}${pieceCode}`]
          return (
            <button
              key={piece}
              type="button"
              className="promotion-btn"
              onClick={() => onSelect(piece)}
            >
              <span className="promotion-piece-icon" aria-hidden="true">
                {PieceSvg ? <PieceSvg /> : null}
              </span>
              <span className="promotion-piece-label">{label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
