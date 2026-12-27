import { BOARD_THEMES, HIGHLIGHT_COLORS, type BoardTheme } from './themes'

export const SETTINGS_STORAGE_KEY = 'satranc.ayarlar'

export type Settings = {
  boardTheme: string
  highlight: string
  showMoveDots: boolean
  showCoordinates: boolean
  soundEnabled: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  boardTheme: 'yesil',
  highlight: 'sari',
  showMoveDots: true,
  showCoordinates: true,
  soundEnabled: true,
}

export function findBoardTheme(id: string): BoardTheme {
  return BOARD_THEMES.find((t) => t.id === id) ?? BOARD_THEMES[0]
}

export function findHighlightColor(id: string): string {
  return (HIGHLIGHT_COLORS.find((h) => h.id === id) ?? HIGHLIGHT_COLORS[0]).color
}

export function normalizeSettings(raw: unknown): Settings {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ...DEFAULT_SETTINGS }
  }

  const record = raw as Record<string, unknown>

  const boardTheme =
    typeof record.boardTheme === 'string' &&
    BOARD_THEMES.some((t) => t.id === record.boardTheme)
      ? record.boardTheme
      : DEFAULT_SETTINGS.boardTheme

  const highlight =
    typeof record.highlight === 'string' &&
    HIGHLIGHT_COLORS.some((h) => h.id === record.highlight)
      ? record.highlight
      : DEFAULT_SETTINGS.highlight

  const showMoveDots =
    typeof record.showMoveDots === 'boolean'
      ? record.showMoveDots
      : DEFAULT_SETTINGS.showMoveDots

  const showCoordinates =
    typeof record.showCoordinates === 'boolean'
      ? record.showCoordinates
      : DEFAULT_SETTINGS.showCoordinates

  const soundEnabled =
    typeof record.soundEnabled === 'boolean'
      ? record.soundEnabled
      : DEFAULT_SETTINGS.soundEnabled

  return { boardTheme, highlight, showMoveDots, showCoordinates, soundEnabled }
}

export function loadSettings(storage: Storage): Settings {
  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    return normalizeSettings(JSON.parse(raw))
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(storage: Storage, s: Settings): void {
  try {
    storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(s))
  } catch {
    // Ignore storage quota / access errors so UI stays responsive.
  }
}
