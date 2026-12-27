import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEFAULT_POSITION } from 'chess.js'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Engine, EngineMove } from '../engine/engine'
import type { BotLevel } from '../engine/levels'
import * as sound from '../game/sound'
import { SettingsProvider } from '../settings/SettingsContext'
import { BotPage } from './BotPage'

type PendingCall = {
  fen: string
  level: BotLevel
  resolve: (move: EngineMove | null) => void
}

function createFakeEngine() {
  const calls: PendingCall[] = []
  const cancel = vi.fn()
  const terminate = vi.fn()

  const bestMove = vi.fn((fen: string, level: BotLevel) => {
    return new Promise<EngineMove | null>((resolve) => {
      calls.push({ fen, level, resolve })
    })
  })

  const engine = {
    bestMove,
    cancel,
    terminate,
  } as unknown as Engine

  return {
    engine,
    calls,
    bestMove,
    cancel,
    terminate,
    lastCall() {
      const call = calls[calls.length - 1]
      if (!call) throw new Error('Expected at least one bestMove call')
      return call
    },
  }
}

function getSquare(container: HTMLElement, sq: string): HTMLElement {
  const el = container.querySelector<HTMLElement>(`[data-square="${sq}"]`)
  if (!el) throw new Error(`Square ${sq} not found`)
  return el
}

function renderBotPage(
  engine?: Engine,
  onAnalyze?: (data: { sans: string[]; orientation: 'white' | 'black' }) => void,
) {
  return render(
    <SettingsProvider>
      <BotPage engine={engine} onAnalyze={onAnalyze} />
    </SettingsProvider>,
  )
}

