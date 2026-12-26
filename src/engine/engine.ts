import type { BotLevel } from './levels'

export type WorkerLike = {
  postMessage(m: string): void
  onmessage: ((e: { data: string }) => void) | null
  terminate(): void
}

export type PromotionPiece = 'q' | 'r' | 'b' | 'n'

export type EngineMove = {
  from: string
  to: string
  promotion?: PromotionPiece
}

type PendingRequest = {
  fen: string
  level: BotLevel
  goSent: boolean
  resolve: (move: EngineMove | null) => void
}

export function createStockfishWorker(): WorkerLike {
  if (typeof Worker === 'undefined') {
    let onmessage: ((e: { data: string }) => void) | null = null
    return {
      postMessage: () => {},
      get onmessage() {
        return onmessage
      },
      set onmessage(handler) {
        onmessage = handler
      },
      terminate: () => {},
    }
  }
  const worker = new Worker(
    `${import.meta.env.BASE_URL}stockfish/stockfish-19-lite-single.js`,
  )
  let onmessage: ((e: { data: string }) => void) | null = null
  worker.onmessage = (event: MessageEvent<string>) => {
    onmessage?.({ data: String(event.data) })
  }
  return {
    postMessage: (m) => worker.postMessage(m),
    get onmessage() {
      return onmessage
    },
    set onmessage(handler) {
      onmessage = handler
    },
    terminate: () => worker.terminate(),
  }
}

function parseBestMove(line: string): EngineMove | null {
  const parts = line.split(/\s+/)
  const moveToken = parts[1]
  if (!moveToken || moveToken === '(none)') {
    return null
  }
  const match = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/.exec(moveToken)
  if (!match) {
    return null
  }
  const [, from, to, promo] = match
  if (promo) {
    return { from, to, promotion: promo as PromotionPiece }
  }
  return { from, to }
}

/**
 * Promise-based wrapper over a Stockfish UCI Web Worker.
 */
export class Engine {
  private worker: WorkerLike | null
  private uciReady = false
  private terminated = false
  private pending: PendingRequest | null = null
  private pendingDrops = 0

  constructor(createWorker: () => WorkerLike = createStockfishWorker) {
    this.worker = createWorker()
    this.worker.onmessage = (e) => {
      this.handleData(e.data)
    }
    this.worker.postMessage('uci')
  }

  bestMove(fen: string, level: BotLevel): Promise<EngineMove | null> {
    if (this.terminated || !this.worker) {
      return Promise.resolve(null)
    }
    if (this.pending) {
      this.cancel()
    }
    return new Promise((resolve) => {
      const request: PendingRequest = {
        fen,
        level,
        goSent: false,
        resolve,
      }
      this.pending = request
      if (this.uciReady) {
        this.sendSearch(request)
      }
    })
  }

  cancel(): void {
    if (!this.pending) {
      return
    }
    const request = this.pending
    this.pending = null
    if (request.goSent) {
      this.pendingDrops += 1
      this.worker?.postMessage('stop')
    }
    request.resolve(null)
  }

  terminate(): void {
    if (this.terminated) {
      return
    }
    this.terminated = true
    if (this.pending) {
      const request = this.pending
      this.pending = null
      request.resolve(null)
    }
    this.pendingDrops = 0
    this.worker?.terminate()
    this.worker = null
  }

  private sendSearch(request: PendingRequest): void {
    if (!this.worker) {
      return
    }
    this.worker.postMessage(`setoption name Skill Level value ${request.level.skill}`)
    this.worker.postMessage(`position fen ${request.fen}`)
    if (request.level.depth !== undefined) {
      this.worker.postMessage(`go depth ${request.level.depth}`)
    } else if (request.level.movetime !== undefined) {
      this.worker.postMessage(`go movetime ${request.level.movetime}`)
    } else {
      this.worker.postMessage('go depth 1')
    }
    request.goSent = true
  }

  private handleData(data: string): void {
    if (this.terminated) {
      return
    }
    for (const rawLine of data.split(/\r?\n/)) {
      const line = rawLine.trim()
      if (!line) {
        continue
      }
      this.handleLine(line)
    }
  }

  private handleLine(line: string): void {
    if (line === 'uciok') {
      this.uciReady = true
      if (this.pending && !this.pending.goSent) {
        this.sendSearch(this.pending)
      }
      return
    }

    if (line === 'bestmove' || line.startsWith('bestmove ')) {
      if (this.pendingDrops > 0) {
        this.pendingDrops -= 1
        return
      }
      if (!this.pending) {
        return
      }
      const request = this.pending
      this.pending = null
      request.resolve(parseBestMove(line))
    }
  }
}
