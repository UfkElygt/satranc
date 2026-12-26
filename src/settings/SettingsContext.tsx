import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  DEFAULT_SETTINGS,
  findBoardTheme,
  findHighlightColor,
  loadSettings,
  normalizeSettings,
  saveSettings,
  type Settings,
} from './settings'
import type { BoardTheme } from './themes'

type SettingsContextValue = {
  settings: Settings
  update: (p: Partial<Settings>) => void
  theme: BoardTheme
  highlightColor: string
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

export function SettingsProvider({
  children,
  storage = window.localStorage,
}: {
  children: ReactNode
  storage?: Storage
}) {
  const [settings, setSettings] = useState<Settings>(() => {
    try {
      return loadSettings(storage)
    } catch {
      return { ...DEFAULT_SETTINGS }
    }
  })

  const settingsRef = useRef(settings)

  const update = useCallback(
    (partial: Partial<Settings>) => {
      const next = normalizeSettings({ ...settingsRef.current, ...partial })
      settingsRef.current = next
      setSettings(next)
      saveSettings(storage, next)
    },
    [storage],
  )

  const value = useMemo<SettingsContextValue>(
    () => ({
      settings,
      update,
      theme: findBoardTheme(settings.boardTheme),
      highlightColor: findHighlightColor(settings.highlight),
    }),
    [settings, update],
  )

  return (
    <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
  )
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext)
  if (!ctx) {
    throw new Error('useSettings must be used within SettingsProvider')
  }
  return ctx
}
