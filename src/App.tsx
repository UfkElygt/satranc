import { useCallback, useRef, useState } from 'react'
import { Sidebar, type Section } from './components/Sidebar'
import { AnalysisPage, type AnalysisGameInput } from './pages/AnalysisPage'
import { BotPage } from './pages/BotPage'
import { LearnPage } from './pages/LearnPage'
import { PuzzlePage } from './pages/PuzzlePage'
import { SettingsPage } from './pages/SettingsPage'
import { SECTIONS } from './sections'
import { SettingsProvider } from './settings/SettingsContext'

function PlaceholderSection({ section }: { section: Section }) {
  const label = SECTIONS.find((s) => s.id === section)?.label ?? section
  return (
    <main className="placeholder-page">
      <div className="panel placeholder-card">
        <h1 className="placeholder-title">{label}</h1>
        <p className="placeholder-text">Yakında</p>
      </div>
    </main>
  )
}

export default function App() {
  const [active, setActive] = useState<Section>('bot')
  const [analysisMounted, setAnalysisMounted] = useState(false)
  const [puzzlesMounted, setPuzzlesMounted] = useState(false)
  const [learnMounted, setLearnMounted] = useState(false)
  const [analysisGame, setAnalysisGame] = useState<AnalysisGameInput | null>(
    null,
  )
  const nextAnalysisIdRef = useRef(1)

  const handleSelectSection = useCallback((section: Section) => {
    if (section === 'analiz') {
      setAnalysisMounted(true)
    } else if (section === 'bulmaca') {
      setPuzzlesMounted(true)
    } else if (section === 'ogren') {
      setLearnMounted(true)
    }
    setActive(section)
  }, [])

  const handleAnalyze = useCallback(
    (data: { sans: string[]; orientation: 'white' | 'black' }) => {
      const id = nextAnalysisIdRef.current++
      setAnalysisGame({
        id,
        sans: data.sans,
        orientation: data.orientation,
      })
      setAnalysisMounted(true)
      setActive('analiz')
    },
    [],
  )

  return (
    <SettingsProvider>
      <div className="app-shell">
        <Sidebar active={active} onSelect={handleSelectSection} />
        <div
          style={{ display: active === 'bot' ? 'contents' : 'none' }}
          hidden={active !== 'bot'}
        >
          <BotPage onAnalyze={handleAnalyze} />
        </div>
        {analysisMounted ? (
          <div
            style={{ display: active === 'analiz' ? 'contents' : 'none' }}
            hidden={active !== 'analiz'}
          >
            <AnalysisPage game={analysisGame} isActive={active === 'analiz'} />
          </div>
        ) : null}
        {puzzlesMounted ? (
          <div
            style={{ display: active === 'bulmaca' ? 'contents' : 'none' }}
            hidden={active !== 'bulmaca'}
          >
            <PuzzlePage isActive={active === 'bulmaca'} />
          </div>
        ) : null}
        {learnMounted ? (
          <div
            style={{ display: active === 'ogren' ? 'contents' : 'none' }}
            hidden={active !== 'ogren'}
          >
            <LearnPage />
          </div>
        ) : null}
        {active === 'bot' ||
        active === 'analiz' ||
        active === 'bulmaca' ||
        active === 'ogren' ? null : active === 'ayarlar' ? (
          <SettingsPage />
        ) : (
          <PlaceholderSection section={active} />
        )}
      </div>
    </SettingsProvider>
  )
}
