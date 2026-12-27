import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PUZZLE_STORAGE_KEY } from '../puzzles/progress'
import type { Puzzle } from '../puzzles/types'
import { SettingsProvider } from '../settings/SettingsContext'
import { PuzzlePage, type PuzzlePageProps } from './PuzzlePage'

const BLACK_MATE_IN_2: Puzzle = {
  id: 'p-mate2',
  fen: '6k1/2q2rp1/b4PNp/3Q4/pp1B4/P3P3/1P3RPP/6K1 w - - 0 32',
  moves: ['f6g7', 'c7c1', 'f2f1', 'c1f1'],
  rating: 800,
  themes: ['mate', 'mateIn2', 'middlegame', 'short'],
}

const WHITE_MATE_IN_1: Puzzle = {
  id: 'p-mate1',
  fen: '7k/p5pp/5Q2/8/8/8/8/1R2K3 b - - 0 1',
  moves: ['a7a6', 'b1b8'],
  rating: 820,
  themes: ['mateIn1', 'backRankMate'],
}

const FORK_PUZZLE: Puzzle = {
  id: 'p-fork',
  fen: 'k7/4P2p/8/8/8/8/8/4K3 b - - 0 1',
  moves: ['h7h6', 'e7e8q'],
  rating: 810,
  themes: ['fork', 'promotion'],
}

const BLACK_FORK_MATE_PUZZLE: Puzzle = {
  ...BLACK_MATE_IN_2,
  id: 'p-fork-mate',
  themes: ['mate', 'fork'],
}

function createMemoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    clear() {
      map.clear()
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null
    },
    removeItem(key: string) {
      map.delete(key)
    },
    setItem(key: string, value: string) {
      map.set(key, String(value))
    },
  }
}

function getSquare(container: HTMLElement, sq: string): HTMLElement {
  const el = container.querySelector<HTMLElement>(`[data-square="${sq}"]`)
  if (!el) throw new Error(`Square ${sq} not found`)
  return el
}

function renderPuzzlePage(props: PuzzlePageProps = {}) {
  const storage = props.storage ?? createMemoryStorage()
  const result = render(
    <SettingsProvider>
      <PuzzlePage
        replyDelayMs={0}
        random={() => 0}
        storage={storage}
        {...props}
      />
    </SettingsProvider>,
  )
  return { ...result, storage }
}

