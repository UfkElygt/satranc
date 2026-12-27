import { SECTIONS, type Section } from '../sections'
import { useSettings } from '../settings/SettingsContext'

export type { Section }

interface SidebarProps {
  active: Section
  onSelect: (section: Section) => void
}

function SectionIcon({ section }: { section: Section }) {
  switch (section) {
    case 'ogren':
      return (
        <svg
          className="sidebar-nav-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z" />
          <path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z" />
        </svg>
      )
    case 'bulmaca':
      return (
        <svg
          className="sidebar-nav-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M19.4 12a2.4 2.4 0 0 1 0 4.8H18v2.2a1 1 0 0 1-1 1h-3.2v-1.4a2.4 2.4 0 0 0-4.8 0V20H5a1 1 0 0 1-1-1v-3.2h1.4a2.4 2.4 0 0 0 0-4.8H4V7a1 1 0 0 1 1-1h4V4.6a2.4 2.4 0 0 1 4.8 0V6h3.2a1 1 0 0 1 1 1v5z" />
        </svg>
      )
    case 'bot':
      return (
        <svg
          className="sidebar-nav-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="4" y="8" width="16" height="12" rx="2" />
          <path d="M12 3v5" />
          <circle cx="12" cy="3" r="1" />
          <circle cx="9" cy="13" r="1.2" fill="currentColor" />
          <circle cx="15" cy="13" r="1.2" fill="currentColor" />
          <path d="M9 17h6" />
        </svg>
      )
    case 'analiz':
      return (
        <svg
          className="sidebar-nav-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="M21 21l-4.35-4.35" />
          <path d="M8.5 12.5l2-2 1.8 1.8 2.7-3" />
        </svg>
      )
    case 'ayarlar':
      return (
        <svg
          className="sidebar-nav-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <line x1="4" y1="6" x2="20" y2="6" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <line x1="4" y1="18" x2="20" y2="18" />
          <circle cx="9" cy="6" r="2" fill="#302e2b" />
          <circle cx="15" cy="12" r="2" fill="#302e2b" />
          <circle cx="10" cy="18" r="2" fill="#302e2b" />
        </svg>
      )
  }
}

export function Sidebar({ active, onSelect }: SidebarProps) {
  const { settings, update } = useSettings()
  const soundLabel = settings.soundEnabled ? 'Sesi kapat' : 'Sesi aç'

  return (
    <nav className="sidebar" aria-label="Ana menü">
      <div className="sidebar-header">
        <div className="sidebar-brand">
          <svg
            className="sidebar-brand-icon"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M17 19H7v2h10v-2zm-1.1-3H8.1l.8-4.3-2.2-.6-.7-2.2 3.1-3.4-.5-2.5 2.7 1.1C12.7 4 14.5 4.8 15.8 6.4c1.3 1.7 1.6 4.1.6 7.1L15.9 16z" />
          </svg>
          <span>Satranç</span>
        </div>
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
              className={
                isActive ? 'sidebar-btn sidebar-btn--active' : 'sidebar-btn'
              }
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelect(item.id)}
            >
              <SectionIcon section={item.id} />
              <span className="sidebar-btn-label">{item.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
