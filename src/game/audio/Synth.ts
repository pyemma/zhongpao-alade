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
  musicVolume = 0.55
  musicMuted = false
  musicScene: MusicScene = 'town'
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
    this.startMusic()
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
  // ===== 背景音乐：受 DNF 极昼氛围启发的原创循环曲（非原曲旋律）=====
  // 风格依据：极昼 BGM 以电吉他贯穿、冰雪世界中的燃曲、开头即高亢振奋著称。
  // 本曲原创：D 小调 152BPM、16 小节无缝循环（i-VI-III-VII / i-VI-iv-V），
  // 同一循环分层混音——城镇钢琴/八音盒+弦乐垫，战斗加失真电吉他主音+鼓+贝斯，
  // Boss 鼓点加密+高八度和声；切场景只淡入淡出图层增益，不重启循环。
  private musicGain: GainNode | null = null
  private layers: Record<string, GainNode> = {}
  private delaySend: GainNode | null = null
  private musicTimer: number | null = null
  private nextStepAt = 0
  private step = 0
  private scheduledNotes = 0
  private static BPM = 152
  private static STEPS = 256 // 16 bars x 16 steps
  // 每小节和弦：[贝斯根音 midi, 和弦音 midi x3]
  private static CHORDS: [number, number[]][] = [
    [38, [62, 65, 69]], [34, [58, 62, 65]], [41, [60, 65, 69]], [36, [60, 64, 67]],
    [38, [62, 65, 69]], [34, [58, 62, 65]], [43, [55, 58, 62]], [33, [57, 61, 64]],
    [38, [62, 65, 69]], [34, [58, 62, 65]], [41, [60, 65, 69]], [36, [60, 64, 67]],
    [38, [62, 65, 69]], [43, [55, 58, 62]], [33, [57, 61, 64]], [38, [62, 65, 69]],
  ]
  // 原创主旋律：每小节 [起始步, midi, 长度步]
  private static MELODY: [number, number, number][][] = [
    [[0, 74, 3], [4, 77, 2], [6, 81, 6], [12, 79, 2], [14, 77, 2]],
    [[0, 74, 6], [6, 70, 2], [8, 74, 4], [12, 77, 4]],
    [[0, 77, 3], [4, 76, 2], [6, 74, 2], [8, 72, 4], [12, 69, 4]],
    [[0, 72, 6], [8, 76, 2], [10, 79, 2], [12, 76, 4]],
    [[0, 81, 6], [6, 79, 2], [8, 77, 2], [10, 74, 2], [12, 77, 4]],
    [[0, 82, 6], [8, 81, 2], [10, 79, 2], [12, 77, 4]],
    [[0, 79, 4], [4, 74, 2], [6, 70, 2], [8, 74, 4], [12, 79, 4]],
    [[0, 76, 4], [4, 73, 2], [6, 69, 2], [8, 73, 8]],
    [[0, 86, 3], [4, 84, 2], [6, 81, 6], [12, 84, 2], [14, 86, 2]],
    [[0, 82, 6], [8, 81, 2], [10, 79, 2], [12, 77, 4]],
    [[0, 81, 3], [4, 79, 2], [6, 77, 2], [8, 76, 2], [10, 74, 2], [12, 72, 4]],
    [[0, 76, 6], [8, 79, 2], [10, 84, 2], [12, 79, 4]],
    [[0, 81, 4], [4, 77, 2], [6, 74, 2], [8, 77, 2], [10, 81, 2], [12, 86, 4]],
    [[0, 82, 4], [4, 79, 2], [6, 74, 2], [8, 79, 8]],
    [[0, 81, 4], [4, 76, 2], [6, 73, 2], [8, 76, 2], [10, 81, 2], [12, 85, 2], [14, 81, 2]],
    [[0, 86, 12], [12, 81, 4]],
  ]
  private static SCENE_GAINS: Record<MusicScene, Record<string, number>> = {
    town: { pad: 0.55, piano: 0.9, guitar: 0, harmony: 0, bass: 0.22, drums: 0, bossDrums: 0, arp: 0.5 },
    battle: { pad: 0.34, piano: 0, guitar: 0.9, harmony: 0, bass: 0.8, drums: 0.9, bossDrums: 0, arp: 0.34 },
    boss: { pad: 0.3, piano: 0, guitar: 1, harmony: 0.45, bass: 0.95, drums: 1, bossDrums: 0.9, arp: 0.42 },
  }

  private static hz(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12)
  }

  private startMusic(): void {
    if (!this.ctx || !this.master || this.musicTimer !== null) return
    const ctx = this.ctx
    this.musicGain = ctx.createGain()
    this.musicGain.connect(this.master)
    // 空间延迟（冰原回声）
    const delay = ctx.createDelay(1)
    delay.delayTime.value = (60 / Synth.BPM) * 0.75
    const fb = ctx.createGain(); fb.gain.value = 0.32
    const wet = ctx.createGain(); wet.gain.value = 0.16
    this.delaySend = ctx.createGain(); this.delaySend.gain.value = 1
    this.delaySend.connect(delay); delay.connect(fb); fb.connect(delay)
    delay.connect(wet); wet.connect(this.musicGain)
    for (const name of Object.keys(Synth.SCENE_GAINS.town)) {
      const g = ctx.createGain()
      g.gain.value = 0
      if (name === 'guitar' || name === 'harmony') {
        // 失真电吉他母线
        const shaper = ctx.createWaveShaper()
        const curve = new Float32Array(256)
        for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(2.6 * x) }
        shaper.curve = curve
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400
        g.connect(shaper); shaper.connect(lp); lp.connect(this.musicGain)
      } else {
        g.connect(this.musicGain)
      }
      this.layers[name] = g
    }
    this.applyMusic(0.01)
    this.nextStepAt = ctx.currentTime + 0.06
    this.step = 0
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 25)
  }

  /** 场景切换：图层增益淡入淡出，循环不中断 */
  setMusicScene(scene: MusicScene): void {
    if (scene === this.musicScene && this.musicTimer !== null) return
    this.musicScene = scene
    this.applyMusic(0.9)
  }

  applyMusic(fade = 0.15): void {
    if (!this.ctx || !this.musicGain) return
    const t = this.ctx.currentTime
    const vol = this.musicMuted ? 0 : Math.max(0, Math.min(1, this.musicVolume)) ** 1.35 * 0.62
    this.musicGain.gain.setTargetAtTime(vol, t, fade / 3)
    const gains = Synth.SCENE_GAINS[this.musicScene]
    for (const [name, g] of Object.entries(this.layers)) {
      g.gain.setTargetAtTime(gains[name] ?? 0, t, fade / 3)
    }
  }

  bgmState(): { playing: boolean; scene: MusicScene; ctxState: string; bar: number; step: number; scheduledNotes: number; musicMuted: boolean; musicVolume: number } {
    return {
      playing: this.musicTimer !== null && this.ctx?.state === 'running',
      scene: this.musicScene,
      ctxState: this.ctx?.state ?? 'none',
      bar: Math.floor(this.step / 16) % 16,
      step: this.step,
      scheduledNotes: this.scheduledNotes,
      musicMuted: this.musicMuted,
      musicVolume: this.musicVolume,
    }
  }

  private scheduleMusic(): void {
    if (!this.ctx) return
    const stepDur = 60 / Synth.BPM / 4
    while (this.nextStepAt < this.ctx.currentTime + 0.14) {
      this.scheduleStep(this.step, this.nextStepAt, stepDur)
      this.nextStepAt += stepDur
      this.step = (this.step + 1) % Synth.STEPS
    }
  }

  private note(layer: string, midi: number, at: number, dur: number, type: OscillatorType, peak: number, opts: { attack?: number; detune?: number; echo?: boolean; vibrato?: boolean } = {}): void {
    if (!this.ctx) return
    const dest = this.layers[layer]
    if (!dest) return
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.value = Synth.hz(midi)
    if (opts.detune) osc.detune.value = opts.detune
    const g = ctx.createGain()
    const atk = opts.attack ?? 0.008
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(peak, at + atk)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.55), at + Math.min(dur, atk + 0.12))
    g.gain.setValueAtTime(Math.max(0.0001, peak * 0.55), Math.max(at + atk + 0.12, at + dur - 0.05))
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    osc.connect(g); g.connect(dest)
    if (opts.echo && this.delaySend) g.connect(this.delaySend)
    if (opts.vibrato && dur > 0.35) {
      const lfo = ctx.createOscillator(); lfo.frequency.value = 5.4
      const lfoG = ctx.createGain(); lfoG.gain.value = 0
      lfoG.gain.setValueAtTime(0, at + 0.18)
      lfoG.gain.linearRampToValueAtTime(9, at + 0.45)
      lfo.connect(lfoG); lfoG.connect(osc.detune)
      lfo.start(at); lfo.stop(at + dur + 0.05)
    }
    osc.start(at); osc.stop(at + dur + 0.05)
    this.scheduledNotes++
  }

  private drum(layer: string, kind: 'kick' | 'snare' | 'hat' | 'crash', at: number, peak: number): void {
    if (!this.ctx || !this.noise) return
    const dest = this.layers[layer]
    if (!dest) return
    const ctx = this.ctx
    if (kind === 'kick') {
      const osc = ctx.createOscillator(); osc.type = 'sine'
      osc.frequency.setValueAtTime(150, at)
      osc.frequency.exponentialRampToValueAtTime(44, at + 0.11)
      const g = ctx.createGain()
      g.gain.setValueAtTime(peak, at)
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16)
      osc.connect(g); g.connect(dest); osc.start(at); osc.stop(at + 0.2)
    } else {
      const src = ctx.createBufferSource(); src.buffer = this.noise
      src.playbackRate.value = 0.9 + Math.random() * 0.2
      const f = ctx.createBiquadFilter()
      f.type = kind === 'snare' ? 'bandpass' : 'highpass'
      f.frequency.value = kind === 'snare' ? 1900 : 8200
      const dur = kind === 'crash' ? 0.9 : kind === 'snare' ? 0.13 : 0.045
      const g = ctx.createGain()
      g.gain.setValueAtTime(peak, at)
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
      src.connect(f); f.connect(g); g.connect(dest)
      src.start(at); src.stop(at + dur + 0.05)
    }
    this.scheduledNotes++
  }

  private scheduleStep(step: number, at: number, stepDur: number): void {
    const bar = Math.floor(step / 16)
    const s = step % 16
    const [root, chord] = Synth.CHORDS[bar]
    // 弦乐垫：整小节和弦
    if (s === 0) {
      for (const m of chord) {
        this.note('pad', m, at, stepDur * 16.5, 'sawtooth', 0.028, { attack: 0.35, detune: -6 })
        this.note('pad', m, at, stepDur * 16.5, 'sawtooth', 0.028, { attack: 0.35, detune: 6 })
      }
      this.note('pad', root + 12, at, stepDur * 16.5, 'triangle', 0.05, { attack: 0.3 })
    }
    // 主旋律：城镇钢琴/八音盒，战斗电吉他，Boss 高八度和声
    for (const [off, midi, len] of Synth.MELODY[bar]) {
      if (off !== s) continue
      const dur = stepDur * len
      this.note('piano', midi, at, Math.max(dur, 0.5), 'triangle', 0.16, { echo: true })
      this.note('piano', midi + 12, at, Math.max(dur * 0.7, 0.3), 'sine', 0.045, { echo: true })
      this.note('guitar', midi, at, dur * 0.96, 'sawtooth', 0.11, { echo: true, vibrato: true })
      this.note('guitar', midi, at, dur * 0.96, 'square', 0.05, { detune: 4, vibrato: true })
      this.note('harmony', midi + 12, at, dur * 0.96, 'sawtooth', 0.07, { echo: true, vibrato: true })
    }
    // 冰晶琶音（八分音符，和弦音高八度轮转）
    if (s % 2 === 0) {
      const seq = [0, 1, 2, 1, 0, 2, 1, 2]
      this.note('arp', chord[seq[s / 2]] + 12, at, stepDur * 2.4, 'sine', 0.05, { echo: true })
    }
    // 贝斯：八分音符根音/五度/八度疾走
    if (s % 2 === 0) {
      const pat = [0, 0, 12, 0, 0, 7, 12, 7]
      this.note('bass', root + pat[s / 2], at, stepDur * 1.8, 'square', 0.085)
      this.note('bass', root + pat[s / 2], at, stepDur * 1.8, 'sine', 0.11)
    }
    // 鼓组
    if (s === 0 || s === 8) this.drum('drums', 'kick', at, 0.5)
    if (s === 10) this.drum('drums', 'kick', at, 0.38)
    if (s === 4 || s === 12) this.drum('drums', 'snare', at, 0.3)
    if (s % 2 === 0) this.drum('drums', 'hat', at, s % 4 === 2 ? 0.11 : 0.07)
    if (step === 0) this.drum('drums', 'crash', at, 0.16)
    // Boss 加密层：双踩+十六分踩镲+军鼓加花
    if (s === 6 || s === 14) this.drum('bossDrums', 'kick', at, 0.42)
    if (s % 2 === 1) this.drum('bossDrums', 'hat', at, 0.06)
    if (bar % 4 === 3 && s >= 12) this.drum('bossDrums', 'snare', at, 0.16 + (s - 12) * 0.05)
  }

}

export type MusicScene = 'town' | 'battle' | 'boss'

export const audio = new Synth()