describe('PuzzlePage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('loads puzzle and shows player orientation, status, rating, and streak', () => {
    const { container } = renderPuzzlePage({ puzzles: [BLACK_MATE_IN_2] })

    expect(
      screen.getByRole('heading', { name: 'Bulmacalar' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Puanın: 800')).toBeInTheDocument()
    expect(screen.getByText('Seri: 0')).toBeInTheDocument()
    expect(
      screen.getByText('Siyah oynar — en iyi hamleyi bul'),
    ).toBeInTheDocument()

    // Black orientation: top-left square is h1
    const firstSquare = container.querySelector('[data-square]')
    expect(firstSquare).toHaveAttribute('data-square', 'h1')
  })

  it('plays correct move, applies opponent reply, solves puzzle, updates rating & streak, and shows metadata', async () => {
    const user = userEvent.setup()
    const { container } = renderPuzzlePage({ puzzles: [BLACK_MATE_IN_2] })

    await user.click(getSquare(container, 'c7'))
    await user.click(getSquare(container, 'c1'))

    expect(screen.getByText('Doğru! Devam et.')).toBeInTheDocument()

    // Wait for opponent reply f2 -> f1 to land
    await waitFor(() => {
      const f1 = getSquare(container, 'f1')
      expect(f1.querySelector('[aria-roledescription="draggable"]')).not.toBeNull()
    })

    // Final winning move c1 -> f1
    await user.click(getSquare(container, 'c1'))
    await user.click(getSquare(container, 'f1'))

    expect(screen.getByText('Çözüldü!')).toBeInTheDocument()
    expect(screen.getByText('Puanın: 816')).toBeInTheDocument()
    expect(screen.getByText('+16')).toBeInTheDocument()
    expect(screen.getByText('Seri: 1')).toBeInTheDocument()
    expect(screen.getByText('Bulmaca puanı: 800')).toBeInTheDocument()
    expect(
      screen.getByText('2 hamlede mat', { selector: '.puzzle-theme-tag' }),
    ).toBeInTheDocument()
  })

  it('handles wrong move feedback and decreases rating once at end', async () => {
    const user = userEvent.setup()
    const { container } = renderPuzzlePage({ puzzles: [BLACK_MATE_IN_2] })

    // First wrong move
    await user.click(getSquare(container, 'c7'))
    await user.click(getSquare(container, 'c6'))
    expect(screen.getByText('Yanlış hamle. Tekrar dene.')).toBeInTheDocument()
    expect(screen.getByText('Puanın: 800')).toBeInTheDocument()

    // Second wrong move should not drop rating yet
    await user.click(getSquare(container, 'c7'))
    await user.click(getSquare(container, 'c5'))
    expect(screen.getByText('Puanın: 800')).toBeInTheDocument()

    // Finish puzzle for practice
    await user.click(getSquare(container, 'c7'))
    await user.click(getSquare(container, 'c1'))

    await waitFor(() => {
      const f1 = getSquare(container, 'f1')
      expect(f1.querySelector('[aria-roledescription="draggable"]')).not.toBeNull()
    })

    await user.click(getSquare(container, 'c1'))
    await user.click(getSquare(container, 'f1'))

    expect(screen.getByText('Çözüldü!')).toBeInTheDocument()
    expect(screen.getByText('Puanın: 784')).toBeInTheDocument()
    expect(screen.getByText('-16')).toBeInTheDocument()
    expect(screen.getByText('Seri: 0')).toBeInTheDocument()
  })

  it('hint 1st press highlights from-square, 2nd press draws arrow, and outcome is hinted', async () => {
    const user = userEvent.setup()
    const { container } = renderPuzzlePage({ puzzles: [BLACK_MATE_IN_2] })

    const hintBtn = screen.getByRole('button', { name: 'İpucu' })

    // 1st press highlights c7
    await user.click(hintBtn)
    const c7Overlay = getSquare(container, 'c7').querySelector<HTMLElement>(
      ':scope > div',
    )
    expect(c7Overlay?.style.background).toBeTruthy()
    expect(container.querySelector('svg marker')).toBeNull()

    // 2nd press draws expected-move arrow
    await user.click(hintBtn)
    expect(container.querySelector('svg marker')).not.toBeNull()

    // Playing the correct move resets the hint arrow
    await user.click(getSquare(container, 'c7'))
    await user.click(getSquare(container, 'c1'))
    expect(container.querySelector('svg marker')).toBeNull()

    await waitFor(() => {
      const f1 = getSquare(container, 'f1')
      expect(f1.querySelector('[aria-roledescription="draggable"]')).not.toBeNull()
    })

    await user.click(getSquare(container, 'c1'))
    await user.click(getSquare(container, 'f1'))

    expect(screen.getByText('Çözüldü!')).toBeInTheDocument()
    // Hinted solve at equal rating (800 vs 800) does not increase rating
    expect(screen.getByText('Puanın: 800')).toBeInTheDocument()
    expect(screen.getByText('Seri: 0')).toBeInTheDocument()
  })

  it('show solution plays remaining moves to end and marks hinted without increasing rating', async () => {
    const user = userEvent.setup()
    renderPuzzlePage({ puzzles: [BLACK_MATE_IN_2] })

    await user.click(screen.getByRole('button', { name: 'Çözümü göster' }))

    expect(await screen.findByText('Çözüm gösterildi.')).toBeInTheDocument()
    expect(screen.getByText('Puanın: 800')).toBeInTheDocument()
    expect(screen.getByText('Seri: 0')).toBeInTheDocument()
    expect(screen.getByText('Bulmaca puanı: 800')).toBeInTheDocument()
  })

  it('skipping with 0 moves keeps rating, while skipping after a move applies failed', async () => {
    const user = userEvent.setup()
    const { container } = renderPuzzlePage({
      puzzles: [BLACK_MATE_IN_2, WHITE_MATE_IN_1],
    })

    // Skip immediately with 0 moves attempted -> rating stays 800
    await user.click(screen.getByRole('button', { name: 'Sonraki bulmaca' }))
    expect(screen.getByText('Puanın: 800')).toBeInTheDocument()
    expect(
      screen.getByText('Beyaz oynar — en iyi hamleyi bul'),
    ).toBeInTheDocument()

    // Make a wrong move (b1 -> b2) then skip -> counts as failed
    await user.click(getSquare(container, 'b1'))
    await user.click(getSquare(container, 'b2'))
    expect(screen.getByText('Yanlış hamle. Tekrar dene.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Sonraki bulmaca' }))
    expect(screen.getByText('Puanın: 785')).toBeInTheDocument()
  })

  it('theme change loads a puzzle matching the selected theme', async () => {
    const user = userEvent.setup()
    renderPuzzlePage({ puzzles: [BLACK_MATE_IN_2, FORK_PUZZLE] })

    expect(
      screen.getByText('Siyah oynar — en iyi hamleyi bul'),
    ).toBeInTheDocument()

    const select = screen.getByRole('combobox', { name: 'Konu' })
    await user.selectOptions(select, 'fork')

    expect(
      screen.getByText('Beyaz oynar — en iyi hamleyi bul'),
    ).toBeInTheDocument()
  })

  it('shows Turkish error alert on loader failure and recovers on retry', async () => {
    const user = userEvent.setup()
    const loader = vi
      .fn<() => Promise<Puzzle[]>>()
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce([WHITE_MATE_IN_1])

    renderPuzzlePage({ loader })

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Bulmacalar yüklenemedi.')

    await user.click(screen.getByRole('button', { name: 'Tekrar dene' }))

    expect(
      await screen.findByText('Beyaz oynar — en iyi hamleyi bul'),
    ).toBeInTheDocument()
    expect(loader).toHaveBeenCalledTimes(2)
  })

  it('persists updated progress to storage after solving a puzzle', async () => {
    const user = userEvent.setup()
    const { container, storage } = renderPuzzlePage({
      puzzles: [WHITE_MATE_IN_1],
    })

    await user.click(getSquare(container, 'b1'))
    await user.click(getSquare(container, 'b8'))

    expect(screen.getByText('Çözüldü!')).toBeInTheDocument()

    const raw = storage.getItem(PUZZLE_STORAGE_KEY)
    expect(raw).not.toBeNull()
    const parsed = JSON.parse(raw!)
    expect(parsed.rating).toBeGreaterThan(800)
    expect(parsed.streak).toBe(1)
    expect(parsed.solvedIds).toContain('p-mate1')
  })

  it('changing theme after a wrong move applies failed, resets streak, persists, and skips exited puzzle', async () => {
    const user = userEvent.setup()
    const storage = createMemoryStorage()
    storage.setItem(
      PUZZLE_STORAGE_KEY,
      JSON.stringify({ rating: 800, solvedIds: [], streak: 2 }),
    )

    const { container } = renderPuzzlePage({
      puzzles: [BLACK_FORK_MATE_PUZZLE, FORK_PUZZLE],
      storage,
    })

    expect(
      screen.getByText('Siyah oynar — en iyi hamleyi bul'),
    ).toBeInTheDocument()
    expect(screen.getByText('Seri: 2')).toBeInTheDocument()

    // Wrong move c7 -> c6
    await user.click(getSquare(container, 'c7'))
    await user.click(getSquare(container, 'c6'))
    expect(screen.getByText('Yanlış hamle. Tekrar dene.')).toBeInTheDocument()

    // Change theme to 'fork' (both puzzles match 'fork', exited puzzle must not be re-served)
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Konu' }),
      'fork',
    )

    expect(
      screen.getByText('Beyaz oynar — en iyi hamleyi bul'),
    ).toBeInTheDocument()
    expect(screen.getByText('Puanın: 784')).toBeInTheDocument()
    expect(screen.getByText('Seri: 0')).toBeInTheDocument()

    const raw = storage.getItem(PUZZLE_STORAGE_KEY)
    expect(raw).not.toBeNull()
    const parsed = JSON.parse(raw!)
    expect(parsed.rating).toBe(784)
    expect(parsed.streak).toBe(0)
    expect(parsed.solvedIds).toContain('p-fork-mate')
  })

  it('changing theme during show solution applies hinted without increasing rating and resets streak', () => {
    vi.useFakeTimers()
    const storage = createMemoryStorage()
    storage.setItem(
      PUZZLE_STORAGE_KEY,
      JSON.stringify({ rating: 750, solvedIds: [], streak: 2 }),
    )

    renderPuzzlePage({
      puzzles: [BLACK_FORK_MATE_PUZZLE, FORK_PUZZLE],
      storage,
      replyDelayMs: 400,
    })

    expect(screen.getByText('Seri: 2')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Çözümü göster' }))

    // Change theme mid-solution before the 400ms timer fires next move
    fireEvent.change(screen.getByRole('combobox', { name: 'Konu' }), {
      target: { value: 'fork' },
    })

    expect(
      screen.getByText('Beyaz oynar — en iyi hamleyi bul'),
    ).toBeInTheDocument()
    // Hinted at 750 vs 800 puzzle rating must not increase rating (stays 750)
    expect(screen.getByText('Puanın: 750')).toBeInTheDocument()
    expect(screen.getByText('Seri: 0')).toBeInTheDocument()

    const raw = storage.getItem(PUZZLE_STORAGE_KEY)
    expect(raw).not.toBeNull()
    const parsed = JSON.parse(raw!)
    expect(parsed.rating).toBe(750)
    expect(parsed.streak).toBe(0)
    expect(parsed.solvedIds).toContain('p-fork-mate')

    // Advancing timers must not resume the cancelled solution playback
    act(() => {
      vi.advanceTimersByTime(1200)
    })
    expect(
      screen.getByText('Beyaz oynar — en iyi hamleyi bul'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Çözüm gösterildi.')).toBeNull()
  })

  it('blocks board input during 400ms opponent reply delay until timer fires', () => {
    vi.useFakeTimers()
    const { container } = renderPuzzlePage({
      puzzles: [BLACK_MATE_IN_2],
      replyDelayMs: 400,
    })

    fireEvent.click(getSquare(container, 'c7'))
    fireEvent.click(getSquare(container, 'c1'))

    expect(screen.getByText('Doğru! Devam et.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'İpucu' })).toBeDisabled()
    expect(
      screen.getByRole('button', { name: 'Çözümü göster' }),
    ).toBeDisabled()

    // Attempt board input while reply is pending -> must be ignored
    fireEvent.click(getSquare(container, 'c1'))
    fireEvent.click(getSquare(container, 'f1'))
    expect(screen.getByText('Doğru! Devam et.')).toBeInTheDocument()
    expect(
      getSquare(container, 'f1').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).toBeNull()

    act(() => {
      vi.advanceTimersByTime(399)
    })
    expect(
      getSquare(container, 'f1').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).toBeNull()
    expect(screen.getByRole('button', { name: 'İpucu' })).toBeDisabled()

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(
      getSquare(container, 'f1').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).not.toBeNull()
    expect(screen.getByRole('button', { name: 'İpucu' })).toBeEnabled()

    // Now final move succeeds
    fireEvent.click(getSquare(container, 'c1'))
    fireEvent.click(getSquare(container, 'f1'))
    expect(screen.getByText('Çözüldü!')).toBeInTheDocument()
  })

  it('cancels pending 400ms opponent reply timer on next puzzle, theme change, and unmount', () => {
    vi.useFakeTimers()

    // 1. 'Sonraki bulmaca' cancels pending reply timer
    const first = renderPuzzlePage({
      puzzles: [BLACK_MATE_IN_2, WHITE_MATE_IN_1],
      replyDelayMs: 400,
    })
    fireEvent.click(getSquare(first.container, 'c7'))
    fireEvent.click(getSquare(first.container, 'c1'))
    fireEvent.click(screen.getByRole('button', { name: 'Sonraki bulmaca' }))

    expect(
      screen.getByText('Beyaz oynar — en iyi hamleyi bul'),
    ).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(
      screen.getByText('Beyaz oynar — en iyi hamleyi bul'),
    ).toBeInTheDocument()
    expect(
      getSquare(first.container, 'f1').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).toBeNull()
    first.unmount()

    // 2. Theme change cancels pending reply timer
    const second = renderPuzzlePage({
      puzzles: [BLACK_MATE_IN_2, FORK_PUZZLE],
      replyDelayMs: 400,
    })
    fireEvent.click(getSquare(second.container, 'c7'))
    fireEvent.click(getSquare(second.container, 'c1'))
    fireEvent.change(screen.getByRole('combobox', { name: 'Konu' }), {
      target: { value: 'fork' },
    })

    expect(
      screen.getByText('Beyaz oynar — en iyi hamleyi bul'),
    ).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(
      screen.getByText('Beyaz oynar — en iyi hamleyi bul'),
    ).toBeInTheDocument()
    expect(
      getSquare(second.container, 'e7').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).not.toBeNull()
    second.unmount()

    // 3. Unmount cancels pending reply timer without errors or warnings
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const third = renderPuzzlePage({
        puzzles: [BLACK_MATE_IN_2],
        replyDelayMs: 400,
      })
      fireEvent.click(getSquare(third.container, 'c7'))
      fireEvent.click(getSquare(third.container, 'c1'))
      third.unmount()

      act(() => {
        vi.advanceTimersByTime(1000)
      })
      expect(errorSpy).not.toHaveBeenCalled()
      expect(warnSpy).not.toHaveBeenCalled()
    } finally {
      errorSpy.mockRestore()
      warnSpy.mockRestore()
    }
  })

  it('show solution advances step-by-step on 400ms cadence, clears stale feedback, and ends with Çözüm gösterildi.', () => {
    vi.useFakeTimers()
    const { container } = renderPuzzlePage({
      puzzles: [BLACK_MATE_IN_2],
      replyDelayMs: 400,
    })

    // Trigger stale wrong-move feedback first
    fireEvent.click(getSquare(container, 'c7'))
    fireEvent.click(getSquare(container, 'c6'))
    expect(screen.getByText('Yanlış hamle. Tekrar dene.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Çözümü göster' }))

    // Immediately: first solution move c7 -> c1 lands and stale feedback is cleared
    expect(screen.queryByText('Yanlış hamle. Tekrar dene.')).toBeNull()
    expect(screen.queryByText('Çözüm gösterildi.')).toBeNull()
    expect(
      getSquare(container, 'c1').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).not.toBeNull()
    expect(
      getSquare(container, 'f1').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).toBeNull()

    // After 400ms: opponent move f2 -> f1 lands
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(
      getSquare(container, 'f1').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).not.toBeNull()
    expect(screen.queryByText('Çözüm gösterildi.')).toBeNull()

    // After another 400ms: final move c1 -> f1 lands and solution completes
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(
      getSquare(container, 'c1').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).toBeNull()
    expect(screen.getByText('Çözüm gösterildi.')).toBeInTheDocument()
  })

  it('shows ?? badge on wrong move destination, !! on correct/solving moves, and clears appropriately', () => {
    vi.useFakeTimers()
    const { container } = renderPuzzlePage({
      puzzles: [BLACK_MATE_IN_2, WHITE_MATE_IN_1],
      replyDelayMs: 400,
    })

    // Initially no badge
    expect(screen.queryByTestId('square-badge')).toBeNull()

    // Wrong move b4 -> a3 shows ?? badge on a3
    fireEvent.click(getSquare(container, 'b4'))
    fireEvent.click(getSquare(container, 'a3'))
    const wrongBadge = screen.getByTestId('square-badge')
    expect(wrongBadge).toHaveAttribute('data-square', 'a3')
    expect(wrongBadge).toHaveAttribute('aria-label', 'Yanlış hamle')
    expect(wrongBadge).toHaveTextContent('??')

    // Hint clears badge
    fireEvent.click(screen.getByRole('button', { name: 'İpucu' }))
    expect(screen.queryByTestId('square-badge')).toBeNull()

    // Correct non-final move c7 -> c1 shows !! badge on c1 until opponent replies
    fireEvent.click(getSquare(container, 'c7'))
    fireEvent.click(getSquare(container, 'c1'))
    const correctBadge = screen.getByTestId('square-badge')
    expect(correctBadge).toHaveAttribute('data-square', 'c1')
    expect(correctBadge).toHaveAttribute('aria-label', 'Doğru hamle')
    expect(correctBadge).toHaveTextContent('!!')

    // Opponent reply f2 -> f1 lands after 400ms and clears the badge
    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(screen.queryByTestId('square-badge')).toBeNull()

    // Final solving move c1 -> f1 shows !! badge on f1 and keeps it visible
    fireEvent.click(getSquare(container, 'c1'))
    fireEvent.click(getSquare(container, 'f1'))
    const solvedBadge = screen.getByTestId('square-badge')
    expect(solvedBadge).toHaveAttribute('data-square', 'f1')
    expect(solvedBadge).toHaveAttribute('aria-label', 'Doğru hamle')
    expect(solvedBadge).toHaveTextContent('!!')

    // Next puzzle clears the badge
    fireEvent.click(screen.getByRole('button', { name: 'Sonraki bulmaca' }))
    expect(screen.queryByTestId('square-badge')).toBeNull()

    // Wrong move on next puzzle, then 'Çözümü göster' clears the badge
    fireEvent.click(getSquare(container, 'b1'))
    fireEvent.click(getSquare(container, 'b2'))
    expect(screen.getByTestId('square-badge')).toHaveAttribute(
      'data-square',
      'b2',
    )
    expect(screen.getByTestId('square-badge')).toHaveTextContent('??')

    fireEvent.click(screen.getByRole('button', { name: 'Çözümü göster' }))
    expect(screen.queryByTestId('square-badge')).toBeNull()
  })
})
