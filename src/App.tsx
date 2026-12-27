import { useCallback, useRef, useState } from 'react'
import { Sidebar, type Section } from './components/Sidebar'
import { AnalysisPage, type AnalysisGameInput } from './pages/AnalysisPage'
import { BotPage } from './pages/BotPage'
import { LearnPage } from './pages/LearnPage'
import { PuzzlePage } from './pages/PuzzlePage'
import { SettingsPage } from './pages/SettingsPage'
import { SettingsProvider } from './settings/SettingsContext'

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
        whiteName: data.orientation === 'white' ? 'Sen' : 'Bot',
        blackName: data.orientation === 'black' ? 'Sen' : 'Bot',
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
        {active === 'ayarlar' ? <SettingsPage /> : null}
      </div>
    </SettingsProvider>
  )
}
