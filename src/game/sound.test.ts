import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  classifyMoveSound,
  playSound,
  resetAudioContextForTests,
  type SoundType,
} from './sound'

type MockParam = {
  setValueAtTime: ReturnType<typeof vi.fn>
  linearRampToValueAtTime: ReturnType<typeof vi.fn>
  exponentialRampToValueAtTime: ReturnType<typeof vi.fn>
}

type MockOscillator = {
  type: OscillatorType
  frequency: MockParam
  connect: ReturnType<typeof vi.fn>
  start: ReturnType<typeof vi.fn>
  stop: ReturnType<typeof vi.fn>
}

type MockGainNode = {
  gain: MockParam
  connect: ReturnType<typeof vi.fn>
}

function createMockAudioContextClass(initialState: AudioContextState = 'running') {
  const instances: MockAudioContext[] = []

  class MockAudioContext {
    state: AudioContextState = initialState
    currentTime = 1.0
    destination = {}
    oscillators: MockOscillator[] = []
    gains: MockGainNode[] = []
    resume = vi.fn(() => {
      this.state = 'running'
      return Promise.resolve()
    })

    constructor() {
      instances.push(this)
    }

    createOscillator(): MockOscillator {
      const osc: MockOscillator = {
        type: 'sine',
        frequency: {
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      }
      this.oscillators.push(osc)
      return osc
    }

    createGain(): MockGainNode {
      const gain: MockGainNode = {
        gain: {
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
      }
      this.gains.push(gain)
      return gain
    }
  }

  return { MockAudioContext, instances }
}

describe('classifyMoveSound', () => {
  it('prioritizes gameEnd over check, promote, castle, and capture', () => {
    expect(
      classifyMoveSound(
        { captured: 'q', promotion: 'q', san: 'exd8=Q#', flags: 'cp' },
        { inCheck: true, isGameOver: true },
      ),
    ).toBe('gameEnd')
  })

  it('prioritizes check over promote, castle, and capture', () => {
    expect(
      classifyMoveSound(
        { captured: 'r', promotion: 'q', san: 'e8=Q+', flags: 'cp' },
        { inCheck: false, isGameOver: false },
      ),
    ).toBe('check')

    expect(
      classifyMoveSound({ san: 'Qh5#' }, { isGameOver: false }),
    ).toBe('check')

    expect(
      classifyMoveSound({ san: 'O-O' }, { inCheck: true }),
    ).toBe('check')
  })

  it('prioritizes promote over capture', () => {
    expect(
      classifyMoveSound({ captured: 'r', promotion: 'q', san: 'exd8=Q' }),
    ).toBe('promote')
    expect(classifyMoveSound({ san: 'a8=R' })).toBe('promote')
  })

  it('classifies castling from flags or SAN', () => {
    expect(classifyMoveSound({ flags: 'k' })).toBe('castle')
    expect(classifyMoveSound({ flags: 'q' })).toBe('castle')
    expect(classifyMoveSound({ san: 'O-O' })).toBe('castle')
    expect(classifyMoveSound({ san: 'O-O-O' })).toBe('castle')
  })

  it('classifies capture from captured piece or SAN x', () => {
    expect(classifyMoveSound({ captured: 'p', san: 'exd5' })).toBe('capture')
    expect(classifyMoveSound({ san: 'Nxf3' })).toBe('capture')
  })

  it('defaults to move for ordinary quiet moves', () => {
    expect(classifyMoveSound({ san: 'e4', flags: 'b' })).toBe('move')
    expect(classifyMoveSound({})).toBe('move')
  })
})

describe('playSound', () => {
  beforeEach(() => {
    resetAudioContextForTests()
  })

  afterEach(() => {
    resetAudioContextForTests()
    vi.unstubAllGlobals()
  })

  it('synthesizes Web Audio oscillators with peak gain <= 0.18 for every SoundType', () => {
    const { MockAudioContext, instances } = createMockAudioContextClass()
    vi.stubGlobal('AudioContext', MockAudioContext)

    const allTypes: SoundType[] = [
      'move',
      'capture',
      'castle',
      'check',
      'promote',
      'gameEnd',
      'wrong',
    ]

    let prevOscCount = 0
    for (const type of allTypes) {
      playSound(type)
      expect(instances).toHaveLength(1)
      const ctx = instances[0]
      expect(ctx.oscillators.length).toBeGreaterThan(prevOscCount)

      const newOscs = ctx.oscillators.slice(prevOscCount)
      const newGains = ctx.gains.slice(prevOscCount)
      for (const osc of newOscs) {
        expect(osc.connect).toHaveBeenCalled()
        expect(osc.start).toHaveBeenCalled()
        expect(osc.stop).toHaveBeenCalled()
      }
      for (const g of newGains) {
        expect(g.connect).toHaveBeenCalledWith(ctx.destination)
        for (const call of g.gain.linearRampToValueAtTime.mock.calls) {
          expect(call[0]).toBeLessThanOrEqual(0.18)
        }
        for (const call of g.gain.setValueAtTime.mock.calls) {
          expect(call[0]).toBeLessThanOrEqual(0.18)
        }
      }
      prevOscCount = ctx.oscillators.length
    }
  })

  it('does nothing when enabled is false', () => {
    const { MockAudioContext, instances } = createMockAudioContextClass()
    vi.stubGlobal('AudioContext', MockAudioContext)

    playSound('move', false)
    playSound('capture', false)

    expect(instances).toHaveLength(0)
  })

  it('is a clean no-op when AudioContext and webkitAudioContext are absent', () => {
    vi.stubGlobal('AudioContext', undefined)
    vi.stubGlobal('webkitAudioContext', undefined)

    expect(() => playSound('move', true)).not.toThrow()
    expect(() => playSound('gameEnd', true)).not.toThrow()
  })

  it('uses webkitAudioContext fallback when AudioContext is unavailable', () => {
    const { MockAudioContext, instances } = createMockAudioContextClass()
    vi.stubGlobal('AudioContext', undefined)
    vi.stubGlobal('webkitAudioContext', MockAudioContext)

    playSound('move', true)

    expect(instances).toHaveLength(1)
    expect(instances[0].oscillators.length).toBeGreaterThan(0)
  })

  it('resumes a suspended AudioContext before scheduling tones', () => {
    const { MockAudioContext, instances } =
      createMockAudioContextClass('suspended')
    vi.stubGlobal('AudioContext', MockAudioContext)

    playSound('check', true)

    expect(instances).toHaveLength(1)
    expect(instances[0].resume).toHaveBeenCalledTimes(1)
    expect(instances[0].oscillators.length).toBeGreaterThan(0)
  })

  it('swallows AudioContext errors gracefully', () => {
    class ThrowingAudioContext {
      constructor() {
        throw new Error('Autoplay blocked')
      }
    }
    vi.stubGlobal('AudioContext', ThrowingAudioContext)

    expect(() => playSound('move', true)).not.toThrow()
  })
})