describe('BotPage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders board, 5 level buttons, 3 color buttons, action buttons, and initial defaults', () => {
    const fake = createFakeEngine()
    const { container } = renderBotPage(fake.engine)

    const levelNames = ['Yeni başlayan', 'Kolay', 'Orta', 'Zor', 'Usta']
    for (const name of levelNames) {
      const btn = screen.getByRole('button', { name })
      expect(btn).toHaveAttribute(
        'aria-pressed',
        name === 'Yeni başlayan' ? 'true' : 'false',
      )
    }

    const colorNames = ['Beyaz', 'Siyah', 'Rastgele']
    for (const name of colorNames) {
      const btn = screen.getByRole('button', { name })
      expect(btn).toHaveAttribute(
        'aria-pressed',
        name === 'Beyaz' ? 'true' : 'false',
      )
    }

    expect(screen.getByRole('button', { name: 'Yeni oyun' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Geri al' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'İpucu' })).toBeEnabled()
    expect(screen.getByRole('list', { name: 'Hamleler' })).toBeInTheDocument()
    expect(screen.queryByText('Bot düşünüyor…')).not.toBeInTheDocument()

    // White orientation: top-left first square in DOM is a8
    const firstSquare = container.querySelector('[data-square]')
    expect(firstSquare).toHaveAttribute('data-square', 'a8')
  })

  it('plays a move, displays thinking indicator, applies bot reply, and supports undo', async () => {
    const user = userEvent.setup()
    const fake = createFakeEngine()
    const { container } = renderBotPage(fake.engine)

    await user.click(getSquare(container, 'e2'))
    await user.click(getSquare(container, 'e4'))

    expect(screen.getByText('Bot düşünüyor…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Geri al' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'İpucu' })).toBeDisabled()

    await act(async () => {
      fake.lastCall().resolve({ from: 'e7', to: 'e5' })
    })

    expect(screen.queryByText('Bot düşünüyor…')).not.toBeInTheDocument()
    const moveItems = screen.getAllByRole('listitem')
    expect(moveItems).toHaveLength(1)
    expect(moveItems[0]).toHaveTextContent('1. e4 e5')

    await user.click(screen.getByRole('button', { name: 'Geri al' }))
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Geri al' })).toBeDisabled()
  })

  it('starts a black game with black board orientation and immediate engine query', async () => {
    const user = userEvent.setup()
    const fake = createFakeEngine()
    const { container } = renderBotPage(fake.engine)

    await user.click(screen.getByRole('button', { name: 'Orta' }))
    await user.click(screen.getByRole('button', { name: 'Siyah' }))
    expect(screen.getByRole('button', { name: 'Orta' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Siyah' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await user.click(screen.getByRole('button', { name: 'Yeni oyun' }))

    // Black orientation: top-left first square in DOM is h1
    const firstSquare = container.querySelector('[data-square]')
    expect(firstSquare).toHaveAttribute('data-square', 'h1')

    expect(fake.bestMove).toHaveBeenCalledTimes(1)
    expect(fake.lastCall().fen).toBe(DEFAULT_POSITION)
    expect(fake.lastCall().level.id).toBe('orta')
    expect(screen.getByText('Bot düşünüyor…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Geri al' })).toBeDisabled()

    await act(async () => {
      fake.lastCall().resolve({ from: 'd2', to: 'd4' })
    })

    expect(screen.queryByText('Bot düşünüyor…')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Geri al' })).toBeDisabled()

    // Black player now responds d7->d5
    await user.click(getSquare(container, 'd7'))
    await user.click(getSquare(container, 'd5'))
    expect(screen.getByRole('button', { name: 'Geri al' })).toBeEnabled()
  })

  it('renders hint arrow from usta engine and clears it on next move', async () => {
    const user = userEvent.setup()
    const fake = createFakeEngine()
    const { container } = renderBotPage(fake.engine)

    expect(container.querySelector('svg marker')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'İpucu' }))
    expect(fake.lastCall().level.id).toBe('usta')

    await act(async () => {
      fake.lastCall().resolve({ from: 'e2', to: 'e4' })
    })

    expect(container.querySelector('svg marker')).not.toBeNull()

    await user.click(getSquare(container, 'e2'))
    await user.click(getSquare(container, 'e4'))
    expect(container.querySelector('svg marker')).toBeNull()
  })

  it('shows result banner with Yeni oyun button on checkmate and starts fresh game', async () => {
    const user = userEvent.setup()
    const fake = createFakeEngine()
    const { container } = renderBotPage(fake.engine)

    // Fool's mate: 1. f3 e5 2. g4 Qh4#
    await user.click(getSquare(container, 'f2'))
    await user.click(getSquare(container, 'f3'))
    await act(async () => {
      fake.lastCall().resolve({ from: 'e7', to: 'e5' })
    })

    await user.click(getSquare(container, 'g2'))
    await user.click(getSquare(container, 'g4'))
    await act(async () => {
      fake.lastCall().resolve({ from: 'd8', to: 'h4' })
    })

    const banner = screen.getByRole('region', { name: 'Oyun sonucu' })
    expect(within(banner).getByText('Mat — Siyah kazandı')).toBeInTheDocument()

    const bannerNewGameBtn = within(banner).getByRole('button', {
      name: 'Yeni oyun',
    })
    await user.click(bannerNewGameBtn)

    expect(
      screen.queryByRole('region', { name: 'Oyun sonucu' }),
    ).not.toBeInTheDocument()
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
  })

  it('does not terminate externally provided engine on unmount and renders without engine prop', () => {
    const fake = createFakeEngine()
    const { unmount } = renderBotPage(fake.engine)
    unmount()
    expect(fake.terminate).not.toHaveBeenCalled()

    const defaultView = renderBotPage()
    expect(
      screen.getByRole('button', { name: 'Yeni başlayan' }),
    ).toBeInTheDocument()
    defaultView.unmount()
  })

  it('manages internal Stockfish worker cleanly under React StrictMode', async () => {
    class MockBrowserWorker {
      static instances: MockBrowserWorker[] = []
      sent: string[] = []
      terminated = false
      onmessage: ((e: MessageEvent<string>) => void) | null = null

      constructor(_url: string) {
        MockBrowserWorker.instances.push(this)
      }

      postMessage(msg: string) {
        this.sent.push(msg)
      }

      terminate() {
        this.terminated = true
      }

      emit(data: string) {
        this.onmessage?.({ data } as MessageEvent<string>)
      }
    }

    vi.stubGlobal('Worker', MockBrowserWorker)
    const user = userEvent.setup()

    const view = render(
      <StrictMode>
        <SettingsProvider>
          <BotPage />
        </SettingsProvider>
      </StrictMode>,
    )

    // StrictMode mounts -> cleans up -> remounts: last worker instance is live
    const activeWorker =
      MockBrowserWorker.instances[MockBrowserWorker.instances.length - 1]
    expect(activeWorker).toBeDefined()
    expect(activeWorker.terminated).toBe(false)
    expect(activeWorker.sent).toContain('uci')

    await user.click(getSquare(view.container, 'e2'))
    await user.click(getSquare(view.container, 'e4'))

    await act(async () => {
      activeWorker.emit('uciok\nbestmove e7e5')
    })

    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('1. e4 e5')

    view.unmount()
    expect(activeWorker.terminated).toBe(true)
  })

  it('shows error alert with Tekrar dene button when engine fails and resumes game on retry', async () => {
    const user = userEvent.setup()
    const fake = createFakeEngine()
    const { container } = renderBotPage(fake.engine)

    await user.click(getSquare(container, 'e2'))
    await user.click(getSquare(container, 'e4'))
    expect(screen.getByText('Bot düşünüyor…')).toBeInTheDocument()

    await act(async () => {
      fake.lastCall().resolve(null)
    })

    expect(screen.queryByText('Bot düşünüyor…')).not.toBeInTheDocument()
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Bot hamlesi hesaplanamadı.')
    const retryBtn = within(alert).getByRole('button', { name: 'Tekrar dene' })

    await user.click(retryBtn)

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByText('Bot düşünüyor…')).toBeInTheDocument()
    expect(fake.bestMove).toHaveBeenCalledTimes(2)

    await act(async () => {
      fake.lastCall().resolve({ from: 'e7', to: 'e5' })
    })

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByText('Bot düşünüyor…')).not.toBeInTheDocument()
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('1. e4 e5')
  })

  it('enables Oyunu analiz et after moves and passes sans and orientation to onAnalyze', async () => {
    const user = userEvent.setup()
    const fake = createFakeEngine()
    const onAnalyze = vi.fn()
    const { container } = renderBotPage(fake.engine, onAnalyze)

    const analyzeBtn = screen.getByRole('button', { name: 'Oyunu analiz et' })
    expect(analyzeBtn).toBeDisabled()

    await user.click(getSquare(container, 'e2'))
    await user.click(getSquare(container, 'e4'))
    await act(async () => {
      fake.lastCall().resolve({ from: 'e7', to: 'e5' })
    })

    expect(
      screen.getAllByRole('button', { name: 'Oyunu analiz et' }),
    ).toHaveLength(1)
    expect(analyzeBtn).toBeEnabled()

    await user.click(analyzeBtn)
    expect(onAnalyze).toHaveBeenCalledTimes(1)
    expect(onAnalyze).toHaveBeenLastCalledWith({
      sans: ['e4', 'e5'],
      orientation: 'white',
    })

    await user.click(screen.getByRole('button', { name: 'Siyah' }))
    await user.click(screen.getByRole('button', { name: 'Yeni oyun' }))
    await act(async () => {
      fake.lastCall().resolve({ from: 'd2', to: 'd4' })
    })

    await user.click(screen.getByRole('button', { name: 'Oyunu analiz et' }))
    expect(onAnalyze).toHaveBeenCalledTimes(2)
    expect(onAnalyze).toHaveBeenLastCalledWith({
      sans: ['d4'],
      orientation: 'black',
    })
  })

  it('renders single Oyunu analiz et inside result banner on checkmate', async () => {
    const user = userEvent.setup()
    const fake = createFakeEngine()
    const onAnalyze = vi.fn()
    const { container } = renderBotPage(fake.engine, onAnalyze)

    // Fool's mate: 1. f3 e5 2. g4 Qh4#
    await user.click(getSquare(container, 'f2'))
    await user.click(getSquare(container, 'f3'))
    await act(async () => {
      fake.lastCall().resolve({ from: 'e7', to: 'e5' })
    })

    await user.click(getSquare(container, 'g2'))
    await user.click(getSquare(container, 'g4'))
    await act(async () => {
      fake.lastCall().resolve({ from: 'd8', to: 'h4' })
    })

    const allAnalyzeBtns = screen.getAllByRole('button', {
      name: 'Oyunu analiz et',
    })
    expect(allAnalyzeBtns).toHaveLength(1)

    const banner = screen.getByRole('region', { name: 'Oyun sonucu' })
    const bannerAnalyzeBtn = within(banner).getByRole('button', {
      name: 'Oyunu analiz et',
    })
    await user.click(bannerAnalyzeBtn)

    expect(onAnalyze).toHaveBeenCalledTimes(1)
    expect(onAnalyze).toHaveBeenCalledWith({
      sans: ['f3', 'e5', 'g4', 'Qh4#'],
      orientation: 'white',
    })
  })

  it('plays move sounds on player and bot moves and stays silent on mount, undo, and reset', async () => {
    const user = userEvent.setup()
    const playSpy = vi.spyOn(sound, 'playSound')
    const fake = createFakeEngine()
    const { container } = renderBotPage(fake.engine)

    expect(playSpy).not.toHaveBeenCalled()

    await user.click(getSquare(container, 'e2'))
    await user.click(getSquare(container, 'e4'))
    expect(playSpy).toHaveBeenLastCalledWith('move', true)

    await act(async () => {
      fake.lastCall().resolve({ from: 'e7', to: 'e5' })
    })
    expect(playSpy).toHaveBeenCalledTimes(2)
    expect(playSpy).toHaveBeenLastCalledWith('move', true)

    await user.click(screen.getByRole('button', { name: 'Geri al' }))
    expect(playSpy).toHaveBeenCalledTimes(2)

    await user.click(screen.getByRole('button', { name: 'Yeni oyun' }))
    expect(playSpy).toHaveBeenCalledTimes(2)
  })
})
