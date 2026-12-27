import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Chess } from 'chess.js'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChessComGame } from '../analysis/chessCom'
import type { Engine, PositionEvaluation } from '../engine/engine'
import * as sound from '../game/sound'
import { SettingsProvider } from '../settings/SettingsContext'
import { AnalysisPage, type AnalysisGameInput } from './AnalysisPage'

type PendingEvalCall = {
  fen: string
  depth?: number
  resolve: (evaluation: PositionEvaluation | null) => void
}

function createQueuedEvalEngine() {
  const calls: PendingEvalCall[] = []
  let activeCall: PendingEvalCall | null = null

  const cancel = vi.fn(() => {
    if (activeCall) {
      const pending = activeCall
      activeCall = null
      pending.resolve(null)
    }
  })
  const terminate = vi.fn()

  const evaluate = vi.fn((fen: string, opts?: { depth?: number }) => {
    return new Promise<PositionEvaluation | null>((resolve) => {
      const entry: PendingEvalCall = { fen, depth: opts?.depth, resolve }
      calls.push(entry)
      activeCall = entry
    })
  })

  const engine = {
    evaluate,
    cancel,
    terminate,
  } as unknown as Engine

  return {
    engine,
    calls,
    evaluate,
    cancel,
    terminate,
    lastCall() {
      const call = calls[calls.length - 1]
      if (!call) throw new Error('Expected at least one evaluate call')
      return call
    },
  }
}

function createFoolsMateEvaluations(): Map<string, PositionEvaluation> {
  const chess = new Chess()
  const startFen = chess.fen()
  chess.move('f3')
  const fenAfterF3 = chess.fen()
  chess.move('e5')
  const fenAfterE5 = chess.fen()
  chess.move('g4')
  const fenAfterG4 = chess.fen()

  return new Map<string, PositionEvaluation>([
    [
      startFen,
      {
        score: { type: 'cp', value: 20 },
        bestMove: { from: 'e2', to: 'e4' },
      },
    ],
    [
      fenAfterF3,
      {
        score: { type: 'cp', value: -60 },
        bestMove: { from: 'e7', to: 'e5' },
      },
    ],
    [
      fenAfterE5,
      {
        score: { type: 'cp', value: -50 },
        bestMove: { from: 'd2', to: 'd4' },
      },
    ],
    [
      fenAfterG4,
      {
        score: { type: 'mate', value: -1 },
        bestMove: { from: 'd8', to: 'h4' },
      },
    ],
  ])
}

function createMapEngine(evals: Map<string, PositionEvaluation>) {
  const cancel = vi.fn()
  const terminate = vi.fn()
  const evaluate = vi.fn(async (fen: string) => evals.get(fen) ?? null)
  const engine = {
    evaluate,
    cancel,
    terminate,
  } as unknown as Engine
  return { engine, evaluate, cancel, terminate }
}

function renderAnalysisPage(props: {
  game?: AnalysisGameInput | null
  engine?: Engine
  fetchChessCom?: (username: string) => Promise<ChessComGame[]>
} = {}) {
  return render(
    <SettingsProvider>
      <AnalysisPage
        game={props.game}
        engine={props.engine}
        fetchChessCom={props.fetchChessCom}
      />
    </SettingsProvider>,
  )
}

