import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from './settings'
import { BOARD_THEMES, HIGHLIGHT_COLORS } from './themes'

describe('settings', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('defaults when empty', () => {
    expect(loadSettings(localStorage)).toEqual(DEFAULT_SETTINGS)
    expect(DEFAULT_SETTINGS).toEqual({
      boardTheme: 'yesil',
      highlight: 'sari',
      showMoveDots: true,
      showCoordinates: true,
    })
  })

  it('round trip', () => {
    const updated = { ...DEFAULT_SETTINGS, boardTheme: 'mavi' }
    saveSettings(localStorage, updated)
    expect(loadSettings(localStorage)).toEqual(updated)
    expect(loadSettings(localStorage).boardTheme).toBe('mavi')
  })

  it('corrupt storage falls back', () => {
    localStorage.setItem('satranc.ayarlar', '{bad')
    expect(loadSettings(localStorage)).toEqual(DEFAULT_SETTINGS)

    localStorage.setItem('satranc.ayarlar', '{"boardTheme":"yok"}')
    expect(loadSettings(localStorage)).toEqual({
      boardTheme: 'yesil',
      highlight: 'sari',
      showMoveDots: true,
      showCoordinates: true,
    })

    localStorage.setItem(
      'satranc.ayarlar',
      JSON.stringify({
        boardTheme: 'ahsap',
        highlight: 'invalid',
        showMoveDots: 'yes',
        showCoordinates: 0,
      }),
    )
    expect(loadSettings(localStorage)).toEqual({
      boardTheme: 'ahsap',
      highlight: 'sari',
      showMoveDots: true,
      showCoordinates: true,
    })
  })

  it('exactly 6 themes and 5 highlights', () => {
    expect(BOARD_THEMES).toHaveLength(6)
    expect(HIGHLIGHT_COLORS).toHaveLength(5)
    expect(BOARD_THEMES.map((t) => t.id)).toEqual([
      'yesil',
      'ahsap',
      'mavi',
      'gri',
      'mor',
      'koyu',
    ])
    expect(HIGHLIGHT_COLORS.map((h) => h.id)).toEqual([
      'sari',
      'mavi',
      'yesil',
      'kirmizi',
      'mor',
    ])
  })
})
