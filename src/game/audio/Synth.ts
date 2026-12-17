import { assets } from '../assets/AssetRegistry'

/**
 * Retro Web Audio synthesizer.
 * If AssetRegistry has a buffer under the same key, that file plays instead.
 */
export class Synth {
  ctx: AudioContext | null = null
  private master: GainNode | null = null
  private noise: AudioBuffer | null = null
  private chargeOsc: OscillatorNode | null = null
  private chargeGain: GainNode | null = null
  private flameGain: GainNode | null = null
  private flameSrc: AudioBufferSourceNode | null = null
  volume = 0.7
  muted = false
  ready = false
  private voices = 0

  unlock(): void {
    if (this.ready) {
      if (this.ctx?.state === 'suspended') void this.ctx.resume()
      return
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const master = ctx.createGain()
    master.connect(ctx.destination)
    const len = ctx.sampleRate
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    this.ctx = ctx
    this.master = master
    this.noise = buf
    this.ready = true
    this.apply()
    if (ctx.state === 'suspended') void ctx.resume()
  }

  apply(): void {
    if (!this.master || !this.ctx) return
    const val = this.muted ? 0 : Math.max(0, Math.min(1, this.volume)) ** 1.35
    this.master.gain.setTargetAtTime(val, this.ctx.currentTime, 0.015)
  }

  private bank(key: string): boolean {
    if (!this.ctx || !this.master) return false
    const buf = assets.getAudio(key)
    if (!buf) return false
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    src.connect(this.master)
    src.start()
    return true
  }

  private tone(freq: number, dur: number, type: OscillatorType, peak: number, freq2?: number, delay = 0): void {
    if (!this.ctx || !this.master || this.voices > 28) return
    const t0 = this.ctx.currentTime + delay
    const osc = this.ctx.createOscillator()
    const g = this.ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t0)
    if (freq2) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq2), t0 + dur)
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    osc.connect(g)
    g.connect(this.master)
    osc.start(t0)
    osc.stop(t0 + dur + 0.02)
    this.voices++
    window.setTimeout(() => {
      this.voices = Math.max(0, this.voices - 1)
    }, (delay + dur) * 1000 + 40)
  }

  private burst(dur: number, peak: number, freq: number, type: BiquadFilterType = 'bandpass', delay = 0): void {
    if (!this.ctx || !this.master || !this.noise || this.voices > 28) return
    const t0 = this.ctx.currentTime + delay
    const src = this.ctx.createBufferSource()
    src.buffer = this.noise
    const filter = this.ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.setValueAtTime(freq, t0)
    filter.Q.value = 0.7
    const g = this.ctx.createGain()
    g.gain.setValueAtTime(peak, t0)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    src.connect(filter)
    filter.connect(g)
    g.connect(this.master)
    src.start(t0)
    src.stop(t0 + dur + 0.02)
    this.voices++
    window.setTimeout(() => {
      this.voices = Math.max(0, this.voices - 1)
    }, (delay + dur) * 1000 + 40)
  }

  ui(): void {
    if (this.bank('ui')) return
    this.tone(720, 0.04, 'square', 0.06)
  }

  deny(): void {
    if (this.bank('deny')) return
    this.tone(140, 0.09, 'square', 0.07, 90)
  }

  gun(): void {
    if (this.bank('gun')) return
    this.burst(0.07, 0.18, 1600 + Math.random() * 500)
    this.tone(180 + Math.random() * 40, 0.06, 'square', 0.05, 70)
  }

  gunHeavy(): void {
    if (this.bank('gunHeavy')) return
    this.burst(0.12, 0.26, 700)
    this.tone(90, 0.12, 'sawtooth', 0.08, 45)
  }

  gatling(): void {
    if (this.bank('gatling')) return
    this.burst(0.03, 0.1, 2100 + Math.random() * 400)
  }

  kick(): void {
    if (this.bank('kick')) return
    this.tone(210, 0.12, 'sine', 0.16, 60)
    this.burst(0.08, 0.12, 400, 'lowpass')
  }

  jump(): void {
    if (this.bank('jump')) return
    this.tone(280, 0.08, 'square', 0.04, 520)
  }

  dash(): void {
    if (this.bank('dash')) return
    this.burst(0.1, 0.1, 900, 'highpass')
  }

  hit(): void {
    if (this.bank('hit')) return
    this.burst(0.05, 0.14, 1200)
  }

  hurt(): void {
    if (this.bank('hurt')) return
    this.tone(240, 0.14, 'square', 0.08, 80)
  }

  die(): void {
    if (this.bank('die')) return
    this.tone(180, 0.4, 'sawtooth', 0.1, 40)
  }

  explosion(big = false): void {
    if (this.bank(big ? 'nuke' : 'explosion')) return
    this.burst(big ? 0.62 : 0.32, big ? 0.4 : 0.24, big ? 240 : 420, 'lowpass')
    this.tone(big ? 70 : 110, big ? 0.5 : 0.22, 'sine', big ? 0.22 : 0.1, 36)
  }

  grenade(): void {
    if (this.bank('grenade')) return
    this.tone(240, 0.08, 'square', 0.06, 140)
  }

  setCharge(on: boolean, ratio: number): void {
    if (!this.ready || !this.ctx || !this.master) return
    if (this.bank('charge') && on) return
    if (on) {
      if (!this.chargeOsc) {
        const osc = this.ctx.createOscillator()
        const g = this.ctx.createGain()
        osc.type = 'sawtooth'
        osc.frequency.value = 180
        g.gain.value = 0.04
        osc.connect(g)
        g.connect(this.master)
        osc.start()
        this.chargeOsc = osc
        this.chargeGain = g
      }
      this.chargeOsc.frequency.setTargetAtTime(160 + ratio * 740, this.ctx.currentTime, 0.04)
    } else if (this.chargeOsc) {
      const osc = this.chargeOsc
      const g = this.chargeGain
      this.chargeOsc = null
      this.chargeGain = null
      if (g) g.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.03)
      window.setTimeout(() => {
        try {
          osc.stop()
        } catch {
          /* already stopped */
        }
      }, 80)
    }
  }

  laser(ratio: number): void {
    if (this.bank('laser')) return
    this.setCharge(false, 0)
    this.burst(0.18 + ratio * 0.16, 0.22 + ratio * 0.12, 1800, 'highpass')
    this.tone(880 + ratio * 400, 0.22, 'sawtooth', 0.08, 90)
  }

  setFlame(on: boolean): void {
    if (!this.ready || !this.ctx || !this.master || !this.noise) return
    if (on && !this.flameSrc) {
      const src = this.ctx.createBufferSource()
      src.buffer = this.noise
      src.loop = true
      const filter = this.ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = 800
      const g = this.ctx.createGain()
      g.gain.value = 0.045
      src.connect(filter)
      filter.connect(g)
      g.connect(this.master)
      src.start()
      this.flameSrc = src
      this.flameGain = g
    } else if (!on && this.flameSrc) {
      const src = this.flameSrc
      const g = this.flameGain
      this.flameSrc = null
      this.flameGain = null
      if (g) g.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05)
      window.setTimeout(() => {
        try {
          src.stop()
        } catch {
          /* already stopped */
        }
      }, 90)
    }
  }

  nuke(): void {
    this.explosion(true)
    this.tone(50, 0.7, 'sine', 0.2, 28)
  }

  spark(): void {
    if (this.bank('spark')) return
    this.tone(1400, 0.06, 'square', 0.05, 600)
    this.burst(0.05, 0.08, 3000, 'highpass')
  }

  epic(): void {
    if (this.bank('epic')) return
    const notes = [523.25, 659.25, 783.99, 1046.5, 1567.98]
    notes.forEach((f, i) => {
      this.tone(f, 0.32, 'triangle', 0.14, undefined, i * 0.085)
      this.tone(f * 2, 0.16, 'sine', 0.04, undefined, i * 0.085)
    })
  }

  unique(): void {
    if (this.bank('unique')) return
    this.tone(660, 0.12, 'triangle', 0.08)
    this.tone(880, 0.16, 'triangle', 0.07, undefined, 0.08)
  }

  pickup(): void {
    if (this.bank('pickup')) return
    this.tone(880, 0.06, 'square', 0.05, 1200)
  }

  level(): void {
    if (this.bank('level')) return
    ;[523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, 'square', 0.07, undefined, i * 0.07))
  }

  buff(): void {
    if (this.bank('buff')) return
    this.tone(440, 0.2, 'triangle', 0.08, 880)
  }

  fanfare(): void {
    if (this.bank('fanfare')) return
    ;[392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.09, undefined, i * 0.09))
  }

  room(): void {
    if (this.bank('room')) return
    this.tone(523, 0.12, 'square', 0.05)
    this.tone(784, 0.16, 'square', 0.05, undefined, 0.08)
  }

  break(): void {
    if (this.bank('break')) return
    this.burst(0.2, 0.2, 300, 'lowpass')
    this.tone(200, 0.2, 'sawtooth', 0.08, 70)
  }

  warn(): void {
    if (this.bank('warn')) return
    this.tone(640, 0.05, 'square', 0.04)
  }

  awaken(): void {
    if (this.bank('awaken')) return
    this.tone(220, 0.35, 'sawtooth', 0.08, 880)
    this.burst(0.3, 0.12, 500, 'lowpass')
  }
}

export const audio = new Synth()
