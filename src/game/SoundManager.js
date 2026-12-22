import { GAME_CONFIG } from './FruitData.js'

const PENTATONIC_SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25]
const BGM_PATTERN = [0, 2, 4, 5, 4, 2, 1, 3, 2, 4, 6, 5, 4, 2, 3, 1]

export class SoundManager {
  constructor() {
    this.ctx = null
    this.sfxMuted = localStorage.getItem(GAME_CONFIG.storageKeys.sfxMuted) === 'true'
    this.musicEnabled = localStorage.getItem(GAME_CONFIG.storageKeys.musicEnabled) !== 'false'
    this.lastImpactTime = 0

    this.bgmTimer = null
    this.bgmStep = 0
    this.isPaused = false
    this.isGameOver = false
    this.hasUserInteracted = false
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      if (!AudioCtx) return null
      this.ctx = new AudioCtx()
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  unlock() {
    this.hasUserInteracted = true
    this.ensureContext()
    this.syncMusicLoop()
  }

  setPaused(paused) {
    this.isPaused = paused
    this.syncMusicLoop()
  }

  setGameOver(gameOver) {
    this.isGameOver = gameOver
    this.syncMusicLoop()
  }

  toggleMute() {
    this.sfxMuted = !this.sfxMuted
    localStorage.setItem(GAME_CONFIG.storageKeys.sfxMuted, String(this.sfxMuted))
    this.syncMusicLoop()
    return this.sfxMuted
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled
    localStorage.setItem(GAME_CONFIG.storageKeys.musicEnabled, String(this.musicEnabled))
    if (this.musicEnabled) {
      this.hasUserInteracted = true
      this.ensureContext()
    }
    this.syncMusicLoop()
    return this.musicEnabled
  }

  syncMusicLoop() {
    const shouldPlay =
      this.hasUserInteracted &&
      !this.sfxMuted &&
      this.musicEnabled &&
      !this.isPaused &&
      !this.isGameOver

    if (shouldPlay && !this.bgmTimer) {
      this.bgmTimer = window.setInterval(() => {
        this.playBgmNote()
      }, 430)
    } else if (!shouldPlay && this.bgmTimer) {
      clearInterval(this.bgmTimer)
      this.bgmTimer = null
    }
  }

  playTone({ freq, endFreq = null, type = 'sine', volume = 0.12, duration = 0.15, delay = 0 }) {
    if (this.sfxMuted) return
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = type
    osc.frequency.setValueAtTime(freq, now)
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration)
    }

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(volume, now + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.start(now)
    osc.stop(now + duration + 0.02)
  }

  playBgmNote() {
    if (this.sfxMuted || !this.musicEnabled || this.isPaused || this.isGameOver) return
    const ctx = this.ensureContext()
    if (!ctx || ctx.state !== 'running') return

    const idx = BGM_PATTERN[this.bgmStep % BGM_PATTERN.length]
    const freq = PENTATONIC_SCALE[idx]
    this.bgmStep = (this.bgmStep + 1) % BGM_PATTERN.length

    this.playTone({
      freq,
      type: 'triangle',
      volume: 0.028,
      duration: 0.34,
    })

    if (this.bgmStep % 4 === 1) {
      this.playTone({
        freq: freq * 0.5,
        type: 'sine',
        volume: 0.024,
        duration: 0.45,
      })
    }
  }

  playDrop() {
    this.unlock()
    this.playTone({
      freq: 380,
      endFreq: 210,
      type: 'sine',
      volume: 0.11,
      duration: 0.12,
    })
  }

  playImpact(speed) {
    if (this.sfxMuted || !this.hasUserInteracted) return
    const now = performance.now()
    if (now - this.lastImpactTime < 75) return
    this.lastImpactTime = now

    const normalized = Math.min(1, Math.max(0.15, (speed - 1.2) / 10))
    this.playTone({
      freq: 140 + normalized * 60,
      endFreq: 75,
      type: 'triangle',
      volume: 0.055 * normalized,
      duration: 0.075,
    })
  }

  playMerge(newLevel) {
    const baseFreq = PENTATONIC_SCALE[newLevel % PENTATONIC_SCALE.length] * (newLevel >= 7 ? 1.0 : 1.25)
    this.playTone({
      freq: baseFreq,
      endFreq: baseFreq * 1.15,
      type: 'sine',
      volume: 0.14,
      duration: 0.18,
    })
    this.playTone({
      freq: baseFreq * 1.5,
      type: 'triangle',
      volume: 0.09,
      duration: 0.22,
      delay: 0.045,
    })

    // Extra celebration sparkle when reaching Watermelon!
    if (newLevel === 10) {
      [523.25, 659.25, 783.99, 1046.5].forEach((note, idx) => {
        this.playTone({
          freq: note,
          type: 'triangle',
          volume: 0.13,
          duration: 0.35,
          delay: 0.08 * idx,
        })
      })
    }
  }

  playGameOver() {
    const notes = [392.0, 349.23, 311.13, 261.63]
    notes.forEach((freq, idx) => {
      this.playTone({
        freq,
        type: 'triangle',
        volume: 0.11,
        duration: 0.28,
        delay: idx * 0.14,
      })
    })
  }
}
