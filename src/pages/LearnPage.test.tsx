import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { badgeToneSquareTint } from '../analysis/classify'
import * as sound from '../game/sound'
import { LESSON_CHAPTERS, LESSONS } from '../learn/lessons'
import { LEARN_STORAGE_KEY } from '../learn/progress'
import { SettingsProvider } from '../settings/SettingsContext'
import { LearnPage, type LearnPageProps } from './LearnPage'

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

function renderLearnPage(props: LearnPageProps = {}) {
  const storage = props.storage ?? createMemoryStorage()
  const result = render(
    <SettingsProvider>
      <LearnPage replyDelayMs={0} storage={storage} {...props} />
    </SettingsProvider>,
  )
  return { ...result, storage }
}

describe('LearnPage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders 7 chapter headings, initial progress 0 / 25, first lesson of each chapter unlocked, and a read-only preview board', async () => {
    const user = userEvent.setup()
    const { container } = renderLearnPage()

    expect(screen.getByRole('heading', { name: 'Öğren' })).toBeInTheDocument()
    expect(screen.getByText('Tamamlanan: 0 / 25')).toBeInTheDocument()

    for (const chapter of LESSON_CHAPTERS) {
      expect(
        screen.getByRole('heading', { name: chapter.title }),
      ).toBeInTheDocument()
    }

    const lesson1Btn = screen.getByRole('button', {
      name: /Rok \(Şahı güvene al\)/,
    })
    const lesson2Btn = screen.getByRole('button', {
      name: /Geçerken alma \(En passant\)/,
    })
    const italianBtn = screen.getByRole('button', {
      name: /İtalyan Açılışı/,
    })
    const sicilianBtn = screen.getByRole('button', {
      name: /Sicilya Savunması/,
    })
    expect(lesson1Btn).toBeEnabled()
    expect(lesson2Btn).toBeDisabled()
    expect(lesson2Btn).toHaveTextContent('Kilitli')
    expect(italianBtn).toBeEnabled()
    expect(sicilianBtn).toBeEnabled()

    // Center board shows Lesson 1's introFen as a read-only preview (e1 king present, clicking e1 -> g1 does not move)
    expect(
      getSquare(container, 'e1').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).not.toBeNull()
    await user.click(getSquare(container, 'e1'))
    await user.click(getSquare(container, 'g1'))
    expect(
      getSquare(container, 'e1').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).not.toBeNull()
  })

  it('walks through intro, wrong move feedback, 2-stage hint, completion, persistence, and unlocks Lesson 2', async () => {
    const user = userEvent.setup()
    const { container, storage } = renderLearnPage()
    const lesson1 = LESSONS[0]
    const lesson2 = LESSONS[1]

    // Open Lesson 1 -> intro phase
    await user.click(
      screen.getByRole('button', { name: /Rok \(Şahı güvene al\)/ }),
    )
    for (const paragraph of lesson1.explanation) {
      expect(screen.getByText(paragraph)).toBeInTheDocument()
    }
    expect(container.querySelector('svg marker')).not.toBeNull()

    // Start interactive practice
    await user.click(screen.getByRole('button', { name: 'Alıştırmaya geç' }))
    expect(screen.getByText(lesson1.prompt)).toBeInTheDocument()

    // Wrong legal move: Nf3 -> g5
    await user.click(getSquare(container, 'f3'))
    await user.click(getSquare(container, 'g5'))

    expect(screen.getByText(lesson1.steps[0].wrongHint)).toBeInTheDocument()
    const wrongBadge = screen.getByTestId('square-badge')
    expect(wrongBadge).toHaveAttribute('data-square', 'g5')
    expect(wrongBadge).toHaveAttribute('aria-label', 'Yanlış hamle')
    expect(wrongBadge).toHaveTextContent('✕')
    expect(
      getSquare(container, 'g5').querySelector<HTMLElement>(':scope > div')
        ?.style.background,
    ).toBe(badgeToneSquareTint('blunder'))
    // Piece stays on f3
    expect(
      getSquare(container, 'f3').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).not.toBeNull()

    // 1st hint press: clears wrong badge and highlights e1 without arrow
    const hintBtn = screen.getByRole('button', { name: 'İpucu' })
    await user.click(hintBtn)
    expect(screen.queryByTestId('square-badge')).toBeNull()
    expect(
      getSquare(container, 'e1').querySelector<HTMLElement>(':scope > div')
        ?.style.background,
    ).toBeTruthy()
    expect(container.querySelector('svg marker')).toBeNull()

    // 2nd hint press: draws expected move arrow e1 -> g1
    await user.click(hintBtn)
    expect(container.querySelector('svg marker')).not.toBeNull()

    // Play correct move: e1 -> g1 (short castle)
    await user.click(getSquare(container, 'e1'))
    await user.click(getSquare(container, 'g1'))

    expect(container.querySelector('svg marker')).toBeNull()
    const okBadge = screen.getByTestId('square-badge')
    expect(okBadge).toHaveAttribute('data-square', 'g1')
    expect(okBadge).toHaveAttribute('aria-label', 'Doğru hamle')
    expect(okBadge).toHaveTextContent('✓')
    expect(
      getSquare(container, 'g1').querySelector<HTMLElement>(':scope > div')
        ?.style.background,
    ).toBe(badgeToneSquareTint('best'))

    expect(screen.getByText('Ders tamamlandı!')).toBeInTheDocument()
    expect(screen.getByText(lesson1.takeaway)).toBeInTheDocument()
    expect(screen.getByText('Tamamlanan: 1 / 25')).toBeInTheDocument()

    // Persisted to storage
    const saved = JSON.parse(storage.getItem(LEARN_STORAGE_KEY)!)
    expect(saved).toEqual({ completedIds: [lesson1.id] })

    // 'Sonraki ders' opens Lesson 2 in intro phase
    await user.click(screen.getByRole('button', { name: 'Sonraki ders' }))
    expect(
      screen.getByRole('heading', { name: lesson2.title }),
    ).toBeInTheDocument()
    expect(screen.getByText(lesson2.explanation[0])).toBeInTheDocument()

    // Back to list shows Lesson 1 completed and Lesson 2 unlocked
    await user.click(screen.getByRole('button', { name: '← Ders listesi' }))
    expect(
      screen.getByRole('button', { name: /Rok \(Şahı güvene al\)/ }),
    ).toHaveTextContent('Tamamlandı')
    expect(
      screen.getByRole('button', { name: /Geçerken alma \(En passant\)/ }),
    ).toBeEnabled()
  })

  it('supports promotion picker in promotion lesson and accepts winning promotion', async () => {
    const user = userEvent.setup()
    const storage = createMemoryStorage()
    storage.setItem(
      LEARN_STORAGE_KEY,
      JSON.stringify({ completedIds: ['ozel-rok', 'ozel-gecerken-alma'] }),
    )
    const { container } = renderLearnPage({ storage })
    const promoLesson = LESSONS[2]

    await user.click(
      screen.getByRole('button', { name: /Terfi ve şah-mat-pat farkı/ }),
    )
    await user.click(screen.getByRole('button', { name: 'Alıştırmaya geç' }))

    // Promote to Knight (wrong move)
    await user.click(getSquare(container, 'a7'))
    await user.click(getSquare(container, 'a8'))
    expect(
      screen.getByRole('dialog', { name: 'Terfi taşı seçin' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'At' }))
    expect(screen.getByText(promoLesson.steps[0].wrongHint)).toBeInTheDocument()
    expect(screen.getByTestId('square-badge')).toHaveTextContent('✕')

    // Promote to Queen (accepted winning promotion)
    await user.click(getSquare(container, 'a7'))
    await user.click(getSquare(container, 'a8'))
    await user.click(screen.getByRole('button', { name: 'Vezir' }))

    expect(screen.getByText('Ders tamamlandı!')).toBeInTheDocument()
    expect(screen.getByText('Tamamlanan: 3 / 25')).toBeInTheDocument()
    const saved = JSON.parse(storage.getItem(LEARN_STORAGE_KEY)!)
    expect(saved.completedIds).toContain('ozel-terfi-pat')
  })

  it('blocks input during 400ms opponent reply on multi-step lesson and cleans up timers on reset, back to intro, and unmount', () => {
    vi.useFakeTimers()
    const storage = createMemoryStorage()
    storage.setItem(
      LEARN_STORAGE_KEY,
      JSON.stringify({
        completedIds: LESSONS.slice(0, 6).map((l) => l.id),
      }),
    )

    const { container, unmount } = renderLearnPage({
      storage,
      replyDelayMs: 400,
    })

    // Open Lesson 7: Çatal (At çatalı) — 2 steps: d5c7 (reply e8d7), c7a6
    fireEvent.click(
      screen.getByRole('button', { name: /Çatal \(At çatalı\)/ }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Alıştırmaya geç' }))

    // Play step 1: d5 -> c7
    fireEvent.click(getSquare(container, 'd5'))
    fireEvent.click(getSquare(container, 'c7'))

    expect(screen.getByText('Doğru! Devam et.')).toBeInTheDocument()
    expect(screen.getByTestId('square-badge')).toHaveTextContent('✓')
    expect(screen.getByTestId('square-badge')).toHaveAttribute(
      'data-square',
      'c7',
    )
    expect(screen.getByRole('button', { name: 'İpucu' })).toBeDisabled()

    // Board input blocked while reply is pending
    fireEvent.click(getSquare(container, 'c7'))
    fireEvent.click(getSquare(container, 'a6'))
    expect(screen.queryByText('Ders tamamlandı!')).toBeNull()

    // Advance 399ms -> reply e8d7 has not landed yet
    act(() => {
      vi.advanceTimersByTime(399)
    })
    expect(
      getSquare(container, 'd7').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).toBeNull()

    // Advance 1ms (400ms total) -> reply lands, badge clears, İpucu enabled
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(
      getSquare(container, 'd7').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).not.toBeNull()
    expect(screen.queryByTestId('square-badge')).toBeNull()
    expect(screen.getByRole('button', { name: 'İpucu' })).toBeEnabled()

    // Complete step 2: c7 -> a6
    fireEvent.click(getSquare(container, 'c7'))
    fireEvent.click(getSquare(container, 'a6'))
    expect(screen.getByText('Ders tamamlandı!')).toBeInTheDocument()
    expect(screen.getByTestId('square-badge')).toHaveTextContent('✓')
    expect(screen.getByTestId('square-badge')).toHaveAttribute(
      'data-square',
      'a6',
    )

    // Test timer cancellation on 'Tekrar başlat'
    fireEvent.click(screen.getByRole('button', { name: 'Tekrar başlat' }))
    fireEvent.click(getSquare(container, 'd5'))
    fireEvent.click(getSquare(container, 'c7'))
    fireEvent.click(screen.getByRole('button', { name: 'Tekrar başlat' }))

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(
      getSquare(container, 'd5').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).not.toBeNull()
    expect(
      getSquare(container, 'd7').querySelector(
        '[aria-roledescription="draggable"]',
      ),
    ).toBeNull()

    // Test timer cancellation on 'Anlatıma dön'
    fireEvent.click(getSquare(container, 'd5'))
    fireEvent.click(getSquare(container, 'c7'))
    fireEvent.click(screen.getByRole('button', { name: 'Anlatıma dön' }))
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(
      screen.getByRole('button', { name: 'Alıştırmaya geç' }),
    ).toBeInTheDocument()

    // Test timer cancellation on unmount without warnings/errors
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      fireEvent.click(screen.getByRole('button', { name: 'Alıştırmaya geç' }))
      fireEvent.click(getSquare(container, 'd5'))
      fireEvent.click(getSquare(container, 'c7'))
      unmount()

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

  it('handles black-oriented lesson and omits Sonraki ders on final lesson completion', async () => {
    const user = userEvent.setup()
    const storage = createMemoryStorage()
    storage.setItem(
      LEARN_STORAGE_KEY,
      JSON.stringify({
        completedIds: LESSONS.slice(0, LESSONS.length - 1).map((l) => l.id),
      }),
    )
    const { container } = renderLearnPage({ storage })

    // Open black-oriented lesson (acilis-tuzaklar)
    await user.click(
      screen.getByRole('button', {
        name: /Yaygın açılış tuzakları \(Çoban matı\)/,
      }),
    )
    expect(container.querySelector('[data-square]')).toHaveAttribute(
      'data-square',
      'h1',
    )

    // Back to list and complete final lesson (oyunsonu-kare-kurali)
    await user.click(screen.getByRole('button', { name: '← Ders listesi' }))
    await user.click(screen.getByRole('button', { name: /Karenin kuralı/ }))
    await user.click(screen.getByRole('button', { name: 'Alıştırmaya geç' }))
    await user.click(getSquare(container, 'f6'))
    await user.click(getSquare(container, 'e5'))

    expect(screen.getByText('Ders tamamlandı!')).toBeInTheDocument()
    expect(screen.getByText('Tamamlanan: 25 / 25')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Sonraki ders' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Ders listesi' }),
    ).toBeInTheDocument()
  })

  it('plays wrong sound on incorrect lesson move and classified sound on correct move', async () => {
    const user = userEvent.setup()
    const playSpy = vi.spyOn(sound, 'playSound')
    const storage = createMemoryStorage()
    const { container } = renderLearnPage({ storage })

    await user.click(
      screen.getByRole('button', { name: /Rok \(Şahı güvene al\)/ }),
    )
    await user.click(screen.getByRole('button', { name: 'Alıştırmaya geç' }))
    expect(playSpy).not.toHaveBeenCalled()

    // Wrong move: e1 -> f1
    await user.click(getSquare(container, 'e1'))
    await user.click(getSquare(container, 'f1'))
    expect(playSpy).toHaveBeenLastCalledWith('wrong', true)

    // Correct move: e1 -> g1 (castling)
    await user.click(getSquare(container, 'e1'))
    await user.click(getSquare(container, 'g1'))
    expect(playSpy).toHaveBeenLastCalledWith('castle', true)
  })
})
