import { afterEach, describe, expect, it, vi } from 'vitest'
import { createStockfishWorker, Engine, type WorkerLike } from './engine'
import { BOT_LEVELS } from './levels'

class FakeWorker implements WorkerLike {
  sent: string[] = []
  onmessage: ((e: { data: string }) => void) | null = null
  onerror: ((e: unknown) => void) | null = null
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

  emitError(err: unknown = new Error('worker failed')): void {
    this.onerror?.(err)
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

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('createStockfishWorker returns a safe no-op worker when Worker is undefined', () => {
    expect(typeof Worker).toBe('undefined')
    const worker = createStockfishWorker()
    const handler = () => {}
    const errHandler = () => {}
    worker.onmessage = handler
    worker.onerror = errHandler
    expect(worker.onmessage).toBe(handler)
    expect(worker.onerror).toBe(errHandler)
    expect(() => worker.postMessage('uci')).not.toThrow()
    expect(() => worker.terminate()).not.toThrow()
  })

  it('worker.onerror resolves pending bestMove with null before uciok, terminates worker, and recreates worker on next bestMove', async () => {
    const workers: FakeWorker[] = []
    const engine = new Engine(() => {
      const w = new FakeWorker()
      workers.push(w)
      return w
    })
    const kolay = BOT_LEVELS[1]

    expect(workers).toHaveLength(1)
    const firstPromise = engine.bestMove(START_FEN, kolay)

    workers[0].emitError(new Error('wasm failed'))

    expect(workers[0].terminated).toBe(true)
    await expect(firstPromise).resolves.toBeNull()

    const retryPromise = engine.bestMove(START_FEN, kolay)
    expect(workers).toHaveLength(2)
    expect(workers[1].terminated).toBe(false)
    expect(workers[1].sent).toEqual(['uci'])

    workers[1].emit('uciok')
    workers[1].emit('bestmove e2e4')

    await expect(retryPromise).resolves.toEqual({ from: 'e2', to: 'e4' })
  })

  it('worker.onerror after uciok resets uciReady and pendingDrops so subsequent retry works cleanly', async () => {
    const workers: FakeWorker[] = []
    const engine = new Engine(() => {
      const w = new FakeWorker()
      workers.push(w)
      return w
    })
    const kolay = BOT_LEVELS[1]

    workers[0].emit('uciok')
    const cancelled = engine.bestMove(START_FEN, kolay)
    engine.cancel()
    await expect(cancelled).resolves.toBeNull()

    const active = engine.bestMove(START_FEN, kolay)
    workers[0].emitError(new Error('runtime crash'))

    expect(workers[0].terminated).toBe(true)
    await expect(active).resolves.toBeNull()

    const retry = engine.bestMove(START_FEN, kolay)
    expect(workers).toHaveLength(2)
    workers[1].emit('uciok')
    workers[1].emit('bestmove d2d4')

    await expect(retry).resolves.toEqual({ from: 'd2', to: 'd4' })
  })

  it('createStockfishWorker forwards browser Worker onerror and onmessageerror', () => {
    class MockWorker {
      static last: MockWorker | null = null
      onmessage: ((e: MessageEvent<string>) => void) | null = null
      onerror: ((e: unknown) => void) | null = null
      onmessageerror: ((e: unknown) => void) | null = null
      constructor(_url: string) {
        MockWorker.last = this
      }
      postMessage() {}
      terminate() {}
    }

    vi.stubGlobal('Worker', MockWorker)
    const wrapped = createStockfishWorker()
    const onError = vi.fn()
    wrapped.onerror = onError

    const errEvt = new Error('script load error')
    const msgErrEvt = new Error('message deserialize error')
    MockWorker.last!.onerror?.(errEvt)
    MockWorker.last!.onmessageerror?.(msgErrEvt)

    expect(onError).toHaveBeenCalledTimes(2)
    expect(onError).toHaveBeenNthCalledWith(1, errEvt)
    expect(onError).toHaveBeenNthCalledWith(2, msgErrEvt)
  })
})
