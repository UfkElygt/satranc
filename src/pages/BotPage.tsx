import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Board } from '../components/Board'
import { MoveList } from '../components/MoveList'
import { Engine } from '../engine/engine'
import { BOT_LEVELS, type BotLevel } from '../engine/levels'
import { classifyMoveSound, playSound } from '../game/sound'
import { useBotGame, type ColorChoice } from '../game/useBotGame'
import { useSettings } from '../settings/SettingsContext'

export type BotPageProps = {
  engine?: Engine
  onAnalyze?: (data: { sans: string[]; orientation: 'white' | 'black' }) => void
}

const COLOR_OPTIONS: { id: ColorChoice; label: string }[] = [
  { id: 'w', label: 'Beyaz' },
  { id: 'b', label: 'Siyah' },
  { id: 'random', label: 'Rastgele' },
]

export function BotPage({ engine, onAnalyze }: BotPageProps) {
  const ownedEngineRef = useRef<Engine | null>(null)

  const internalEngine = useMemo<Engine>(() => {
    const ensure = (): Engine => {
      if (!ownedEngineRef.current) {
        ownedEngineRef.current = new Engine()
      }
      return ownedEngineRef.current
    }
    return {
      bestMove: (fen: string, level: BotLevel) => ensure().bestMove(fen, level),
      cancel: () => {
        ownedEngineRef.current?.cancel()
      },
      terminate: () => {
        ownedEngineRef.current?.terminate()
        ownedEngineRef.current = null
      },
    } as Engine
  }, [])

  useEffect(() => {
    if (engine) return
    if (!ownedEngineRef.current) {
      ownedEngineRef.current = new Engine()
    }
    return () => {
      ownedEngineRef.current?.terminate()
      ownedEngineRef.current = null
    }
  }, [engine])

  const activeEngine = engine ?? internalEngine
  const { settings } = useSettings()
  const {
    fen,
    sans,
    lastMove,
    playerColor,
    thinking,
    result,
    hint,
    error,
    play,
    newGame,
    undo,
    showHint,
    retryBotMove,
  } = useBotGame(activeEngine)

  const prevSansLenRef = useRef<number>(sans.length)
  useEffect(() => {
    const prevLen = prevSansLenRef.current
    prevSansLenRef.current = sans.length
    if (sans.length > prevLen) {
      const lastSan = sans[sans.length - 1]
      playSound(
        classifyMoveSound({ san: lastSan }, { isGameOver: result.over }),
        settings.soundEnabled,
      )
    }
  }, [result.over, sans, settings.soundEnabled])

  const [selectedLevelId, setSelectedLevelId] = useState<string>(
    BOT_LEVELS[0].id,
  )
  const [selectedColor, setSelectedColor] = useState<ColorChoice>('w')
  const [gameKey, setGameKey] = useState<number>(0)

  const handleNewGame = useCallback(() => {
    setGameKey((prev) => prev + 1)
    newGame({ color: selectedColor, levelId: selectedLevelId })
  }, [newGame, selectedColor, selectedLevelId])

  const handleAnalyze = useCallback(() => {
    onAnalyze?.({
      sans: [...sans],
      orientation: playerColor === 'b' ? 'black' : 'white',
    })
  }, [onAnalyze, playerColor, sans])

  const canMove = useCallback(
    (color: 'w' | 'b') => !thinking && !result.over && color === playerColor,
    [playerColor, result.over, thinking],
  )

  const canUndo = playerColor === 'b' ? sans.length >= 2 : sans.length >= 1
  const activeTurn = fen.split(' ')[1]
  const canHint = !thinking && !result.over && activeTurn === playerColor
  const arrows = useMemo<[string, string][] | undefined>(
    () => (hint ? [hint] : undefined),
    [hint],
  )

  return (
    <>
      <main className="board-area" aria-label="Satranç tahtası">
        <Board
          boardKey={gameKey}
          fen={fen}
          orientation={playerColor === 'b' ? 'black' : 'white'}
          canMove={canMove}
          onMove={play}
          lastMove={lastMove}
          arrows={arrows}
        />
      </main>
      <aside className="right-panel bot-panel" aria-label="Bota karşı oyna">
        <h1 className="bot-title">Bota karşı oyna</h1>

        <fieldset className="settings-group">
          <legend className="settings-group-label">Seviye</legend>
          <div className="bot-level-grid">
            {BOT_LEVELS.map((item) => {
              const selected = selectedLevelId === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  className={
                    selected
                      ? 'bot-choice-btn bot-choice-btn--selected'
                      : 'bot-choice-btn'
                  }
                  aria-pressed={selected}
                  onClick={() => setSelectedLevelId(item.id)}
                >
                  {item.name}
                </button>
              )
            })}
          </div>
        </fieldset>

        <fieldset className="settings-group">
          <legend className="settings-group-label">Renk</legend>
          <div className="bot-color-grid">
            {COLOR_OPTIONS.map((opt) => {
              const selected = selectedColor === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={
                    selected
                      ? 'bot-choice-btn bot-choice-btn--selected'
                      : 'bot-choice-btn'
                  }
                  aria-pressed={selected}
                  onClick={() => setSelectedColor(opt.id)}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </fieldset>

        {thinking ? (
          <p className="bot-thinking" role="status">
            Bot düşünüyor…
          </p>
        ) : null}

        {error ? (
          <div className="bot-error-banner" role="alert">
            <p className="bot-error-text">{error}</p>
            <button
              type="button"
              className="bot-action-btn"
              onClick={retryBotMove}
            >
              Tekrar dene
            </button>
          </div>
        ) : null}

        {result.over ? (
          <div
            className="bot-result-banner"
            role="region"
            aria-label="Oyun sonucu"
          >
            <p className="bot-result-text">{result.text}</p>
            <button
              type="button"
              className="bot-primary-btn"
              onClick={handleNewGame}
            >
              Yeni oyun
            </button>
            {onAnalyze ? (
              <button
                type="button"
                className="bot-action-btn"
                onClick={handleAnalyze}
              >
                Oyunu analiz et
              </button>
            ) : null}
          </div>
        ) : null}

        <MoveList sans={sans} />

        <div className="panel-footer">
          <div className="bot-actions">
            <button
              type="button"
              className="bot-action-btn"
              onClick={undo}
              disabled={!canUndo}
            >
              Geri al
            </button>
            <button
              type="button"
              className="bot-action-btn"
              onClick={showHint}
              disabled={!canHint}
            >
              İpucu
            </button>
          </div>

          {onAnalyze && !result.over ? (
            <button
              type="button"
              className="bot-action-btn"
              onClick={handleAnalyze}
              disabled={sans.length === 0}
            >
              Oyunu analiz et
            </button>
          ) : null}

          <button
            type="button"
            className="bot-primary-btn"
            onClick={handleNewGame}
          >
            Yeni oyun
          </button>
        </div>
      </aside>
    </>
  )
}
