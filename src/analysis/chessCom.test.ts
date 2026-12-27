import { afterEach, describe, expect, it, vi } from 'vitest'
import * as analyzeGame from './analyzeGame'
import { fetchChessComGames } from './chessCom'

const SAMPLE_PGN = [
  '[Event "Live Chess"]',
  '[Site "Chess.com"]',
  '[Result "1-0"]',
  '',
  '1. e4 {[%clk 0:09:58.2]} 1... e5 {[%clk 0:09:57.9]} 2. Nf3 {[%clk 0:09:55.0]} 1-0',
].join('\n')

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('fetchChessComGames', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })
  it('rejects empty or invalid usernames before fetching', async () => {
    const fetchMock = vi.fn<typeof fetch>()

    for (const invalid of ['', '   ', 'user name', 'user@example.com', 'a.b', '../x']) {
      await expect(fetchChessComGames(invalid, fetchMock)).rejects.toThrow(
        'Geçerli bir kullanıcı adı girin.',
      )
    }

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('throws Turkish not-found error on 404', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({}, 404))

    await expect(fetchChessComGames('NonExistentUser', fetchMock)).rejects.toThrow(
      'Kullanıcı bulunamadı.',
    )
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.chess.com/pub/player/nonexistentuser/games/archives',
    )
  })

  it('throws generic Turkish error on 500 or network failure', async () => {
    const serverErr = vi.fn<typeof fetch>(async () => jsonResponse({}, 500))
    await expect(fetchChessComGames('hikaru', serverErr)).rejects.toThrow(
      'Chess.com oyunları alınamadı.',
    )

    const netErr = vi.fn<typeof fetch>(async () => {
      throw new Error('network down')
    })
    await expect(fetchChessComGames('hikaru', netErr)).rejects.toThrow(
      'Chess.com oyunları alınamadı.',
    )

    const badArchiveErr = vi.fn<typeof fetch>(async (input) => {
      if (String(input).endsWith('/archives')) {
        return jsonResponse({ archives: ['https://api.chess.com/pub/player/hikaru/games/2026/12'] })
      }
      return jsonResponse({}, 502)
    })
    await expect(fetchChessComGames('hikaru', badArchiveErr)).rejects.toThrow(
      'Chess.com oyunları alınamadı.',
    )
  })

  it('returns empty array when archives is empty', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => jsonResponse({ archives: [] }))

    await expect(fetchChessComGames('  MagnusCarlsen  ', fetchMock)).resolves.toEqual([])
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.chess.com/pub/player/magnuscarlsen/games/archives',
    )
  })

  it('filters out non-standard rules, missing/unparseable PGNs, and falls back to previous month up to 2 archives', async () => {
    const archives = [
      'https://api.chess.com/pub/player/hikaru/games/2026/10',
      'https://api.chess.com/pub/player/hikaru/games/2026/11',
      'https://api.chess.com/pub/player/hikaru/games/2026/12',
    ]

    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = String(input)
      if (url.endsWith('/archives')) {
        return jsonResponse({ archives })
      }
      if (url.endsWith('/2026/12')) {
        return jsonResponse({
          games: [
            {
              url: 'https://www.chess.com/game/live/1',
              pgn: SAMPLE_PGN,
              end_time: 1000,
              time_class: 'blitz',
              rules: 'chess960',
              white: { username: 'Hikaru', rating: 3200, result: 'win' },
              black: { username: 'OpponentA', rating: 3100, result: 'resigned' },
            },
            {
              url: 'https://www.chess.com/game/live/2',
              end_time: 1500,
              time_class: 'bullet',
              rules: 'chess',
              white: { username: 'Hikaru', rating: 3200, result: 'win' },
              black: { username: 'OpponentB', rating: 3000, result: 'resigned' },
            },
            {
              url: 'https://www.chess.com/game/live/3',
              pgn: '[Event "Custom"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]\n\n1. e4',
              end_time: 1600,
              time_class: 'blitz',
              rules: 'chess',
              white: { username: 'Hikaru', rating: 3200, result: 'win' },
              black: { username: 'OpponentC', rating: 3000, result: 'resigned' },
            },
            {
              url: 'https://www.chess.com/game/live/4',
              pgn: SAMPLE_PGN,
              end_time: 2000,
              time_class: 'rapid',
              rules: 'chess',
              white: { username: 'OpponentD', rating: 2900, result: 'checkmated' },
              black: { username: 'HiKaRu', rating: 3210, result: 'win' },
            },
          ],
        })
      }
      if (url.endsWith('/2026/11')) {
        return jsonResponse({
          games: [
            {
              pgn: SAMPLE_PGN,
              end_time: 1200,
              time_class: 'bullet',
              rules: 'chess',
              white: { username: 'hikaru', rating: 3190, result: 'timeout' },
              black: { username: 'OpponentE', rating: 3050, result: 'win' },
            },
            {
              url: 'https://www.chess.com/game/live/6',
              pgn: SAMPLE_PGN,
              end_time: 1300,
              time_class: 'blitz',
              white: { username: 'OpponentF', rating: 3010, result: 'agreed' },
              black: { username: 'HIKARU', rating: 3205, result: 'agreed' },
            },
          ],
        })
      }
      throw new Error(`Unexpected fetch URL: ${url}`)
    })

    const games = await fetchChessComGames('hikaru', fetchMock, 5)

    // Should fetch archives list, 2026/12, and 2026/11, but NOT 2026/10 (max 2 archives)
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock).not.toHaveBeenCalledWith(
      'https://api.chess.com/pub/player/hikaru/games/2026/10',
    )

    expect(games).toHaveLength(3)
    // Sorted newest-first: endTime 2000, 1300, 1200
    expect(games[0]).toEqual({
      id: 'https://www.chess.com/game/live/4',
      url: 'https://www.chess.com/game/live/4',
      pgn: SAMPLE_PGN,
      endTime: 2000,
      timeClass: 'rapid',
      white: { username: 'OpponentD', rating: 2900, result: 'checkmated' },
      black: { username: 'HiKaRu', rating: 3210, result: 'win' },
      playerColor: 'b',
      opponent: 'OpponentD',
      opponentRating: 2900,
      outcome: 'win',
    })
    expect(games[1]).toMatchObject({
      id: 'https://www.chess.com/game/live/6',
      endTime: 1300,
      playerColor: 'b',
      opponent: 'OpponentF',
      opponentRating: 3010,
      outcome: 'draw',
    })
    expect(games[2]).toMatchObject({
      id: '1200-hikaru-OpponentE',
      url: '',
      endTime: 1200,
      playerColor: 'w',
      opponent: 'OpponentE',
      opponentRating: 3050,
      outcome: 'loss',
    })
  })

  it('stops after 1 archive when it already satisfies limit and slices sorted result to limit', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = String(input)
      if (url.endsWith('/archives')) {
        return jsonResponse({
          archives: [
            'https://api.chess.com/pub/player/test/games/2026/11',
            'https://api.chess.com/pub/player/test/games/2026/12',
          ],
        })
      }
      return jsonResponse({
        games: [
          {
            url: 'g1',
            pgn: SAMPLE_PGN,
            end_time: 100,
            time_class: 'blitz',
            rules: 'chess',
            white: { username: 'test', rating: 1500, result: 'win' },
            black: { username: 'opp1', rating: 1500, result: 'resigned' },
          },
          {
            url: 'g2',
            pgn: SAMPLE_PGN,
            end_time: 300,
            time_class: 'blitz',
            rules: 'chess',
            white: { username: 'test', rating: 1500, result: 'stalemate' },
            black: { username: 'opp2', rating: 1500, result: 'stalemate' },
          },
          {
            url: 'g3',
            pgn: SAMPLE_PGN,
            end_time: 200,
            time_class: 'blitz',
            rules: 'chess',
            white: { username: 'test', rating: 1500, result: 'repetition' },
            black: { username: 'opp3', rating: 1500, result: 'repetition' },
          },
        ],
      })
    })

    const games = await fetchChessComGames('test', fetchMock, 2)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(games.map((g) => g.id)).toEqual(['g2', 'g3'])
    expect(games.every((g) => g.outcome === 'draw')).toBe(true)
  })

  it('maps all draw result codes to draw', async () => {
    const drawCodes = [
      'agreed',
      'stalemate',
      'repetition',
      'insufficient',
      '50move',
      'timevsinsufficient',
    ]
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      if (String(input).endsWith('/archives')) {
        return jsonResponse({ archives: ['https://api.chess.com/pub/player/p1/games/2026/12'] })
      }
      return jsonResponse({
        games: drawCodes.map((code, idx) => ({
          url: `g-${code}`,
          pgn: SAMPLE_PGN,
          end_time: 1000 + idx,
          time_class: 'rapid',
          rules: 'chess',
          white: { username: 'p1', rating: 1200, result: code },
          black: { username: 'opp', rating: 1200, result: code },
        })),
      })
    })

    const games = await fetchChessComGames('p1', fetchMock)
    expect(games).toHaveLength(drawCodes.length)
    expect(games.every((g) => g.outcome === 'draw')).toBe(true)
  })

  it('pre-sorts archive games by end_time descending and stops parsing PGNs once limit is reached', async () => {
    const parseSpy = vi.spyOn(analyzeGame, 'parsePgnOrSans')

    // 20 games in oldest-first order (end_time 1001..1020); older ones have broken PGNs
    const rawGames = Array.from({ length: 20 }, (_, idx) => {
      const endTime = 1001 + idx
      const isTop3 = idx >= 17
      return {
        url: `https://www.chess.com/game/live/${endTime}`,
        pgn: isTop3 ? SAMPLE_PGN : 'not a valid pgn at all !!!',
        end_time: endTime,
        time_class: 'blitz',
        rules: 'chess',
        white: { username: 'hikaru', rating: 3200, result: 'win' },
        black: { username: `Opp${idx}`, rating: 3000, result: 'resigned' },
      }
    })

    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      if (String(input).endsWith('/archives')) {
        return jsonResponse({
          archives: ['https://api.chess.com/pub/player/hikaru/games/2026/12'],
        })
      }
      return jsonResponse({ games: rawGames })
    })

    const games = await fetchChessComGames('hikaru', fetchMock, 3)

    expect(games.map((g) => g.endTime)).toEqual([1020, 1019, 1018])
    expect(parseSpy).toHaveBeenCalledTimes(3)
  })
})
