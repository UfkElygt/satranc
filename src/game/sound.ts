import { Chess } from 'chess.js'

export type SoundType =
  | 'move'
  | 'capture'
  | 'castle'
  | 'check'
  | 'promote'
  | 'gameEnd'
  | 'wrong'

export type MoveSoundInput = {
  captured?: string
  promotion?: string
  san?: string
  flags?: string
}

export type MoveSoundState = {
  inCheck?: boolean
  isGameOver?: boolean
}

type ToneOptions = {
  freq: number
  endFreq?: number
  type: OscillatorType
  startOffset?: number
  duration: number
  gain: number
}

let audioCtx: AudioContext | null = null

export function classifyMoveSound(
  move: MoveSoundInput,
  state?: MoveSoundState,
): SoundType {
  if (state?.isGameOver) {
    return 'gameEnd'
  }
  const san = move.san ?? ''
  if (state?.inCheck || /[+#]$/.test(san)) {
    return 'check'
  }
  if (Boolean(move.promotion) || san.includes('=')) {
    return 'promote'
  }
  if (/[kq]/.test(move.flags ?? '') || san.startsWith('O-O')) {
    return 'castle'
  }
  if (Boolean(move.captured) || san.includes('x')) {
    return 'capture'
  }
  return 'move'
}

export function classifyBoardMove(
  fen: string,
  move: { from: string; to: string; promotion?: string },
): SoundType {
  try {
    const chess = new Chess(fen)
    const applied = chess.move({
      from: move.from,
      to: move.to,
      promotion: move.promotion,
    })
    if (!applied) return 'move'
    return classifyMoveSound(applied, {
      inCheck: chess.inCheck(),
      isGameOver: chess.isGameOver(),
    })
  } catch {
    return 'move'
  }
}

export function classifyUciMove(
  fen: string,
  uci: string | undefined,
): SoundType {
  if (!uci || uci.length < 4) return 'move'
  return classifyBoardMove(fen, {
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promotion: uci.length > 4 ? uci[4] : undefined,
  })
}

export function isFenGameOver(fen: string): boolean {
  try {
    return new Chess(fen).isGameOver()
  } catch {
    return false
  }
}

function getAudioContext(): AudioContext | null {
  if (audioCtx && audioCtx.state !== 'closed') {
    return audioCtx
  }
  const AudioCtxCtor =
    globalThis.AudioContext ??
    (globalThis as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  if (!AudioCtxCtor) {
    return null
  }
  audioCtx = new AudioCtxCtor()
  return audioCtx
}

function scheduleTone(ctx: AudioContext, opts: ToneOptions): void {
  const start = ctx.currentTime + (opts.startOffset ?? 0)
  const end = start + opts.duration
  const attack = Math.min(0.006, opts.duration * 0.25)

  const osc = ctx.createOscillator()
  const gainNode = ctx.createGain()

  osc.type = opts.type
  osc.frequency.setValueAtTime(opts.freq, start)
  if (opts.endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(opts.endFreq, 1), end)
  }

  gainNode.gain.setValueAtTime(0.0001, start)
  gainNode.gain.linearRampToValueAtTime(opts.gain, start + attack)
  gainNode.gain.exponentialRampToValueAtTime(0.0001, end)

  osc.connect(gainNode)
  gainNode.connect(ctx.destination)

  osc.start(start)
  osc.stop(end + 0.01)
}

export function playSound(type: SoundType, enabled = true): void {
  if (!enabled) {
    return
  }
  try {
    const ctx = getAudioContext()
    if (!ctx) {
      return
    }
    if (ctx.state === 'suspended') {
      ctx.resume?.().catch?.(() => {})
    }

    switch (type) {
      case 'move':
        scheduleTone(ctx, {
          type: 'triangle',
          freq: 240,
          endFreq: 110,
          duration: 0.055,
          gain: 0.14,
        })
        break
      case 'capture':
        scheduleTone(ctx, {
          type: 'triangle',
          freq: 320,
          endFreq: 95,
          duration: 0.075,
          gain: 0.17,
        })
        scheduleTone(ctx, {
          type: 'sine',
          freq: 620,
          endFreq: 240,
          duration: 0.04,
          gain: 0.11,
        })
        break
      case 'castle':
        scheduleTone(ctx, {
          type: 'triangle',
          freq: 230,
          endFreq: 110,
          startOffset: 0,
          duration: 0.05,
          gain: 0.13,
        })
        scheduleTone(ctx, {
          type: 'triangle',
          freq: 265,
          endFreq: 120,
          startOffset: 0.085,
          duration: 0.055,
          gain: 0.14,
        })
        break
      case 'check':
        scheduleTone(ctx, {
          type: 'sine',
          freq: 520,
          startOffset: 0,
          duration: 0.07,
          gain: 0.13,
        })
        scheduleTone(ctx, {
          type: 'sine',
          freq: 680,
          startOffset: 0.075,
          duration: 0.11,
          gain: 0.14,
        })
        break
      case 'promote':
        scheduleTone(ctx, {
          type: 'sine',
          freq: 440,
          startOffset: 0,
          duration: 0.07,
          gain: 0.11,
        })
        scheduleTone(ctx, {
          type: 'sine',
          freq: 554,
          startOffset: 0.065,
          duration: 0.07,
          gain: 0.12,
        })
        scheduleTone(ctx, {
          type: 'sine',
          freq: 659,
          startOffset: 0.13,
          duration: 0.13,
          gain: 0.14,
        })
        break
      case 'gameEnd':
        scheduleTone(ctx, {
          type: 'sine',
          freq: 392,
          startOffset: 0,
          duration: 0.3,
          gain: 0.09,
        })
        scheduleTone(ctx, {
          type: 'sine',
          freq: 494,
          startOffset: 0.02,
          duration: 0.3,
          gain: 0.08,
        })
        scheduleTone(ctx, {
          type: 'sine',
          freq: 587,
          startOffset: 0.04,
          duration: 0.32,
          gain: 0.08,
        })
        break
      case 'wrong':
        scheduleTone(ctx, {
          type: 'triangle',
          freq: 160,
          endFreq: 95,
          duration: 0.12,
          gain: 0.14,
        })
        break
    }
  } catch {
    // Ignore audio errors when Web Audio is unavailable or blocked.
  }
}

export function resetAudioContextForTests(): void {
  audioCtx = null
}
