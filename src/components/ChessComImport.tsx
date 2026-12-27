import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { ChessComGame, ChessComOutcome } from '../analysis/chessCom'

export type ChessComImportProps = {
  fetchChessCom: (username: string) => Promise<ChessComGame[]>
  onSelectGame: (game: ChessComGame) => void
}

function formatOutcome(outcome: ChessComOutcome): string {
  switch (outcome) {
    case 'win':
      return 'Kazandın'
    case 'loss':
      return 'Kaybettin'
    case 'draw':
      return 'Berabere'
  }
}

function formatTimeClass(timeClass: string): string {
  switch (timeClass) {
    case 'rapid':
      return 'Rapid'
    case 'blitz':
      return 'Blitz'
    case 'bullet':
      return 'Bullet'
    case 'daily':
      return 'Günlük'
    default:
      return timeClass
  }
}

/** Compact Chess.com username lookup and recent game picker for AnalysisPage. */
export function ChessComImport({
  fetchChessCom,
  onSelectGame,
}: ChessComImportProps) {
  const [username, setUsername] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [games, setGames] = useState<ChessComGame[] | null>(null)

  const fetchIdRef = useRef(0)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      fetchIdRef.current += 1
    }
  }, [])

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      const fetchId = ++fetchIdRef.current
      setLoading(true)
      setError(null)
      setGames(null)

      let request: Promise<ChessComGame[]>
      try {
        request = fetchChessCom(username)
      } catch (err) {
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Chess.com oyunları alınamadı.'
        setError(message)
        setLoading(false)
        return
      }

      void request
        .then((result) => {
          if (!mountedRef.current || fetchId !== fetchIdRef.current) {
            return
          }
          setGames(result)
          setLoading(false)
        })
        .catch((err: unknown) => {
          if (!mountedRef.current || fetchId !== fetchIdRef.current) {
            return
          }
          const message =
            err instanceof Error && err.message
              ? err.message
              : 'Chess.com oyunları alınamadı.'
          setError(message)
          setLoading(false)
        })
    },
    [fetchChessCom, username],
  )

  return (
    <section
      className="chesscom-import"
      aria-label="Chess.com oyunlarını getir"
    >
      <form className="chesscom-form" onSubmit={handleSubmit}>
        <label className="settings-group-label" htmlFor="chesscom-username">
          Chess.com&apos;dan getir
        </label>
        <div className="chesscom-controls">
          <input
            id="chesscom-username"
            type="text"
            className="chesscom-input"
            aria-label="Chess.com kullanıcı adı"
            placeholder="Kullanıcı adı"
            value={username}
            onChange={(event) => {
              setUsername(event.target.value)
              if (error) {
                setError(null)
              }
            }}
          />
          <button
            type="submit"
            className="bot-action-btn chesscom-submit-btn"
            disabled={loading}
          >
            Oyunları getir
          </button>
        </div>
      </form>

      {loading ? (
        <p className="analysis-progress" role="status">
          Oyunlar getiriliyor…
        </p>
      ) : null}

      {error ? (
        <p className="pgn-error" role="alert">
          {error}
        </p>
      ) : null}

      {!loading && !error && games !== null && games.length === 0 ? (
        <p className="chesscom-empty">Analiz edilebilir oyun bulunamadı.</p>
      ) : null}

      {!loading && !error && games !== null && games.length > 0 ? (
        <ul className="chesscom-list" aria-label="Chess.com oyunları">
          {games.map((game) => {
            const opponentLabel =
              game.opponentRating > 0
                ? `${game.opponent} (${game.opponentRating})`
                : game.opponent
            const colorLabel = game.playerColor === 'w' ? 'Beyaz' : 'Siyah'
            const timeLabel = game.timeClass
              ? ` · ${formatTimeClass(game.timeClass)}`
              : ''

            return (
              <li key={game.id} className="chesscom-list-item">
                <button
                  type="button"
                  className="chesscom-game-btn"
                  onClick={() => onSelectGame(game)}
                >
                  <span className="chesscom-game-opponent">
                    {opponentLabel}
                  </span>
                  <span className="chesscom-game-meta">
                    {formatOutcome(game.outcome)} · {colorLabel}
                    {timeLabel}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
    </section>
  )
}
