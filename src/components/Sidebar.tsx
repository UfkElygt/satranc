import { SECTIONS, type Section } from '../sections'
import { useSettings } from '../settings/SettingsContext'

export type { Section }

interface SidebarProps {
  active: Section
  onSelect: (section: Section) => void
}

export function Sidebar({ active, onSelect }: SidebarProps) {
  const { settings, update } = useSettings()
  const soundLabel = settings.soundEnabled ? 'Sesi kapat' : 'Sesi aç'

  return (
    <nav className="sidebar" aria-label="Ana menü">
      <div className="sidebar-header">
        <div className="sidebar-brand">Satranç</div>
        <button
          type="button"
          className={
            settings.soundEnabled
              ? 'sidebar-sound-btn'
              : 'sidebar-sound-btn sidebar-sound-btn--muted'
          }
          aria-label={soundLabel}
          title={soundLabel}
          aria-pressed={!settings.soundEnabled}
          onClick={() => update({ soundEnabled: !settings.soundEnabled })}
        >
          {settings.soundEnabled ? (
            <svg
              className="sidebar-sound-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </svg>
          ) : (
            <svg
              className="sidebar-sound-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <line x1="23" y1="9" x2="17" y2="15" />
              <line x1="17" y1="9" x2="23" y2="15" />
            </svg>
          )}
        </button>
      </div>
      <div className="sidebar-items">
        {SECTIONS.map((item) => {
          const isActive = active === item.id
          return (
            <button
              key={item.id}
              type="button"
              className={isActive ? 'sidebar-btn sidebar-btn--active' : 'sidebar-btn'}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelect(item.id)}
            >
              {item.label}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
