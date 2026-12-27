import { Chess, type Square } from 'chess.js'
import { useCallback, useMemo, useState } from 'react'
import {
  Chessboard,
  type Arrow,
  type PieceDropHandlerArgs,
  type PieceHandlerArgs,
  type SquareHandlerArgs,
} from 'react-chessboard'
import type { BadgeTone } from '../analysis/classify'
import { squareStyles } from '../game/squareStyles'
import { useSettings } from '../settings/SettingsContext'
import { BadgeGlyph } from './BadgeGlyph'
import { PromotionPicker, type PromotionPiece } from './PromotionPicker'

export type { PromotionPiece }

export type SquareBadge = {
  square: string
  symbol: string
  label: string
  tone: BadgeTone
}

export type BoardMove = {
  from: string
  to: string
  promotion?: PromotionPiece
}

export type BoardArrow =
  | [string, string]
  | { from: string; to: string; color?: string }

export type BoardProps = {
  id?: string
  boardKey?: string | number
  fen: string
  orientation: 'white' | 'black'
  canMove: (color: 'w' | 'b') => boolean
  onMove: (m: BoardMove) => boolean
  lastMove?: { from: string; to: string } | null
  lastMoveColor?: string
  hintSquare?: string | null
  arrows?: BoardArrow[]
  allowDrawingArrows?: boolean
  squareBadge?: SquareBadge | null
  animateMoves?: boolean
}

type SelectionState = {
  fen: string
  square: string
}

type PendingPromotionState = {
  fen: string
  from: string
  to: string
  color: 'w' | 'b'
}

const ARROW_COLOR = '#ffaa00'
const DEFAULT_ANIMATE_MOVES = import.meta.env.MODE !== 'test'
const SQUARE_RE = /^[a-h][1-8]$/

function squareToGridCoords(
  square: string,
  orientation: 'white' | 'black',
): { col: number; row: number } | null {
  if (!SQUARE_RE.test(square)) {
    return null
  }
  const file = square.charCodeAt(0) - 97
  const rank = Number(square[1]) - 1
  return orientation === 'white'
    ? { col: file, row: 7 - rank }
    : { col: 7 - file, row: rank }
}

function loadChess(fen: string): Chess {
  try {
    return new Chess(fen)
  } catch {
    try {
      return new Chess(`${fen} w - - 0 1`)
    } catch {
      return new Chess()
    }
  }
}

