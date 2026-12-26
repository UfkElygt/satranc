import { useState } from 'react'
import { Sidebar, type Section } from './components/Sidebar'
import { SECTIONS } from './sections'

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
    <div className="app-shell">
      <Sidebar active={active} onSelect={setActive} />
      <PlaceholderSection section={active} />
    </div>
  )
}
