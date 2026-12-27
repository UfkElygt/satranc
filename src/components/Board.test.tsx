import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEFAULT_POSITION } from 'chess.js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsProvider } from '../settings/SettingsContext'
import { Board, type BoardProps } from './Board'
import { MoveList } from './MoveList'

function renderBoard(props: Partial<BoardProps> = {}) {
  const onMove = props.onMove ?? vi.fn(() => true)
  const canMove = props.canMove ?? (() => true)
  const view = render(
    <SettingsProvider>
      <Board
        boardKey={props.boardKey}
        fen={props.fen ?? DEFAULT_POSITION}
        orientation={props.orientation ?? 'white'}
        canMove={canMove}
        onMove={onMove}
        lastMove={props.lastMove}
        lastMoveColor={props.lastMoveColor}
        arrows={props.arrows}
        allowDrawingArrows={props.allowDrawingArrows}
        squareBadge={props.squareBadge}
        animateMoves={props.animateMoves}
      />
    </SettingsProvider>,
  )
  return { ...view, onMove }
}

function getSquare(container: HTMLElement, sq: string): HTMLElement {
  const el = container.querySelector<HTMLElement>(`[data-square="${sq}"]`)
  if (!el) throw new Error(`Square ${sq} not found`)
  return el
}

function squareRect(sq: string): DOMRect {
  const file = sq.charCodeAt(0) - 'a'.charCodeAt(0)
  const rank = Number(sq[1]) - 1
  const left = file * 50
  const top = (7 - rank) * 50
  return {
    x: left,
    y: top,
    left,
    top,
    right: left + 50,
    bottom: top + 50,
    width: 50,
    height: 50,
    toJSON: () => ({}),
  } as DOMRect
}

function mockBoardGeometry(container: HTMLElement) {
  const boardEl = container.querySelector<HTMLElement>('#game-board-board')
  if (boardEl) {
    boardEl.getBoundingClientRect = () =>
      ({
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        right: 400,
        bottom: 400,
        width: 400,
        height: 400,
        toJSON: () => ({}),
      }) as DOMRect
  }

  container.querySelectorAll<HTMLElement>('[data-square]').forEach((sqEl) => {
    const sq = sqEl.dataset.square!
    const rect = squareRect(sq)
    sqEl.getBoundingClientRect = () => rect
    if (sqEl.parentElement) {
      sqEl.parentElement.getBoundingClientRect = () => rect
    }
    const draggable = sqEl.querySelector<HTMLElement>(
      '[aria-roledescription="draggable"]',
    )
    if (draggable) {
      draggable.getBoundingClientRect = () => rect
    }
  })
}

function dragPiece(container: HTMLElement, from: string, to: string) {
  mockBoardGeometry(container)
  const fromSq = getSquare(container, from)
  const draggable = fromSq.querySelector<HTMLElement>(
    '[aria-roledescription="draggable"]',
  )
  if (!draggable) throw new Error(`No draggable piece on ${from}`)

  const fromRect = squareRect(from)
  const toRect = squareRect(to)
  const start = {
    clientX: fromRect.left + 25,
    clientY: fromRect.top + 25,
  }
  const end = {
    clientX: toRect.left + 25,
    clientY: toRect.top + 25,
  }

  act(() => {
    fireEvent.mouseDown(draggable, { button: 0, ...start })
  })
  act(() => {
    fireEvent.mouseMove(document, end)
  })
  act(() => {
    fireEvent.mouseUp(document, end)
  })
}