export function Board({
  id = 'game-board',
  boardKey,
  fen,
  orientation,
  canMove,
  onMove,
  lastMove = null,
  lastMoveColor,
  hintSquare = null,
  arrows,
  allowDrawingArrows = true,
  squareBadge = null,
  animateMoves = DEFAULT_ANIMATE_MOVES,
}: BoardProps) {
  const { settings, theme, highlightColor } = useSettings()
  const [selection, setSelection] = useState<SelectionState | null>(null)
  const [pendingPromotion, setPendingPromotion] =
    useState<PendingPromotionState | null>(null)

  const chess = useMemo(() => loadChess(fen), [fen])
  const turn = chess.turn()
  const movable = canMove(turn)

  const activeSelected =
    movable && selection && selection.fen === fen ? selection.square : null
  const activePromotion =
    movable && pendingPromotion && pendingPromotion.fen === fen
      ? pendingPromotion
      : null

  const { targets, captureTargets } = useMemo(() => {
    if (!activeSelected) {
      return { targets: [] as string[], captureTargets: [] as string[] }
    }
    const moves = chess.moves({
      square: activeSelected as Square,
      verbose: true,
    })
    const targetSet = new Set<string>()
    const captureSet = new Set<string>()
    for (const m of moves) {
      targetSet.add(m.to)
      if (m.isCapture()) {
        captureSet.add(m.to)
      }
    }
    return {
      targets: Array.from(targetSet),
      captureTargets: Array.from(captureSet),
    }
  }, [chess, activeSelected])

  const checkSquare = useMemo(() => {
    if (!chess.inCheck()) return null
    return chess.findPiece({ type: 'k', color: turn })[0] ?? null
  }, [chess, turn])

  const computedSquareStyles = useMemo(
    () =>
      squareStyles({
        selected: activeSelected,
        targets,
        captureTargets,
        lastMove,
        lastMoveColor,
        checkSquare,
        hintSquare,
        highlightColor,
        showDots: settings.showMoveDots,
      }),
    [
      activeSelected,
      targets,
      captureTargets,
      lastMove,
      lastMoveColor,
      checkSquare,
      hintSquare,
      highlightColor,
      settings.showMoveDots,
    ],
  )

  const mappedArrows = useMemo<Arrow[]>(
    () =>
      (arrows ?? []).map((arrow) =>
        Array.isArray(arrow)
          ? {
              startSquare: arrow[0],
              endSquare: arrow[1],
              color: ARROW_COLOR,
            }
          : {
              startSquare: arrow.from,
              endSquare: arrow.to,
              color: arrow.color ?? ARROW_COLOR,
            },
      ),
    [arrows],
  )

  const tryMove = useCallback(
    (
      from: string,
      to: string,
    ): 'moved' | 'rejected' | 'promotion' | 'illegal' => {
      const legalMoves = chess.moves({
        square: from as Square,
        verbose: true,
      })
      const matching = legalMoves.filter((m) => m.to === to)
      if (matching.length === 0) {
        return 'illegal'
      }

      const isPromotion = matching.some(
        (m) => m.isPromotion() || Boolean(m.promotion),
      )
      if (isPromotion) {
        setSelection(null)
        setPendingPromotion({ fen, from, to, color: turn })
        return 'promotion'
      }

      setSelection(null)
      return onMove({ from, to }) ? 'moved' : 'rejected'
    },
    [chess, fen, onMove, turn],
  )

  const handleSquareClick = useCallback(
    ({ square }: SquareHandlerArgs) => {
      if (!canMove(turn) || activePromotion) {
        setSelection(null)
        return
      }

      if (!activeSelected) {
        const piece = chess.get(square as Square)
        if (piece && piece.color === turn) {
          setSelection({ fen, square })
        }
        return
      }

      if (square === activeSelected) {
        setSelection(null)
        return
      }

      const outcome = tryMove(activeSelected, square)
      if (outcome === 'illegal') {
        const clickedPiece = chess.get(square as Square)
        if (clickedPiece && clickedPiece.color === turn) {
          setSelection({ fen, square })
        } else {
          setSelection(null)
        }
      }
    },
    [activePromotion, activeSelected, canMove, chess, fen, tryMove, turn],
  )

  const handleCanDragPiece = useCallback(
    ({ piece, square }: PieceHandlerArgs) => {
      if (!square || activePromotion || !canMove(turn)) {
        return false
      }
      return piece.pieceType[0] === turn
    },
    [activePromotion, canMove, turn],
  )

  const handlePieceDrag = useCallback(
    ({ square }: PieceHandlerArgs) => {
      if (!square || activePromotion || !canMove(turn)) {
        return
      }
      const piece = chess.get(square as Square)
      if (piece && piece.color === turn) {
        setSelection({ fen, square })
      }
    },
    [activePromotion, canMove, chess, fen, turn],
  )

  const handlePieceDrop = useCallback(
    ({ sourceSquare, targetSquare }: PieceDropHandlerArgs) => {
      if (!targetSquare || sourceSquare === targetSquare) {
        return false
      }
      if (!canMove(turn) || activePromotion) {
        setSelection(null)
        return false
      }
      const piece = chess.get(sourceSquare as Square)
      if (!piece || piece.color !== turn) {
        setSelection(null)
        return false
      }

      const outcome = tryMove(sourceSquare, targetSquare)
      if (outcome === 'illegal') {
        setSelection(null)
        return false
      }
      return outcome === 'moved'
    },
    [activePromotion, canMove, chess, tryMove, turn],
  )

  const handlePromotionSelect = useCallback(
    (promotion: PromotionPiece) => {
      if (!activePromotion) return
      const { from, to } = activePromotion
      setPendingPromotion(null)
      onMove({ from, to, promotion })
    },
    [activePromotion, onMove],
  )

  const handlePromotionCancel = useCallback(() => {
    setPendingPromotion(null)
  }, [])

  const badgeCoords = squareBadge
    ? squareToGridCoords(squareBadge.square, orientation)
    : null

  return (
    <div className="board-wrapper">
      <Chessboard
        key={`${orientation}:${boardKey ?? ''}`}
        options={{
          id,
          position: fen,
          boardOrientation: orientation,
          allowDragging: movable && !activePromotion,
          allowDrawingArrows,
          clearArrowsOnClick: true,
          clearArrowsOnPositionChange: true,
          showAnimations: animateMoves,
          animationDurationInMs: 200,
          showNotation: settings.showCoordinates,
          lightSquareStyle: { backgroundColor: theme.light },
          darkSquareStyle: { backgroundColor: theme.dark },
          dropSquareStyle: {},
          squareStyles: computedSquareStyles,
          arrows: mappedArrows,
          canDragPiece: handleCanDragPiece,
          onPieceDrag: handlePieceDrag,
          onPieceDrop: handlePieceDrop,
          onSquareClick: handleSquareClick,
        }}
      />
      {squareBadge && badgeCoords ? (
        <div
          className="board-badge-slot"
          style={{
            left: `${badgeCoords.col * 12.5}%`,
            top: `${badgeCoords.row * 12.5}%`,
          }}
        >
          <span
            data-testid="square-badge"
            data-square={squareBadge.square}
            aria-label={squareBadge.label}
            className={[
              'board-square-badge',
              `board-square-badge--${squareBadge.tone}`,
              badgeCoords.row === 0 ? 'board-square-badge--edge-top' : '',
              badgeCoords.col === 7 ? 'board-square-badge--edge-right' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <BadgeGlyph symbol={squareBadge.symbol} />
          </span>
        </div>
      ) : null}
      {activePromotion ? (
        <PromotionPicker
          color={activePromotion.color}
          onSelect={handlePromotionSelect}
          onCancel={handlePromotionCancel}
        />
      ) : null}
    </div>
  )
}