describe('AnalysisPage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders Turkish empty state, distinct analysis board id, eval bar, and PGN form', () => {
    const fake = createQueuedEvalEngine()
    const { container } = renderAnalysisPage({ engine: fake.engine })

    expect(
      screen.getByRole('heading', { name: 'Oyun analizi' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Analiz edilecek oyun yok. Bota karşı bir oyun oynayın veya PGN yapıştırın.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('region', { name: 'Değerlendirme çubuğu' }),
    ).toHaveTextContent('0.0')
    expect(
      screen.getByRole('textbox', { name: 'PGN metni' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'PGN analiz et' }),
    ).toBeInTheDocument()
    expect(container.querySelector('#analysis-board-board')).not.toBeNull()
    expect(container.querySelector('#game-board-board')).toBeNull()
    expect(fake.evaluate).not.toHaveBeenCalled()
  })

  it('invalid PGN shows Turkish error and valid PGN clears error and populates annotated moves', async () => {
    const user = userEvent.setup()
    const evals = createFoolsMateEvaluations()
    const fake = createMapEngine(evals)
    renderAnalysisPage({ engine: fake.engine })

    // Empty submission -> Geçersiz PGN.
    await user.click(screen.getByRole('button', { name: 'PGN analiz et' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Geçersiz PGN.')
    expect(fake.evaluate).not.toHaveBeenCalled()

    // Invalid move text -> Geçersiz PGN.
    const textarea = screen.getByRole('textbox', { name: 'PGN metni' })
    await user.type(textarea, '1. e4 e5 2. Qh5 Kf7')
    await user.click(screen.getByRole('button', { name: 'PGN analiz et' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Geçersiz PGN.')

    // Valid PGN with White/Black headers -> clears alert, runs analysis, populates summary with player nicks and annotated moves
    await user.clear(textarea)
    await user.paste('[White "ufuk"]\n[Black "magnus"]\n\n1. f3 e5 2. g4 Qh4#')
    await user.click(screen.getByRole('button', { name: 'PGN analiz et' }))

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(
      await screen.findByRole('table', { name: 'Hamle özeti' }),
    ).toBeInTheDocument()

    // Default selected ply after completion is ply 1 (1. f3)
    const detail = screen.getByTestId('analysis-detail')
    expect(detail).toHaveTextContent('1. f3')
    expect(detail).toHaveTextContent('Hatalı')
    expect(detail).toHaveTextContent('Daha iyisi: e4')

    const summaryTable = screen.getByRole('table', { name: 'Hamle özeti' })
    expect(within(summaryTable).getByText('Beyaz')).toBeInTheDocument()
    expect(within(summaryTable).getByText('Siyah')).toBeInTheDocument()
    expect(within(summaryTable).getByText(/\(ufuk\)/)).toBeInTheDocument()
    expect(within(summaryTable).getByText(/\(magnus\)/)).toBeInTheDocument()
    expect(within(summaryTable).getByText('Büyük hata')).toBeInTheDocument()
  })

  it('steps through plies, shows Büyük hata with Daha iyisi and board SVG arrow, and updates board and eval bar', async () => {
    const user = userEvent.setup()
    const evals = createFoolsMateEvaluations()
    const fake = createMapEngine(evals)
    const { container } = renderAnalysisPage({
      game: { id: 1, sans: ['f3', 'e5', 'g4', 'Qh4#'], orientation: 'white' },
      engine: fake.engine,
    })

    await screen.findByRole('table', { name: 'Hamle özeti' })

    const evalBar = screen.getByRole('region', { name: 'Değerlendirme çubuğu' })
    const detail = screen.getByTestId('analysis-detail')

    // Default ply 1 (1. f3): scoreAfter -60 -> -0.6, mover's green bestMove arrow e2->e4, inaccuracy square tint
    expect(detail).toHaveTextContent('1. f3')
    expect(evalBar).toHaveTextContent('-0.6')
    const ply1ArrowMarker = container.querySelector('#analysis-board-board > svg marker')
    expect(ply1ArrowMarker).not.toBeNull()
    expect(ply1ArrowMarker?.getAttribute('id')).toContain('e2-e4')
    expect(
      container.querySelector('#analysis-board-board > svg path'),
    ).toHaveAttribute('stroke', '#5c9a42')
    const f2Inner = container.querySelector<HTMLElement>(
      '[data-square="f2"]',
    )?.lastElementChild as HTMLElement
    const f3Inner = container.querySelector<HTMLElement>(
      '[data-square="f3"]',
    )?.lastElementChild as HTMLElement
    expect(f2Inner.style.background).toContain('rgba(196, 154, 58, 0.48)')
    expect(f3Inner.style.background).toContain('rgba(196, 154, 58, 0.48)')

    // Navigate to ply 0 via İlk -> startBestMove green arrow e2->e4 and visible 'En iyi hamle: e4'
    await user.click(screen.getByRole('button', { name: 'İlk' }))
    expect(detail).toHaveTextContent('Başlangıç konumu')
    expect(detail).toHaveTextContent('En iyi hamle: e4')
    expect(evalBar).toHaveTextContent('+0.2')
    expect(screen.getByRole('button', { name: 'İlk' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Önceki' })).toBeDisabled()
    const ply0Marker = container.querySelector('#analysis-board-board > svg marker')
    expect(ply0Marker).not.toBeNull()
    expect(ply0Marker?.getAttribute('id')).toContain('e2-e4')
    expect(
      container.querySelector('#analysis-board-board > svg path'),
    ).toHaveAttribute('stroke', '#5c9a42')

    // Click annotated move button for g4 (ply 3: Büyük hata) -> mover's bestMove d2->d4 green arrow + blunder square tint
    await user.click(screen.getByRole('button', { name: /g4/ }))
    expect(detail).toHaveTextContent('2. g4')
    expect(detail).toHaveTextContent('Büyük hata')
    expect(detail).toHaveTextContent('Daha iyisi: d4')
    expect(evalBar).toHaveTextContent('-M1')
    const ply3Marker = container.querySelector('#analysis-board-board > svg marker')
    expect(ply3Marker).not.toBeNull()
    expect(ply3Marker?.getAttribute('id')).toContain('d2-d4')
    expect(
      container.querySelector('#analysis-board-board > svg path'),
    ).toHaveAttribute('stroke', '#5c9a42')

    // Highlighted lastMove on g2 and g4 squares with blunder tone tint
    const g2Inner = container.querySelector<HTMLElement>(
      '[data-square="g2"]',
    )?.lastElementChild as HTMLElement
    const g4Inner = container.querySelector<HTMLElement>(
      '[data-square="g4"]',
    )?.lastElementChild as HTMLElement
    expect(g2Inner.style.background).toContain('rgba(224, 90, 79, 0.55)')
    expect(g4Inner.style.background).toContain('rgba(224, 90, 79, 0.55)')

    // Import drawer auto-closes when a game is active; open via 'Oyun yükle' to test ArrowLeft ignore on focused textarea
    expect(
      screen.queryByRole('textbox', { name: 'PGN metni' }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Oyun yükle' }))
    const textarea = screen.getByRole('textbox', { name: 'PGN metni' })
    textarea.focus()
    fireEvent.keyDown(textarea, { key: 'ArrowLeft' })
    expect(detail).toHaveTextContent('2. g4')

    // ArrowRight on window steps to ply 4 (2... Qh4#, En iyi, checkmate 0-1, mover's bestMove d8->h4 green arrow, green best tint)
    textarea.blur()
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(detail).toHaveTextContent('2... Qh4#')
    expect(detail).toHaveTextContent('En iyi')
    expect(detail).toHaveTextContent('En iyi hamle: Qh4#')
    expect(detail).not.toHaveTextContent('Daha iyisi:')
    expect(evalBar).toHaveTextContent('0-1')
    expect(
      container.querySelector('#analysis-board-board > svg marker')?.getAttribute('id'),
    ).toContain('d8-h4')
    const d8Inner = container.querySelector<HTMLElement>(
      '[data-square="d8"]',
    )?.lastElementChild as HTMLElement
    const h4Inner = container.querySelector<HTMLElement>(
      '[data-square="h4"]',
    )?.lastElementChild as HTMLElement
    expect(d8Inner.style.background).toContain('rgba(92, 154, 66, 0.45)')
    expect(h4Inner.style.background).toContain('rgba(92, 154, 66, 0.45)')
    expect(screen.getByRole('button', { name: 'Sonraki' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Son' })).toBeDisabled()

    // Önceki steps back to ply 3 (2. g4)
    await user.click(screen.getByRole('button', { name: 'Önceki' }))
    expect(detail).toHaveTextContent('2. g4')
    expect(
      container.querySelector('#analysis-board-board > svg marker')?.getAttribute('id'),
    ).toContain('d2-d4')
  })

  it('switching analyzed game cancels previous run', async () => {
    const fake = createQueuedEvalEngine()
    const { container, rerender } = render(
      <SettingsProvider>
        <AnalysisPage
          game={{ id: 1, sans: ['e4', 'e5'], orientation: 'white' }}
          engine={fake.engine}
        />
      </SettingsProvider>,
    )

    expect(
      screen.getByText('Analiz ediliyor… (0 / 2)'),
    ).toBeInTheDocument()
    expect(fake.evaluate).toHaveBeenCalledTimes(1)

    // Switch to a second game with incremented id and black orientation while first is pending
    rerender(
      <SettingsProvider>
        <AnalysisPage
          game={{ id: 2, sans: ['d4', 'd5'], orientation: 'black' }}
          engine={fake.engine}
        />
      </SettingsProvider>,
    )

    expect(fake.cancel).toHaveBeenCalledTimes(1)
    expect(
      container.querySelector('[data-square]'),
    ).toHaveAttribute('data-square', 'h1')

    // Resolve evaluations for game 2: startFen, fenAfterD4, fenAfterD5
    for (let i = 0; i < 3; i += 1) {
      await act(async () => {
        fake.lastCall().resolve({
          score: { type: 'cp', value: 10 },
          bestMove: { from: 'd2', to: 'd4' },
        })
      })
    }

    const detail = await screen.findByTestId('analysis-detail')
    expect(detail).toHaveTextContent('1. d4')
    expect(
      screen.queryByRole('button', { name: /^e4\b/ }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /d5/ })).toBeInTheDocument()
  })

  it('shows Turkish error alert with Tekrar dene when engine fails and succeeds on retry', async () => {
    const user = userEvent.setup()
    const fake = createQueuedEvalEngine()
    renderAnalysisPage({
      game: { id: 1, sans: ['e4'] },
      engine: fake.engine,
    })

    await act(async () => {
      fake.lastCall().resolve(null)
    })

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Analiz tamamlanamadı.')
    await user.click(within(alert).getByRole('button', { name: 'Tekrar dene' }))

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(
      screen.getByText('Analiz ediliyor… (0 / 1)'),
    ).toBeInTheDocument()

    // Resolve startFen and fenAfterE4
    for (let i = 0; i < 2; i += 1) {
      await act(async () => {
        fake.lastCall().resolve({
          score: { type: 'cp', value: 25 },
          bestMove: { from: 'e2', to: 'e4' },
        })
      })
    }

    expect(await screen.findByTestId('analysis-detail')).toHaveTextContent(
      '1. e4',
    )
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

    const view = render(
      <StrictMode>
        <SettingsProvider>
          <AnalysisPage game={{ id: 1, sans: ['e4'] }} />
        </SettingsProvider>
      </StrictMode>,
    )

    const activeWorker =
      MockBrowserWorker.instances[MockBrowserWorker.instances.length - 1]
    expect(activeWorker).toBeDefined()
    expect(activeWorker.terminated).toBe(false)
    expect(activeWorker.sent).toContain('uci')

    // Emit uciok + startFen evaluation, then fenAfterE4 evaluation
    await act(async () => {
      activeWorker.emit(
        'uciok\ninfo depth 10 score cp 20\nbestmove e2e4',
      )
    })
    await act(async () => {
      activeWorker.emit('info depth 10 score cp -20\nbestmove e7e5')
    })

    expect(await screen.findByTestId('analysis-detail')).toHaveTextContent(
      '1. e4',
    )

    view.unmount()
    expect(activeWorker.terminated).toBe(true)
  })

  it('gates ArrowLeft and ArrowRight keyboard navigation on isActive', async () => {
    const evals = createFoolsMateEvaluations()
    const fake = createMapEngine(evals)
    const { rerender } = render(
      <SettingsProvider>
        <AnalysisPage
          game={{
            id: 1,
            sans: ['f3', 'e5', 'g4', 'Qh4#'],
            orientation: 'white',
          }}
          engine={fake.engine}
          isActive={false}
        />
      </SettingsProvider>,
    )

    await screen.findByRole('table', { name: 'Hamle özeti' })
    const detail = screen.getByTestId('analysis-detail')
    expect(detail).toHaveTextContent('1. f3')

    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(detail).toHaveTextContent('1. f3')

    rerender(
      <SettingsProvider>
        <AnalysisPage
          game={{
            id: 1,
            sans: ['f3', 'e5', 'g4', 'Qh4#'],
            orientation: 'white',
          }}
          engine={fake.engine}
          isActive={true}
        />
      </SettingsProvider>,
    )

    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(detail).toHaveTextContent('1... e5')
  })

  it('shows mover bestMove arrow on fenAfter, tints move squares, and toggles fenBefore view via Hamle öncesini göster', async () => {
    const user = userEvent.setup()
    const chess = new Chess()
    const startFen = chess.fen()
    chess.move('e3')
    const fenAfterE3 = chess.fen()
    chess.move('e5')
    const fenAfterE5 = chess.fen()

    const evals = new Map<string, PositionEvaluation>([
      [
        startFen,
        {
          score: { type: 'cp', value: 40 },
          bestMove: { from: 'e2', to: 'e4' },
        },
      ],
      [
        fenAfterE3,
        {
          score: { type: 'cp', value: -60 },
          bestMove: { from: 'e7', to: 'e5' },
        },
      ],
      [
        fenAfterE5,
        {
          score: { type: 'cp', value: -60 },
          bestMove: { from: 'd2', to: 'd4' },
        },
      ],
    ])

    const fake = createMapEngine(evals)
    const { container } = renderAnalysisPage({
      game: { id: 1, sans: ['e3', 'e5'], orientation: 'white' },
      engine: fake.engine,
    })

    await screen.findByRole('table', { name: 'Hamle özeti' })
    const evalBar = screen.getByRole('region', { name: 'Değerlendirme çubuğu' })
    const detail = screen.getByTestId('analysis-detail')

    // Ply 1 (1. e3): fenAfter shows mover's bestMove (e2->e4) green arrow and tinted move squares
    expect(detail).toHaveTextContent('1. e3')
    expect(detail).toHaveTextContent('Daha iyisi: e4')
    expect(evalBar).toHaveTextContent('-0.6')
    const fenAfterMarker = container.querySelector('#analysis-board-board > svg marker')
    expect(fenAfterMarker).not.toBeNull()
    expect(fenAfterMarker?.getAttribute('id')).toContain('e2-e4')
    expect(
      container.querySelector('#analysis-board-board > svg path'),
    ).toHaveAttribute('stroke', '#5c9a42')
    const e2InnerAfter = container.querySelector<HTMLElement>(
      '[data-square="e2"]',
    )?.lastElementChild as HTMLElement
    const e3InnerAfter = container.querySelector<HTMLElement>(
      '[data-square="e3"]',
    )?.lastElementChild as HTMLElement
    expect(e2InnerAfter.style.background).toContain('rgba(196, 154, 58, 0.48)')
    expect(e3InnerAfter.style.background).toContain('rgba(196, 154, 58, 0.48)')
    expect(screen.getByTestId('square-badge')).toHaveAttribute('data-square', 'e3')
    await waitFor(() => {
      expect(container.querySelector('[data-square="e2"] svg')).toBeNull()
      expect(container.querySelector('[data-square="e3"] svg')).not.toBeNull()
    })

    const toggleBtn = screen.getByRole('button', {
      name: 'Hamle öncesini göster',
    })
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false')

    // Toggle on -> fenBefore with e2 pawn, no lastMove, no squareBadge, scoreBefore, and e2->e4 green arrow
    await user.click(toggleBtn)
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'true')
    expect(evalBar).toHaveTextContent('+0.4')
    const fenBeforeMarker = container.querySelector('#analysis-board-board > svg marker')
    expect(fenBeforeMarker).not.toBeNull()
    expect(fenBeforeMarker?.getAttribute('id')).toContain('e2-e4')
    expect(
      container.querySelector('#analysis-board-board > svg path'),
    ).toHaveAttribute('stroke', '#5c9a42')
    expect(screen.queryByTestId('square-badge')).toBeNull()
    await waitFor(() => {
      expect(container.querySelector('[data-square="e2"] svg')).not.toBeNull()
      expect(container.querySelector('[data-square="e3"] svg')).toBeNull()
    })
    const e2InnerBefore = container.querySelector<HTMLElement>(
      '[data-square="e2"]',
    )?.lastElementChild as HTMLElement
    const e3InnerBefore = container.querySelector<HTMLElement>(
      '[data-square="e3"]',
    )?.lastElementChild as HTMLElement
    expect(e2InnerBefore.style.background).toBe('')
    expect(e3InnerBefore.style.background).toBe('')

    // Stepping to another move resets showBefore back to false
    await user.click(screen.getByRole('button', { name: 'Sonraki' }))
    expect(detail).toHaveTextContent('1... e5')
    await user.click(screen.getByRole('button', { name: 'Önceki' }))
    expect(detail).toHaveTextContent('1. e3')
    expect(
      screen.getByRole('button', { name: 'Hamle öncesini göster' }),
    ).toHaveAttribute('aria-pressed', 'false')
    expect(evalBar).toHaveTextContent('-0.6')
    expect(
      container.querySelector('#analysis-board-board > svg marker')?.getAttribute('id'),
    ).toContain('e2-e4')
  })

  it('shows on-board square badge for analyzed plies, hides it on ply 0 and when viewing fenBefore', async () => {
    const user = userEvent.setup()
    const evals = createFoolsMateEvaluations()
    const fake = createMapEngine(evals)
    renderAnalysisPage({
      game: { id: 1, sans: ['f3', 'e5', 'g4', 'Qh4#'], orientation: 'white' },
      engine: fake.engine,
    })

    await screen.findByRole('table', { name: 'Hamle özeti' })

    // Navigate to ply 0 -> no square badge
    await user.click(screen.getByRole('button', { name: 'İlk' }))
    expect(screen.queryByTestId('square-badge')).toBeNull()

    // Select ply 3 (2. g4: Büyük hata) -> ?? badge on g4, symbol also in detail and move list
    const g4Btn = screen.getByRole('button', { name: /g4/ })
    expect(g4Btn).toHaveTextContent('??')
    await user.click(g4Btn)

    const detail = screen.getByTestId('analysis-detail')
    expect(detail).toHaveTextContent('??')
    expect(detail).toHaveTextContent('Büyük hata')

    const g4Badge = screen.getByTestId('square-badge')
    expect(g4Badge).toHaveAttribute('data-square', 'g4')
    expect(g4Badge).toHaveAttribute('aria-label', 'Büyük hata')
    expect(g4Badge).toHaveTextContent('??')

    // Toggle "Hamle öncesini göster" ON -> hides square badge
    const toggleBtn = screen.getByRole('button', {
      name: 'Hamle öncesini göster',
    })
    await user.click(toggleBtn)
    expect(screen.queryByTestId('square-badge')).toBeNull()

    // Toggle back OFF -> reappears on g4
    await user.click(toggleBtn)
    expect(screen.getByTestId('square-badge')).toHaveAttribute(
      'data-square',
      'g4',
    )
    expect(screen.getByTestId('square-badge')).toHaveTextContent('??')

    // Step to ply 4 (2... Qh4#: En iyi) -> !! badge on h4
    await user.click(screen.getByRole('button', { name: 'Sonraki' }))
    const h4Badge = screen.getByTestId('square-badge')
    expect(h4Badge).toHaveAttribute('data-square', 'h4')
    expect(h4Badge).toHaveAttribute('aria-label', 'En iyi')
    expect(h4Badge).toHaveTextContent('!!')
  })

  it('fetches Chess.com games by username and analyzes clicked game in player orientation', async () => {
    const user = userEvent.setup()
    const evals = createFoolsMateEvaluations()
    const fake = createMapEngine(evals)

    let resolveFetch: ((games: ChessComGame[]) => void) | null = null
    const fetchChessCom = vi.fn(
      () =>
        new Promise<ChessComGame[]>((resolve) => {
          resolveFetch = resolve
        }),
    )

    const { container } = renderAnalysisPage({
      engine: fake.engine,
      fetchChessCom,
    })

    const usernameInput = screen.getByRole('textbox', {
      name: 'Chess.com kullanıcı adı',
    })
    const submitBtn = screen.getByRole('button', { name: 'Oyunları getir' })

    await user.type(usernameInput, 'hikaru')
    await user.click(submitBtn)

    expect(fetchChessCom).toHaveBeenCalledWith('hikaru')
    expect(screen.getByText('Oyunlar getiriliyor…')).toBeInTheDocument()
    expect(submitBtn).toBeDisabled()

    await act(async () => {
      resolveFetch?.([
        {
          id: 'game-1',
          url: 'https://www.chess.com/game/live/1',
          pgn: '1. f3 e5 2. g4 Qh4#',
          endTime: 1700000000,
          timeClass: 'blitz',
          white: { username: 'Opponent1', rating: 2700, result: 'checkmated' },
          black: { username: 'hikaru', rating: 2850, result: 'win' },
          playerColor: 'b',
          opponent: 'magnuscarlsen',
          opponentRating: 2850,
          outcome: 'win',
        },
        {
          id: 'game-2',
          url: 'https://www.chess.com/game/daily/2',
          pgn: '1. e4 e5',
          endTime: 1699999000,
          timeClass: 'daily',
          white: { username: 'hikaru', rating: 2800, result: 'agreed' },
          black: { username: 'anon', rating: 0, result: 'agreed' },
          playerColor: 'w',
          opponent: 'anon',
          opponentRating: 0,
          outcome: 'draw',
        },
      ])
    })

    expect(submitBtn).not.toBeDisabled()
    expect(screen.queryByText('Oyunlar getiriliyor…')).not.toBeInTheDocument()

    const list = screen.getByRole('list', { name: 'Chess.com oyunları' })
    const gameButtons = within(list).getAllByRole('button')
    expect(gameButtons).toHaveLength(2)

    expect(gameButtons[0]).toHaveTextContent('magnuscarlsen (2850)')
    expect(gameButtons[0]).toHaveTextContent('Kazandın')
    expect(gameButtons[0]).toHaveTextContent('Siyah')
    expect(gameButtons[0]).toHaveTextContent('Blitz')

    expect(gameButtons[1]).toHaveTextContent('anon')
    expect(gameButtons[1]).not.toHaveTextContent('(0)')
    expect(gameButtons[1]).toHaveTextContent('Berabere')
    expect(gameButtons[1]).toHaveTextContent('Beyaz')
    expect(gameButtons[1]).toHaveTextContent('Günlük')

    // Trigger invalid PGN error first to verify clicking a Chess.com game clears it
    await user.click(screen.getByRole('button', { name: 'PGN analiz et' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Geçersiz PGN.')

    // Click Black game -> switches orientation to black, clears PGN error, runs analysis
    await user.click(gameButtons[0])

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(container.querySelector('[data-square]')).toHaveAttribute(
      'data-square',
      'h1',
    )
    expect(
      await screen.findByRole('table', { name: 'Hamle özeti' }),
    ).toBeInTheDocument()
    const summaryTable = screen.getByRole('table', { name: 'Hamle özeti' })
    expect(within(summaryTable).getByText(/\(Opponent1\)/)).toBeInTheDocument()
    expect(within(summaryTable).getByText(/\(hikaru\)/)).toBeInTheDocument()

    const detail = screen.getByTestId('analysis-detail')
    expect(detail).toHaveTextContent('1. f3')
    expect(screen.getByRole('button', { name: /Qh4#/ })).toBeInTheDocument()

    // Import drawer automatically closed when match opened; reopen via 'Oyun yükle'
    expect(
      screen.queryByRole('textbox', { name: 'Chess.com kullanıcı adı' }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Oyun yükle' }))

    // ArrowRight/ArrowLeft while focused in Chess.com input does NOT step the board
    usernameInput.focus()
    fireEvent.keyDown(usernameInput, { key: 'ArrowRight' })
    expect(detail).toHaveTextContent('1. f3')
  })

  it('shows Turkish errors and empty state for Chess.com lookup', async () => {
    const user = userEvent.setup()
    const fake = createQueuedEvalEngine()
    const fetchChessCom = vi
      .fn<(username: string) => Promise<ChessComGame[]>>()
      .mockRejectedValueOnce(new Error('Kullanıcı bulunamadı.'))
      .mockRejectedValueOnce('network failure')
      .mockResolvedValueOnce([])

    renderAnalysisPage({ engine: fake.engine, fetchChessCom })

    const usernameInput = screen.getByRole('textbox', {
      name: 'Chess.com kullanıcı adı',
    })
    const submitBtn = screen.getByRole('button', { name: 'Oyunları getir' })

    await user.type(usernameInput, 'nonexistentuser')
    await user.click(submitBtn)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Kullanıcı bulunamadı.',
    )

    await user.click(submitBtn)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chess.com oyunları alınamadı.',
    )

    await user.click(submitBtn)
    expect(
      await screen.findByText('Analiz edilebilir oyun bulunamadı.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('list', { name: 'Chess.com oyunları' }),
    ).not.toBeInTheDocument()
  })

  it('ignores stale Chess.com fetch responses when a newer search is submitted', async () => {
    const user = userEvent.setup()
    const fake = createQueuedEvalEngine()

    let resolveFirst: ((games: ChessComGame[]) => void) | null = null
    let resolveSecond: ((games: ChessComGame[]) => void) | null = null
    const fetchChessCom = vi
      .fn<(username: string) => Promise<ChessComGame[]>>()
      .mockImplementationOnce(
        () =>
          new Promise<ChessComGame[]>((resolve) => {
            resolveFirst = resolve
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise<ChessComGame[]>((resolve) => {
            resolveSecond = resolve
          }),
      )

    renderAnalysisPage({ engine: fake.engine, fetchChessCom })

    const usernameInput = screen.getByRole('textbox', {
      name: 'Chess.com kullanıcı adı',
    })
    const submitBtn = screen.getByRole('button', { name: 'Oyunları getir' })

    await user.type(usernameInput, 'first')
    fireEvent.submit(submitBtn.closest('form')!)

    await user.clear(usernameInput)
    await user.type(usernameInput, 'second')
    fireEvent.submit(submitBtn.closest('form')!)

    await act(async () => {
      resolveSecond?.([
        {
          id: 'second-game',
          url: '',
          pgn: '1. e4 e5',
          endTime: 1700000000,
          timeClass: 'rapid',
          white: { username: 'second', rating: 1500, result: 'loss' },
          black: { username: 'NewOpponent', rating: 1600, result: 'win' },
          playerColor: 'w',
          opponent: 'NewOpponent',
          opponentRating: 1600,
          outcome: 'loss',
        },
      ])
    })

    const list = await screen.findByRole('list', {
      name: 'Chess.com oyunları',
    })
    expect(within(list).getByText(/NewOpponent \(1600\)/)).toBeInTheDocument()
    expect(within(list).getByText(/Kaybettin/)).toBeInTheDocument()
    expect(within(list).getByText(/Rapid/)).toBeInTheDocument()

    await act(async () => {
      resolveFirst?.([
        {
          id: 'stale-game',
          url: '',
          pgn: '1. d4 d5',
          endTime: 1690000000,
          timeClass: 'bullet',
          white: { username: 'first', rating: 1200, result: 'win' },
          black: { username: 'StaleOpponent', rating: 1200, result: 'loss' },
          playerColor: 'w',
          opponent: 'StaleOpponent',
          opponentRating: 1200,
          outcome: 'win',
        },
      ])
    })

    expect(
      within(list).queryByText(/StaleOpponent/),
    ).not.toBeInTheDocument()
    expect(within(list).getByText(/NewOpponent \(1600\)/)).toBeInTheDocument()
  })

  it('plays classified sound when stepping to plies >= 1 and stays silent on mount and ply 0', async () => {
    const user = userEvent.setup()
    const playSpy = vi.spyOn(sound, 'playSound')
    const evals = createFoolsMateEvaluations()
    const fake = createMapEngine(evals)
    renderAnalysisPage({
      game: { id: 1, sans: ['f3', 'e5', 'g4', 'Qh4#'], orientation: 'white' },
      engine: fake.engine,
    })

    await screen.findByRole('table', { name: 'Hamle özeti' })
    expect(playSpy).not.toHaveBeenCalled()

    // Stepping to ply 0 (İlk) stays silent
    await user.click(screen.getByRole('button', { name: 'İlk' }))
    expect(playSpy).not.toHaveBeenCalled()

    // Stepping to ply 1 (1. f3) plays 'move'
    await user.click(screen.getByRole('button', { name: 'Sonraki' }))
    expect(playSpy).toHaveBeenLastCalledWith('move', true)

    // Stepping to ply 4 (2... Qh4#) plays 'gameEnd'
    await user.click(screen.getByRole('button', { name: 'Son' }))
    expect(playSpy).toHaveBeenLastCalledWith('gameEnd', true)
  })

  it('lets the user make interactive variation moves during analysis, evaluates live, and returns to main line', async () => {
    const user = userEvent.setup()
    const evals = createFoolsMateEvaluations()
    // Add live evaluation for variation 1. f3 d5 (from ply 1 fenAfter)
    const afterF3 = new Chess()
    afterF3.move('f3')
    afterF3.move('d5')
    evals.set(afterF3.fen(), {
      score: { type: 'cp', value: -120 },
      bestMove: { from: 'd2', to: 'd4' },
    })

    const fake = createMapEngine(evals)
    const { container } = renderAnalysisPage({
      game: { id: 1, sans: ['f3', 'e5', 'g4', 'Qh4#'], orientation: 'white' },
      engine: fake.engine,
    })

    await screen.findByRole('table', { name: 'Hamle özeti' })

    // Currently at ply 1 (after 1. f3, Black to move). Play alternative 1... d5 on the board!
    const d7 = container.querySelector<HTMLElement>('[data-square="d7"]')!
    const d5 = container.querySelector<HTMLElement>('[data-square="d5"]')!
    await user.click(d7)
    await user.click(d5)

    // Variation banner appears with SAN 'd5', live EvalBar updates to -1.2 (-120cp), and green bestMove arrow d2->d4 appears
    const varBanner = screen.getByRole('region', { name: 'Deneme varyantı' })
    expect(within(varBanner).getByText('d5')).toBeInTheDocument()
    expect(screen.queryByTestId('square-badge')).toBeNull()

    const evalBar = screen.getByRole('region', { name: 'Değerlendirme çubuğu' })
    await waitFor(() => {
      expect(evalBar).toHaveTextContent('-1.2')
    })
    expect(varBanner).toHaveTextContent('En iyi hamle: d4')
    expect(
      container
        .querySelector('#analysis-board-board > svg marker')
        ?.getAttribute('id'),
    ).toContain('d2-d4')

    // Click 'Ana oyuna dön' to return to ply 1 (1. f3)
    await user.click(
      within(varBanner).getByRole('button', { name: 'Ana oyuna dön' }),
    )
    expect(
      screen.queryByRole('region', { name: 'Deneme varyantı' }),
    ).not.toBeInTheDocument()
    expect(evalBar).toHaveTextContent('-0.6')
    expect(screen.getByTestId('square-badge')).toBeInTheDocument()
  })
})