describe('Board', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('click-to-move: clicks e2 then e4 to move, and deselects on illegal square without calling onMove', async () => {
    const user = userEvent.setup()
    const { container, onMove } = renderBoard()

    await user.click(getSquare(container, 'e2'))
    await user.click(getSquare(container, 'e5'))
    expect(onMove).not.toHaveBeenCalled()

    // Because e2 was deselected, clicking e4 now must not trigger e2->e4
    await user.click(getSquare(container, 'e4'))
    expect(onMove).not.toHaveBeenCalled()

    // Valid click-to-move: e2 -> e4
    await user.click(getSquare(container, 'e2'))
    await user.click(getSquare(container, 'e4'))
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenCalledWith({ from: 'e2', to: 'e4' })
  })

  it('promotion asks for piece and calls onMove with chosen promotion', async () => {
    const user = userEvent.setup()
    const { container, onMove } = renderBoard({
      fen: '8/P7/8/8/8/8/7k/K7 w - - 0 1',
    })

    await user.click(getSquare(container, 'a7'))
    await user.click(getSquare(container, 'a8'))

    // Must not auto-queen or reject before picking
    expect(onMove).not.toHaveBeenCalled()

    const dialog = screen.getByRole('dialog')
    const buttons = within(dialog).getAllByRole('button')
    expect(buttons).toHaveLength(4)
    expect(within(dialog).getByRole('button', { name: 'Vezir' })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Kale' })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Fil' })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'At' })).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Kale' }))

    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenCalledWith({
      from: 'a7',
      to: 'a8',
      promotion: 'r',
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('cancelling promotion closes picker without calling onMove', async () => {
    const user = userEvent.setup()
    const { container, onMove } = renderBoard({
      fen: '8/P7/8/8/8/8/7k/K7 w - - 0 1',
    })

    await user.click(getSquare(container, 'a7'))
    await user.click(getSquare(container, 'a8'))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.click(screen.getByTestId('promotion-backdrop'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(onMove).not.toHaveBeenCalled()
  })

  it('gates click selection, drag, and moves when canMove returns false', async () => {
    const user = userEvent.setup()
    const canMove = vi.fn(() => false)
    const { container, onMove } = renderBoard({ canMove })

    const e2Draggable = getSquare(container, 'e2').querySelector(
      '[aria-roledescription="draggable"]',
    )
    expect(e2Draggable).toHaveAttribute('aria-disabled', 'true')

    await user.click(getSquare(container, 'e2'))
    await user.click(getSquare(container, 'e4'))
    dragPiece(container, 'e2', 'e4')

    expect(canMove).toHaveBeenCalledWith('w')
    expect(onMove).not.toHaveBeenCalled()
  })

  it('supports drag-to-move and drag promotion via PromotionPicker', async () => {
    const user = userEvent.setup()
    const { container, onMove, unmount } = renderBoard()

    dragPiece(container, 'e2', 'e4')
    expect(onMove).toHaveBeenCalledTimes(1)
    expect(onMove).toHaveBeenCalledWith({ from: 'e2', to: 'e4' })
    unmount()

    const promoOnMove = vi.fn(() => true)
    const promoView = renderBoard({
      fen: '8/P7/8/8/8/8/7k/K7 w - - 0 1',
      onMove: promoOnMove,
    })

    dragPiece(promoView.container, 'a7', 'a8')
    expect(promoOnMove).not.toHaveBeenCalled()

    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Vezir' }))
    expect(promoOnMove).toHaveBeenCalledWith({
      from: 'a7',
      to: 'a8',
      promotion: 'q',
    })
  })

  it('supports black orientation and black pawn promotion to knight', async () => {
    const user = userEvent.setup()
    const { container, onMove } = renderBoard({
      fen: '7K/8/8/8/8/8/p7/7k b - - 0 1',
      orientation: 'black',
      canMove: (c) => c === 'b',
    })

    await user.click(getSquare(container, 'a2'))
    await user.click(getSquare(container, 'a1'))
    expect(onMove).not.toHaveBeenCalled()

    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'At' }))
    expect(onMove).toHaveBeenCalledWith({
      from: 'a2',
      to: 'a1',
      promotion: 'n',
    })
  })

  it('renders lastMove, check highlight, and arrows', () => {
    const { container } = renderBoard({
      fen: 'rnbqkbnr/ppppp2p/5p2/6pQ/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2',
      lastMove: { from: 'd1', to: 'h5' },
      arrows: [['e8', 'f7']],
    })

    const h5Inner = getSquare(container, 'h5').lastElementChild as HTMLElement
    const e8Inner = getSquare(container, 'e8').lastElementChild as HTMLElement
    expect(h5Inner.style.background).toContain('rgba(255, 255, 51, 0.5)')
    expect(e8Inner.style.background).toBeTruthy()
    expect(container.querySelector('svg marker')).not.toBeNull()
  })

  it('renders colored BoardArrow objects and tints both lastMove squares with lastMoveColor', () => {
    const { container } = renderBoard({
      lastMove: { from: 'e2', to: 'e4' },
      lastMoveColor: 'rgba(224, 90, 79, 0.55)',
      arrows: [{ from: 'g1', to: 'f3', color: '#e05a4f' }],
    })

    const e2Inner = getSquare(container, 'e2').lastElementChild as HTMLElement
    const e4Inner = getSquare(container, 'e4').lastElementChild as HTMLElement
    expect(e2Inner.style.background).toContain('rgba(224, 90, 79, 0.55)')
    expect(e4Inner.style.background).toContain('rgba(224, 90, 79, 0.55)')

    const arrowsSvg = container.querySelector('#game-board-board > svg')!
    const arrowPath = arrowsSvg.querySelector('path')
    const arrowPolygon = arrowsSvg.querySelector('marker polygon')
    expect(arrowPath).toHaveAttribute('stroke', '#e05a4f')
    expect(arrowPolygon).toHaveAttribute('fill', '#e05a4f')
  })

  it('draws a user arrow on right-click drag without calling onMove and keeps programmatic arrows on left-click', async () => {
    const user = userEvent.setup()
    const { container, onMove } = renderBoard({
      arrows: [{ from: 'g1', to: 'f3', color: '#5c9a42' }],
    })

    const arrowsSvg = container.querySelector('#game-board-board > svg')!
    expect(arrowsSvg.querySelectorAll('path')).toHaveLength(1)

    act(() => {
      fireEvent.mouseDown(getSquare(container, 'e2'), { button: 2 })
    })
    act(() => {
      fireEvent.mouseUp(getSquare(container, 'e4'), { button: 2 })
    })

    expect(onMove).not.toHaveBeenCalled()
    expect(arrowsSvg.querySelectorAll('path')).toHaveLength(2)

    await user.click(getSquare(container, 'd2'))
    expect(arrowsSvg.querySelectorAll('path')).toHaveLength(1)
    expect(arrowsSvg.querySelector('path')).toHaveAttribute('stroke', '#5c9a42')
  })

  it('positions squareBadge accurately for white and black orientation', () => {
    const e4Blunder = {
      square: 'e4',
      symbol: '??',
      label: 'Büyük hata',
      tone: 'blunder' as const,
    }
    const h8Best = {
      square: 'h8',
      symbol: '!!',
      label: 'En iyi',
      tone: 'best' as const,
    }

    const whiteE4 = renderBoard({
      orientation: 'white',
      squareBadge: e4Blunder,
    })
    const badgeW = screen.getByTestId('square-badge')
    expect(badgeW).toHaveAttribute('data-square', 'e4')
    expect(badgeW).toHaveAttribute('aria-label', 'Büyük hata')
    expect(badgeW).toHaveTextContent('??')
    expect(badgeW.querySelector('svg.badge-glyph-svg')).not.toBeNull()
    expect(badgeW).not.toHaveClass('board-square-badge--edge-top')
    expect(badgeW).not.toHaveClass('board-square-badge--edge-right')
    expect(badgeW.parentElement).toHaveStyle({ left: '50%', top: '50%' })
    whiteE4.unmount()

    const blackE4 = renderBoard({
      orientation: 'black',
      squareBadge: e4Blunder,
    })
    const badgeB = screen.getByTestId('square-badge')
    expect(badgeB).toHaveAttribute('data-square', 'e4')
    expect(badgeB).toHaveTextContent('??')
    expect(badgeB.parentElement).toHaveStyle({ left: '37.5%', top: '37.5%' })
    blackE4.unmount()

    const whiteH8 = renderBoard({
      orientation: 'white',
      squareBadge: h8Best,
    })
    const h8BadgeEl = screen.getByTestId('square-badge')
    expect(h8BadgeEl).toHaveClass('board-square-badge--edge-top')
    expect(h8BadgeEl).toHaveClass('board-square-badge--edge-right')
    expect(h8BadgeEl.parentElement).toHaveStyle({
      left: '87.5%',
      top: '0%',
    })
    whiteH8.unmount()

    const blackH8 = renderBoard({
      orientation: 'black',
      squareBadge: h8Best,
    })
    expect(screen.getByTestId('square-badge').parentElement).toHaveStyle({
      left: '0%',
      top: '87.5%',
    })
    blackH8.unmount()

    const invalid = renderBoard({
      orientation: 'white',
      squareBadge: {
        square: 'z9',
        symbol: '?',
        label: 'Hata',
        tone: 'mistake',
      },
    })
    expect(screen.queryByTestId('square-badge')).toBeNull()
    invalid.unmount()
  })

  it('remounts Chessboard cleanly on orientation or boardKey change while preserving instance across moves', () => {
    const afterE4Fen =
      'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'
    const onMove = vi.fn(() => true)
    const canMove = () => true

    const { container, rerender } = render(
      <SettingsProvider>
        <Board
          boardKey={1}
          fen={DEFAULT_POSITION}
          orientation="white"
          canMove={canMove}
          onMove={onMove}
        />
      </SettingsProvider>,
    )

    const boardEl1 = container.querySelector('#game-board-board')
    expect(boardEl1).not.toBeNull()
    expect(container.querySelector('[data-square]')).toHaveAttribute(
      'data-square',
      'a8',
    )

    // Same orientation and boardKey -> same Chessboard instance (moves animate smoothly)
    rerender(
      <SettingsProvider>
        <Board
          boardKey={1}
          fen={afterE4Fen}
          orientation="white"
          canMove={canMove}
          onMove={onMove}
        />
      </SettingsProvider>,
    )
    expect(container.querySelector('#game-board-board')).toBe(boardEl1)
    expect(
      getSquare(container, 'e4').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).not.toBeNull()

    // Orientation flip -> remounts Chessboard with new orientation and position
    rerender(
      <SettingsProvider>
        <Board
          boardKey={1}
          fen={afterE4Fen}
          orientation="black"
          canMove={canMove}
          onMove={onMove}
        />
      </SettingsProvider>,
    )
    const boardEl2 = container.querySelector('#game-board-board')
    expect(boardEl2).not.toBeNull()
    expect(boardEl2).not.toBe(boardEl1)
    expect(container.querySelector('[data-square]')).toHaveAttribute(
      'data-square',
      'h1',
    )
    expect(
      getSquare(container, 'e4').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).not.toBeNull()

    // boardKey change -> remounts Chessboard cleanly with reset position
    rerender(
      <SettingsProvider>
        <Board
          boardKey={2}
          fen={DEFAULT_POSITION}
          orientation="black"
          canMove={canMove}
          onMove={onMove}
        />
      </SettingsProvider>,
    )
    const boardEl3 = container.querySelector('#game-board-board')
    expect(boardEl3).not.toBeNull()
    expect(boardEl3).not.toBe(boardEl2)
    expect(container.querySelector('[data-square]')).toHaveAttribute(
      'data-square',
      'h1',
    )
    expect(
      getSquare(container, 'e2').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).not.toBeNull()
    expect(
      getSquare(container, 'e4').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).toBeNull()
  })
})

describe('MoveList', () => {
  it('renders numbered pairs and trailing odd ply', () => {
    render(<MoveList sans={['e4', 'e5', 'Nf3']} />)
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[0]).toHaveTextContent('1. e4 e5')
    expect(items[1]).toHaveTextContent('2. Nf3')
  })

  it('renders empty list when no moves', () => {
    render(<MoveList sans={[]} />)
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
  })
})
