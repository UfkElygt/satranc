import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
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
})
