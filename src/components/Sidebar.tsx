import { SECTIONS, type Section } from '../sections'

export type { Section }

interface SidebarProps {
  active: Section
  onSelect: (section: Section) => void
}

export function Sidebar({ active, onSelect }: SidebarProps) {
  return (
    <nav className="sidebar" aria-label="Ana menü">
      <div className="sidebar-brand">Satranç</div>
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
