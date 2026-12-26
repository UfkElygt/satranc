import type { BotLevel } from './levels'

export type WorkerLike = {
  postMessage(m: string): void
  onmessage: ((e: { data: string }) => void) | null
  onerror?: ((e: unknown) => void) | null
  terminate(): void
}

export type PromotionPiece = 'q' | 'r' | 'b' | 'n'

export type EngineMove = {
  from: string
  to: string
  promotion?: PromotionPiece
}

export type EvalScore =
  | { type: 'cp'; value: number }
  | { type: 'mate'; value: number }
  | { type: 'checkmate'; winner: 'w' | 'b' }

export type PositionEvaluation = {
  score: EvalScore
  bestMove: EngineMove | null
}

type PendingRequest =
  | {
      kind: 'bestMove'
      fen: string
      level: BotLevel
      goSent: boolean
      resolve: (move: EngineMove | null) => void
    }
  | {
      kind: 'evaluate'
      fen: string
      depth: number
      goSent: boolean
      latestScore: EvalScore | null
      hasExactScore: boolean
      resolve: (evaluation: PositionEvaluation | null) => void
    }

export function createStockfishWorker(): WorkerLike {
  if (typeof Worker === 'undefined') {
    let onmessage: ((e: { data: string }) => void) | null = null
    let onerror: ((e: unknown) => void) | null = null
    return {
      postMessage: () => {},
      get onmessage() {
        return onmessage
      },
      set onmessage(handler) {
        onmessage = handler
      },
      get onerror() {
        return onerror
      },
      set onerror(handler: ((e: unknown) => void) | null | undefined) {
        onerror = handler ?? null
      },
      terminate: () => {},
    }
  }
  const worker = new Worker(
    `${import.meta.env.BASE_URL}stockfish/stockfish-19-lite-single.js`,
  )
  let onmessage: ((e: { data: string }) => void) | null = null
  let onerror: ((e: unknown) => void) | null = null
  worker.onmessage = (event: MessageEvent<string>) => {
    onmessage?.({ data: String(event.data) })
  }
  worker.onerror = (event) => {
    onerror?.(event)
  }
  worker.onmessageerror = (event) => {
    onerror?.(event)
  }
  return {
    postMessage: (m) => worker.postMessage(m),
    get onmessage() {
      return onmessage
    },
    set onmessage(handler) {
      onmessage = handler
    },
    get onerror() {
      return onerror
    },
    set onerror(handler: ((e: unknown) => void) | null | undefined) {
      onerror = handler ?? null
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

function parseEvalScore(
  line: string,
  fen: string,
): { score: EvalScore; isBound: boolean } | null {
  const match = /\bscore\s+(cp|mate)\s+(-?\d+)/.exec(line)
  if (!match) {
    return null
  }
  const kind = match[1] as 'cp' | 'mate'
  const raw = Number.parseInt(match[2], 10)
  const turn = fen.split(/\s+/)[1] === 'b' ? 'b' : 'w'
  const isBound = /\b(?:upperbound|lowerbound)\b/.test(line)

  if (kind === 'mate') {
    if (raw === 0) {
      return {
        score: { type: 'checkmate', winner: turn === 'w' ? 'b' : 'w' },
        isBound,
      }
    }
    const whiteVal = turn === 'b' ? -raw : raw
    return {
      score: { type: 'mate', value: whiteVal === 0 ? 0 : whiteVal },
      isBound,
    }
  }

  const whiteVal = turn === 'b' ? -raw : raw
  return {
    score: { type: 'cp', value: whiteVal === 0 ? 0 : whiteVal },
    isBound,
  }
}

/**
 * Promise-based wrapper over a Stockfish UCI Web Worker.
 */
export class Engine {
  private readonly createWorker: () => WorkerLike
  private worker: WorkerLike | null = null
  private uciReady = false
  private terminated = false
  private pending: PendingRequest | null = null
  private pendingDrops = 0

  constructor(createWorker: () => WorkerLike = createStockfishWorker) {
    this.createWorker = createWorker
    this.initWorker()
  }

  bestMove(fen: string, level: BotLevel): Promise<EngineMove | null> {
    return this.enqueueRequest((resolve) => ({
      kind: 'bestMove',
      fen,
      level,
      goSent: false,
      resolve,
    }))
  }

  evaluate(
    fen: string,
    opts?: { depth?: number },
  ): Promise<PositionEvaluation | null> {
    const depth = opts?.depth ?? 10
    return this.enqueueRequest((resolve) => ({
      kind: 'evaluate',
      fen,
      depth,
      goSent: false,
      latestScore: null,
      hasExactScore: false,
      resolve,
    }))
  }

  private enqueueRequest<T>(
    createRequest: (resolve: (value: T | null) => void) => PendingRequest,
  ): Promise<T | null> {
    if (this.terminated) {
      return Promise.resolve(null)
    }
    if (!this.worker) {
      this.initWorker()
    }
    if (!this.worker) {
      return Promise.resolve(null)
    }
    if (this.pending) {
      this.cancel()
    }
    return new Promise((resolve) => {
      const request = createRequest(resolve)
      this.pending = request
      if (this.uciReady) {
        this.sendSearch(request)
      }
    })
  }

  private initWorker(): void {
    try {
      const worker = this.createWorker()
      this.worker = worker
      this.uciReady = false
      this.pendingDrops = 0
      worker.onmessage = (e) => {
        if (this.worker !== worker) {
          return
        }
        this.handleData(e.data)
      }
      worker.onerror = () => {
        if (this.worker !== worker) {
          return
        }
        this.handleError()
      }
      worker.postMessage('uci')
    } catch {
      this.handleError()
    }
  }

  private handleError(): void {
    if (this.terminated) {
      return
    }
    this.worker?.terminate()
    this.worker = null
    this.uciReady = false
    this.pendingDrops = 0
    if (this.pending) {
      const request = this.pending
      this.pending = null
      request.resolve(null)
    }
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
    if (request.kind === 'evaluate') {
      this.worker.postMessage('setoption name Skill Level value 20')
      this.worker.postMessage(`position fen ${request.fen}`)
      this.worker.postMessage(`go depth ${request.depth}`)
      request.goSent = true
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

    if (line.startsWith('info ')) {
      if (
        this.pendingDrops > 0 ||
        !this.pending ||
        !this.pending.goSent ||
        this.pending.kind !== 'evaluate'
      ) {
        return
      }
      const parsed = parseEvalScore(line, this.pending.fen)
      if (!parsed) {
        return
      }
      if (!parsed.isBound) {
        this.pending.hasExactScore = true
        this.pending.latestScore = parsed.score
      } else if (!this.pending.hasExactScore) {
        this.pending.latestScore = parsed.score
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
      const move = parseBestMove(line)
      if (request.kind === 'bestMove') {
        request.resolve(move)
      } else {
        request.resolve({
          score: request.latestScore ?? { type: 'cp', value: 0 },
          bestMove: move,
        })
      }
    }
  }
}
