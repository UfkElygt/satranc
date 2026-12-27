import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'

describe('App shell', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })
  it('renders six sidebar items', () => {
    render(<App />)
    const labels = ['Öğren', 'Bulmacalar', 'Bot', 'Arkadaş', 'Analiz', 'Ayarlar']
    for (const label of labels) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
    }
  })

  it('defaults to bot section', () => {
    render(<App />)
    expect(screen.getByRole('button', { name: 'Bot' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(
      screen.getByRole('heading', { name: 'Bota karşı oyna' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Yeni başlayan' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Yakında')).not.toBeInTheDocument()
  })

  it('unbuilt section shows Yakında', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Arkadaş' }))
    expect(screen.getByRole('button', { name: 'Arkadaş' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('heading', { name: 'Arkadaş' })).toBeInTheDocument()
    expect(screen.getByText(/Yakında/)).toBeInTheDocument()
  })

  it('opens Öğren page from sidebar without Yakında', async () => {
    localStorage.clear()
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Öğren' }))
    expect(screen.getByRole('button', { name: 'Öğren' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('heading', { name: 'Öğren' })).toBeInTheDocument()
    expect(screen.getByText('Tamamlanan: 0 / 15')).toBeInTheDocument()
    expect(screen.queryByText('Yakında')).not.toBeInTheDocument()
  })

  it('opens Bulmacalar page from sidebar without Yakında', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Bulmacalar' }))
    expect(screen.getByRole('button', { name: 'Bulmacalar' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(
      screen.getByRole('heading', { name: 'Bulmacalar' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Yakında')).not.toBeInTheDocument()
  })

  it('navigates to Ayarlar settings page', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Ayarlar' }))
    expect(screen.getByRole('heading', { name: 'Ayarlar' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Tahta teması' })).toBeInTheDocument()
    expect(screen.queryByText('Yakında')).not.toBeInTheDocument()
  })

  it('theme change in Ayarlar reflects on Bot board', async () => {
    localStorage.clear()
    const user = userEvent.setup()
    const { container } = render(<App />)

    await user.click(screen.getByRole('button', { name: 'Ayarlar' }))
    const themeGroup = screen.getByRole('group', { name: 'Tahta teması' })
    await user.click(within(themeGroup).getByRole('button', { name: 'Mavi' }))
    await user.click(screen.getByRole('button', { name: 'Bot' }))

    const a8Square = container.querySelector('[data-square="a8"]')
    expect(a8Square).not.toBeNull()
    expect(a8Square).toHaveStyle({ backgroundColor: '#dee3e6' })
  })

  it('preserves active bot game board position and move list across tab switches', async () => {
    localStorage.clear()
    const user = userEvent.setup()
    const { container } = render(<App />)

    const e2Before = container.querySelector('[data-square="e2"]')!
    const e4Before = container.querySelector('[data-square="e4"]')!
    expect(
      e2Before.querySelector('[aria-roledescription="draggable"]'),
    ).not.toBeNull()
    expect(
      e4Before.querySelector('[aria-roledescription="draggable"]'),
    ).toBeNull()

    await user.click(e2Before)
    await user.click(e4Before)

    expect(
      screen.getByRole('list', { name: 'Hamleler' }),
    ).toHaveTextContent('1. e4')

    // Switch to Ayarlar and Bulmacalar, ensuring Bot UI is hidden while away
    await user.click(screen.getByRole('button', { name: 'Ayarlar' }))
    expect(
      screen.queryByRole('heading', { name: 'Bota karşı oyna' }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Bulmacalar' }))
    expect(
      screen.queryByRole('heading', { name: 'Bota karşı oyna' }),
    ).not.toBeInTheDocument()

    // Switch back to Bot and verify position + move list persisted
    await user.click(screen.getByRole('button', { name: 'Bot' }))
    expect(
      screen.getByRole('heading', { name: 'Bota karşı oyna' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('list', { name: 'Hamleler' }),
    ).toHaveTextContent('1. e4')

    const e2After = container.querySelector('[data-square="e2"]')!
    const e4After = container.querySelector('[data-square="e4"]')!
    expect(
      e2After.querySelector('[aria-roledescription="draggable"]'),
    ).toBeNull()
    expect(
      e4After.querySelector('[aria-roledescription="draggable"]'),
    ).not.toBeNull()
  })

  it('opens Analiz directly from sidebar with empty state and leaves unbuilt sections as Yakında', async () => {
    localStorage.clear()
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Analiz' }))
    expect(screen.getByRole('button', { name: 'Analiz' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(
      screen.getByRole('heading', { name: 'Oyun analizi' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Analiz edilecek oyun yok. Bota karşı bir oyun oynayın veya PGN yapıştırın.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText('Yakında')).not.toBeInTheDocument()

    for (const label of ['Arkadaş']) {
      await user.click(screen.getByRole('button', { name: label }))
      expect(screen.getByRole('heading', { name: label })).toBeInTheDocument()
      expect(screen.getByText('Yakında')).toBeInTheDocument()
    }
  })

  it('transitions from Bot Oyunu analiz et to Analiz with moves, spawns worker lazily, and preserves state across tabs', async () => {
    localStorage.clear()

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
    const { container, unmount } = render(<App />)

    // Only BotPage spawns a worker initially; AnalysisPage is mounted lazily
    expect(MockBrowserWorker.instances).toHaveLength(1)
    const botWorker = MockBrowserWorker.instances[0]

    await user.click(container.querySelector('[data-square="e2"]')!)
    await user.click(container.querySelector('[data-square="e4"]')!)
    await act(async () => {
      botWorker.emit('uciok\nbestmove e7e5')
    })

    expect(screen.getByRole('list', { name: 'Hamleler' })).toHaveTextContent(
      '1. e4 e5',
    )

    await user.click(screen.getByRole('button', { name: 'Oyunu analiz et' }))

    expect(screen.getByRole('button', { name: 'Analiz' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(
      screen.getByRole('heading', { name: 'Oyun analizi' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Yakında')).not.toBeInTheDocument()
    expect(
      screen.getByText('Analiz ediliyor… (0 / 2)'),
    ).toBeInTheDocument()

    // AnalysisPage worker spawned on first Analiz transition
    expect(MockBrowserWorker.instances).toHaveLength(2)
    const analysisWorker = MockBrowserWorker.instances[1]

    await act(async () => {
      analysisWorker.emit(
        'uciok\ninfo depth 10 score cp 20\nbestmove e2e4',
      )
    })
    await act(async () => {
      analysisWorker.emit('info depth 10 score cp -20\nbestmove e7e5')
    })
    await act(async () => {
      analysisWorker.emit('info depth 10 score cp 15\nbestmove g1f3')
    })

    expect(
      await screen.findByRole('table', { name: 'Hamle özeti' }),
    ).toBeInTheDocument()
    const detail = screen.getByTestId('analysis-detail')
    expect(detail).toHaveTextContent('1. e4')

    // Switch to Ayarlar: AnalysisPage stays mounted but hidden and ignores keyboard shortcuts
    await user.click(screen.getByRole('button', { name: 'Ayarlar' }))
    expect(
      screen.queryByRole('heading', { name: 'Oyun analizi' }),
    ).not.toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'ArrowRight' })

    // Switch back to Analiz: completed analysis and selected ply (1. e4) are preserved, no new worker
    await user.click(screen.getByRole('button', { name: 'Analiz' }))
    expect(MockBrowserWorker.instances).toHaveLength(2)
    expect(
      screen.getByRole('table', { name: 'Hamle özeti' }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('analysis-detail')).toHaveTextContent('1. e4')

    unmount()
  })

  it('toggles sound via small sidebar mute button and persists soundEnabled', async () => {
    localStorage.clear()
    const user = userEvent.setup()
    render(<App />)

    const muteBtn = screen.getByRole('button', { name: 'Sesi kapat' })
    expect(muteBtn).toHaveAttribute('aria-pressed', 'false')

    await user.click(muteBtn)

    const unmuteBtn = screen.getByRole('button', { name: 'Sesi aç' })
    expect(unmuteBtn).toHaveAttribute('aria-pressed', 'true')
    expect(localStorage.getItem('satranc.ayarlar')).toContain(
      '"soundEnabled":false',
    )

    // Verify SettingsPage checkbox reflects the same muted state
    await user.click(screen.getByRole('button', { name: 'Ayarlar' }))
    expect(
      screen.getByRole('checkbox', { name: 'Ses efektleri' }),
    ).not.toBeChecked()

    // Toggle sound back on via sidebar button
    await user.click(unmuteBtn)
    expect(screen.getByRole('button', { name: 'Sesi kapat' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(localStorage.getItem('satranc.ayarlar')).toContain(
      '"soundEnabled":true',
    )
    expect(
      screen.getByRole('checkbox', { name: 'Ses efektleri' }),
    ).toBeChecked()
  })
})
