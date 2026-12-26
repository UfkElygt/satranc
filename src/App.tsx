import { useState } from 'react'
import { Sidebar, type Section } from './components/Sidebar'
import { BotPage } from './pages/BotPage'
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

  return (
    <SettingsProvider>
      <div className="app-shell">
        <Sidebar active={active} onSelect={setActive} />
        <div
          style={{ display: active === 'bot' ? 'contents' : 'none' }}
          hidden={active !== 'bot'}
        >
          <BotPage />
        </div>
        {active === 'bot' ? null : active === 'ayarlar' ? (
          <SettingsPage />
        ) : (
          <PlaceholderSection section={active} />
        )}
      </div>
    </SettingsProvider>
  )
}
