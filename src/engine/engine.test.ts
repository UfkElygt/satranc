import { describe, expect, it } from 'vitest'
import { createStockfishWorker, Engine, type WorkerLike } from './engine'
import { BOT_LEVELS } from './levels'

class FakeWorker implements WorkerLike {
  sent: string[] = []
  onmessage: ((e: { data: string }) => void) | null = null
  terminated = false

  postMessage(m: string): void {
    this.sent.push(m)
  }

  terminate(): void {
    this.terminated = true
  }

  emit(data: string): void {
    this.onmessage?.({ data })
  }
}

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

describe('BOT_LEVELS', () => {
  it('defines the 5 levels with exact ids, Turkish names, skills, and search limits', () => {
    expect(BOT_LEVELS).toEqual([
      { id: 'yeni', name: 'Yeni başlayan', skill: 0, depth: 1 },
      { id: 'kolay', name: 'Kolay', skill: 3, depth: 3 },
      { id: 'orta', name: 'Orta', skill: 8, depth: 6 },
      { id: 'zor', name: 'Zor', skill: 14, depth: 10 },
      { id: 'usta', name: 'Usta', skill: 20, movetime: 1500 },
    ])
  })
})

describe('Engine', () => {
  it('sends uci handshake then position and go depth', async () => {
    const worker = new FakeWorker()
    const engine = new Engine(() => worker)
    const kolay = BOT_LEVELS.find((l) => l.id === 'kolay')!

    expect(worker.sent).toEqual(['uci'])

    const movePromise = engine.bestMove(START_FEN, kolay)
    expect(worker.sent).toEqual(['uci'])

    worker.emit('id name Stockfish 19\nuciok')

    expect(worker.sent).toEqual([
      'uci',
      'setoption name Skill Level value 3',
      `position fen ${START_FEN}`,
      'go depth 3',
    ])

    worker.emit('info depth 3 score cp 20')
    worker.emit('bestmove e2e4 ponder e7e5')

    await expect(movePromise).resolves.toEqual({ from: 'e2', to: 'e4' })
  })

  it('sends go movetime for usta level', async () => {
    const worker = new FakeWorker()
    const engine = new Engine(() => worker)
    const usta = BOT_LEVELS.find((l) => l.id === 'usta')!

    worker.emit('uciok')
    const movePromise = engine.bestMove(START_FEN, usta)

    expect(worker.sent).toEqual([
      'uci',
      'setoption name Skill Level value 20',
      `position fen ${START_FEN}`,
      'go movetime 1500',
    ])

    worker.emit('bestmove d2d4')
    await expect(movePromise).resolves.toEqual({ from: 'd2', to: 'd4' })
  })

  it('parses promotion', async () => {
    const worker = new FakeWorker()
    const engine = new Engine(() => worker)
    const kolay = BOT_LEVELS[1]

    worker.emit('uciok')
    const movePromise = engine.bestMove('4k3/4P3/8/8/8/8/8/4K3 w - - 0 1', kolay)
    worker.emit('bestmove e7e8q ponder e8f7')

    await expect(movePromise).resolves.toEqual({
      from: 'e7',
      to: 'e8',
      promotion: 'q',
    })
  })

  it('returns null when bestmove is (none)', async () => {
    const worker = new FakeWorker()
    const engine = new Engine(() => worker)

    worker.emit('uciok')
    const movePromise = engine.bestMove(START_FEN, BOT_LEVELS[0])
    worker.emit('bestmove (none)')

    await expect(movePromise).resolves.toBeNull()
  })

  it('handles multiline messages with CRLF and whitespace', async () => {
    const worker = new FakeWorker()
    const engine = new Engine(() => worker)

    const movePromise = engine.bestMove(START_FEN, BOT_LEVELS[0])
    worker.emit('  uciok  \r\ninfo depth 1\r\n  bestmove g1f3 ponder g8f6  \r\n')

    await expect(movePromise).resolves.toEqual({ from: 'g1', to: 'f3' })
  })

  it('stale result is discarded', async () => {
    const worker = new FakeWorker()
    const engine = new Engine(() => worker)
    const kolay = BOT_LEVELS[1]

    worker.emit('uciok')

    const fenA = START_FEN
    const fenB = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'

    const promiseA = engine.bestMove(fenA, kolay)
    engine.cancel()
    expect(worker.sent).toContain('stop')

    const promiseB = engine.bestMove(fenB, kolay)

    worker.emit('bestmove a2a3')
    worker.emit('bestmove h2h3')

    await expect(promiseA).resolves.toBeNull()
    await expect(promiseB).resolves.toEqual({ from: 'h2', to: 'h3' })
  })

  it('cancel before uciok resolves null without sending stop or dropping next bestmove', async () => {
    const worker = new FakeWorker()
    const engine = new Engine(() => worker)
    const kolay = BOT_LEVELS[1]

    const promiseA = engine.bestMove(START_FEN, kolay)
    engine.cancel()

    await expect(promiseA).resolves.toBeNull()
    expect(worker.sent).toEqual(['uci'])

    worker.emit('uciok')
    const promiseB = engine.bestMove(START_FEN, kolay)
    worker.emit('bestmove e2e4')

    await expect(promiseB).resolves.toEqual({ from: 'e2', to: 'e4' })
  })

  it('cancels older pending request when bestMove is called again', async () => {
    const worker = new FakeWorker()
    const engine = new Engine(() => worker)
    const kolay = BOT_LEVELS[1]

    worker.emit('uciok')

    const promiseA = engine.bestMove(START_FEN, kolay)
    const promiseB = engine.bestMove(START_FEN, kolay)

    expect(worker.sent.filter((m) => m === 'stop')).toHaveLength(1)

    worker.emit('bestmove a2a3')
    worker.emit('bestmove c2c4')

    await expect(promiseA).resolves.toBeNull()
    await expect(promiseB).resolves.toEqual({ from: 'c2', to: 'c4' })
  })

  it('terminate cancels pending request and terminates worker', async () => {
    const worker = new FakeWorker()
    const engine = new Engine(() => worker)

    worker.emit('uciok')
    const promiseA = engine.bestMove(START_FEN, BOT_LEVELS[1])

    engine.terminate()

    await expect(promiseA).resolves.toBeNull()
    expect(worker.terminated).toBe(true)

    const promiseAfter = engine.bestMove(START_FEN, BOT_LEVELS[1])
    await expect(promiseAfter).resolves.toBeNull()
  })

  it('createStockfishWorker returns a safe no-op worker when Worker is undefined', () => {
    expect(typeof Worker).toBe('undefined')
    const worker = createStockfishWorker()
    const handler = () => {}
    worker.onmessage = handler
    expect(worker.onmessage).toBe(handler)
    expect(() => worker.postMessage('uci')).not.toThrow()
    expect(() => worker.terminate()).not.toThrow()
  })
})
