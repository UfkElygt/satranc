import { Chessboard } from 'react-chessboard'
import { useSettings } from '../settings/SettingsContext'
import { BOARD_THEMES, HIGHLIGHT_COLORS } from '../settings/themes'

const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'

export function SettingsPage() {
  const { settings, update, theme } = useSettings()

  return (
    <>
      <main className="board-area" aria-label="Önizleme tahtası">
        <div className="board-container">
          <Chessboard
            options={{
              id: 'settings-preview-board',
              position: STARTING_FEN,
              allowDragging: false,
              allowDrawingArrows: false,
              showAnimations: false,
              showNotation: settings.showCoordinates,
              lightSquareStyle: { backgroundColor: theme.light },
              darkSquareStyle: { backgroundColor: theme.dark },
            }}
          />
        </div>
      </main>
      <aside className="right-panel settings-panel" aria-label="Ayarlar">
        <h1 className="settings-title">Ayarlar</h1>

        <fieldset className="settings-group">
          <legend className="settings-group-label">Tahta teması</legend>
          <div className="swatch-grid">
            {BOARD_THEMES.map((item) => {
              const selected = settings.boardTheme === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  className={
                    selected ? 'swatch-btn swatch-btn--selected' : 'swatch-btn'
                  }
                  aria-pressed={selected}
                  onClick={() => update({ boardTheme: item.id })}
                >
                  <span className="theme-swatch" aria-hidden="true">
                    <span
                      className="theme-swatch-half"
                      style={{ backgroundColor: item.light }}
                    />
                    <span
                      className="theme-swatch-half"
                      style={{ backgroundColor: item.dark }}
                    />
                  </span>
                  <span className="swatch-name">{item.name}</span>
                </button>
              )
            })}
          </div>
        </fieldset>

        <fieldset className="settings-group">
          <legend className="settings-group-label">Vurgu rengi</legend>
          <div className="swatch-grid">
            {HIGHLIGHT_COLORS.map((item) => {
              const selected = settings.highlight === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  className={
                    selected ? 'swatch-btn swatch-btn--selected' : 'swatch-btn'
                  }
                  aria-pressed={selected}
                  onClick={() => update({ highlight: item.id })}
                >
                  <span
                    className="highlight-swatch"
                    aria-hidden="true"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="swatch-name">{item.name}</span>
                </button>
              )
            })}
          </div>
        </fieldset>

        <div className="settings-toggles">
          <label className="settings-checkbox">
            <input
              type="checkbox"
              checked={settings.showMoveDots}
              onChange={(e) => update({ showMoveDots: e.target.checked })}
            />
            <span>Gidilebilecek kareleri göster</span>
          </label>
          <label className="settings-checkbox">
            <input
              type="checkbox"
              checked={settings.showCoordinates}
              onChange={(e) => update({ showCoordinates: e.target.checked })}
            />
            <span>Koordinatları göster</span>
          </label>
          <label className="settings-checkbox">
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={(e) => update({ soundEnabled: e.target.checked })}
            />
            <span>Ses efektleri</span>
          </label>
        </div>
      </aside>
    </>
  )
}
