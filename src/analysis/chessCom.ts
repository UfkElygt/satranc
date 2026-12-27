import { parsePgnOrSans } from './analyzeGame'

export type ChessComOutcome = 'win' | 'loss' | 'draw'

export type ChessComGame = {
  id: string
  url: string
  pgn: string
  endTime: number
  timeClass: string
  white: { username: string; rating: number; result: string }
  black: { username: string; rating: number; result: string }
  playerColor: 'w' | 'b'
  opponent: string
  opponentRating: number
  outcome: ChessComOutcome
}

type RawSide = {
  username?: unknown
  rating?: unknown
  result?: unknown
}

type RawGame = {
  url?: unknown
  pgn?: unknown
  end_time?: unknown
  time_class?: unknown
  rules?: unknown
  white?: unknown
  black?: unknown
}

const USERNAME_RE = /^[a-zA-Z0-9_-]+$/

const DRAW_RESULTS = new Set([
  'agreed',
  'stalemate',
  'repetition',
  'insufficient',
  '50move',
  'timevsinsufficient',
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function mapOutcome(result: string): ChessComOutcome {
  if (result === 'win') {
    return 'win'
  }
  if (DRAW_RESULTS.has(result)) {
    return 'draw'
  }
  return 'loss'
}

function normalizeSide(raw: unknown): { username: string; rating: number; result: string } | null {
  if (!isRecord(raw)) {
    return null
  }
  const side = raw as RawSide
  if (typeof side.username !== 'string' || side.username.length === 0) {
    return null
  }
  return {
    username: side.username,
    rating: typeof side.rating === 'number' ? side.rating : 0,
    result: typeof side.result === 'string' ? side.result : '',
  }
}

function mapRawGame(raw: unknown, playerLower: string): ChessComGame | null {
  if (!isRecord(raw)) {
    return null
  }
  const game = raw as RawGame
  if (game.rules && game.rules !== 'chess') {
    return null
  }
  if (typeof game.pgn !== 'string') {
    return null
  }

  const white = normalizeSide(game.white)
  const black = normalizeSide(game.black)
  if (!white || !black) {
    return null
  }

  const playerColor: 'w' | 'b' | null =
    white.username.toLowerCase() === playerLower
      ? 'w'
      : black.username.toLowerCase() === playerLower
        ? 'b'
        : null
  if (!playerColor) {
    return null
  }

  if (parsePgnOrSans(game.pgn) === null) {
    return null
  }

  const endTime = typeof game.end_time === 'number' ? game.end_time : 0
  const url = typeof game.url === 'string' ? game.url : ''
  const timeClass = typeof game.time_class === 'string' ? game.time_class : ''
  const mySide = playerColor === 'w' ? white : black
  const opponentSide = playerColor === 'w' ? black : white

  return {
    id: url || `${endTime}-${white.username}-${black.username}`,
    url,
    pgn: game.pgn,
    endTime,
    timeClass,
    white,
    black,
    playerColor,
    opponent: opponentSide.username,
    opponentRating: opponentSide.rating,
    outcome: mapOutcome(mySide.result),
  }
}

async function fetchJson<T>(
  url: string,
  fetchFn: typeof fetch,
  notFoundMessage?: string,
): Promise<T> {
  let response: Response
  try {
    response = await fetchFn(url)
  } catch {
    throw new Error('Chess.com oyunları alınamadı.')
  }

  if (response.status === 404 && notFoundMessage) {
    throw new Error(notFoundMessage)
  }
  if (!response.ok) {
    throw new Error('Chess.com oyunları alınamadı.')
  }

  try {
    return (await response.json()) as T
  } catch {
    throw new Error('Chess.com oyunları alınamadı.')
  }
}

/** Fetches recent standard chess games for a Chess.com username from the public API. */
export async function fetchChessComGames(
  username: string,
  fetchFn: typeof fetch = fetch,
  limit = 15,
): Promise<ChessComGame[]> {
  const trimmed = username.trim()
  if (!trimmed || !USERNAME_RE.test(trimmed)) {
    throw new Error('Geçerli bir kullanıcı adı girin.')
  }

  const lower = trimmed.toLowerCase()
  const archivesUrl = `https://api.chess.com/pub/player/${encodeURIComponent(lower)}/games/archives`
  const archivesPayload = await fetchJson<{ archives?: unknown }>(
    archivesUrl,
    fetchFn,
    'Kullanıcı bulunamadı.',
  )

  const archives = Array.isArray(archivesPayload?.archives)
    ? archivesPayload.archives.filter((entry): entry is string => typeof entry === 'string')
    : []

  const effectiveLimit = Math.max(0, limit)
  const collected: ChessComGame[] = []
  for (
    let i = archives.length - 1, fetched = 0;
    i >= 0 && fetched < 2 && collected.length < effectiveLimit;
    i -= 1, fetched += 1
  ) {
    const monthPayload = await fetchJson<{ games?: unknown }>(archives[i], fetchFn)
    const rawGames = Array.isArray(monthPayload?.games) ? monthPayload.games : []
    const sortedRaw = [...rawGames].sort(
      (a, b) =>
        (isRecord(b) && typeof b.end_time === 'number' ? b.end_time : 0) -
        (isRecord(a) && typeof a.end_time === 'number' ? a.end_time : 0),
    )
    let monthCollected = 0
    for (const raw of sortedRaw) {
      if (monthCollected >= effectiveLimit || collected.length >= effectiveLimit) {
        break
      }
      const parsed = mapRawGame(raw, lower)
      if (parsed) {
        collected.push(parsed)
        monthCollected += 1
      }
    }
  }

  collected.sort((a, b) => b.endTime - a.endTime)
  return collected.slice(0, effectiveLimit)
}
