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
  // 本地自定义 BGM：只从 public/assets/local-bgm.* 读取，该文件被
  // .gitignore 忽略，不进仓库。探测/加载失败时回退下面的合成曲。
  private bgmSource: 'pending' | 'local' | 'synth' = 'pending'
  private bgmProbeStarted = false
  private localAudio: HTMLAudioElement | null = null
  private localSrc: string | null = null
  private localPlayPending = false
  private localFadeTimer: number | null = null
  private localTargetVolume = 0
  private static LOCAL_BGM_EXTS = ['wav', 'mp3', 'ogg'] as const
  private static LOCAL_SCENE_GAINS: Record<MusicScene, number> = {
    town: 0.72,
    battle: 0.9,
    boss: 1,
  }

  unlock(): void {
    if (this.ready) {
      if (this.ctx?.state === 'suspended') void this.ctx.resume()
      // 异步探测可能错过首次手势的自动播放窗口；后续点击/按键在这里重试。
      if (this.bgmSource === 'local') this.playLocalBgm()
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
    void this.startBgm()
    if (ctx.state === 'suspended') void ctx.resume()
  }

  apply(): void {
    if (this.master && this.ctx) {
      const val = this.muted ? 0 : Math.max(0, Math.min(1, this.volume)) ** 1.35
      this.master.gain.setTargetAtTime(val, this.ctx.currentTime, 0.015)
    }
    this.applyLocalGain(0.08)
  }

  private setBgmSource(source: 'local' | 'synth'): void {
    this.bgmSource = source
    window.dispatchEvent(new CustomEvent('zhongpao-bgm-source', { detail: source }))
  }

  private async startBgm(): Promise<void> {
    if (this.bgmProbeStarted) return
    this.bgmProbeStarted = true
    const base = import.meta.env.BASE_URL || '/'
    const prefix = `${base.endsWith('/') ? base : `${base}/`}assets/local-bgm`
    for (const ext of Synth.LOCAL_BGM_EXTS) {
      const url = `${prefix}.${ext}`
      const el = await this.probeLocalBgm(url)
      if (!el) continue
      this.localAudio = el
      this.localSrc = url
      el.addEventListener('error', () => {
        if (this.localAudio !== el || this.bgmSource !== 'local') return
        this.localAudio = null
        this.localSrc = null
        this.localPlayPending = false
        this.setBgmSource('synth')
        this.startMusic()
      })
      this.setBgmSource('local')
      this.playLocalBgm()
      return
    }
    this.setBgmSource('synth')
    this.startMusic()
  }

  private async probeLocalBgm(url: string): Promise<HTMLAudioElement | null> {
    try {
      const res = await fetch(url, {
        method: 'GET',
        cache: 'no-store',
        headers: { Range: 'bytes=0-0' },
      })
      const contentType = (res.headers.get('content-type') ?? '').split(';', 1)[0].trim().toLowerCase()
      const responseLength = Number(res.headers.get('content-length') ?? '0')
      // Range 探测通常只回 1 字节，SPA fallback 的 index.html 也很小；
      // 完整消费可避免浏览器把探测请求记为 aborted。服务器若忽略 Range
      // 返回整个大文件，则取消 body，交给 audio 元素流式加载。
      if (!Number.isFinite(responseLength) || responseLength <= 65536) {
        await res.arrayBuffer().catch(() => undefined)
      } else {
        await res.body?.cancel().catch(() => undefined)
      }
      if (!res.ok) return null
      const audioTypes = new Set([
        'audio/wav',
        'audio/x-wav',
        'audio/wave',
        'audio/mpeg',
        'audio/mp3',
        'audio/ogg',
        'application/ogg',
      ])
      // Vite SPA fallback 会对不存在的路径返回 text/html 200，不能误判为音频。
      if (!audioTypes.has(contentType)) return null
      const length = Number(res.headers.get('content-length') ?? '1')
      if (Number.isFinite(length) && length <= 0) return null
    } catch {
      return null
    }

    const el = new Audio()
    el.loop = true
    el.preload = 'auto'
    el.volume = 0
    el.src = url
    const playable = await new Promise<boolean>((resolve) => {
      let settled = false
      const done = (ok: boolean) => {
        if (settled) return
        settled = true
        window.clearTimeout(timer)
        el.removeEventListener('canplay', onCanPlay)
        el.removeEventListener('error', onError)
        resolve(ok)
      }
      const onCanPlay = () => done(true)
      const onError = () => done(false)
      const timer = window.setTimeout(() => done(el.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA), 5000)
      el.addEventListener('canplay', onCanPlay)
      el.addEventListener('error', onError)
      el.load()
      if (el.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) done(true)
    })
    if (!playable) {
      el.removeAttribute('src')
      el.load()
      return null
    }
    return el
  }

  private localEffectiveVolume(): number {
    if (this.muted || this.musicMuted) return 0
    const master = Math.max(0, Math.min(1, this.volume)) ** 1.35
    const music = Math.max(0, Math.min(1, this.musicVolume)) ** 1.35 * 0.62
    return Math.max(0, Math.min(1, master * music * Synth.LOCAL_SCENE_GAINS[this.musicScene]))
  }

  private applyLocalGain(fade = 0.15): void {
    const el = this.localAudio
    if (!el) return
    const target = this.localEffectiveVolume()
    this.localTargetVolume = target
    if (this.localFadeTimer !== null) {
      window.clearInterval(this.localFadeTimer)
      this.localFadeTimer = null
    }
    if (fade <= 0.01 || Math.abs(el.volume - target) < 0.001) {
      el.volume = target
      return
    }
    const startedAt = performance.now()
    const from = el.volume
    this.localFadeTimer = window.setInterval(() => {
      const ratio = Math.min(1, (performance.now() - startedAt) / (fade * 1000))
      el.volume = from + (target - from) * ratio
      if (ratio >= 1 && this.localFadeTimer !== null) {
        window.clearInterval(this.localFadeTimer)
        this.localFadeTimer = null
      }
    }, 30)
  }

  private playLocalBgm(): void {
    const el = this.localAudio
    if (!el) return
    this.applyLocalGain(0.35)
    if (!el.paused) {
      this.localPlayPending = false
      return
    }
    void el.play().then(
      () => {
        this.localPlayPending = false
      },
      () => {
        this.localPlayPending = true
      },
    )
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
  // ===== 背景音乐：受 DNF 极昼氛围启发的原创循环曲（非原曲旋律/音频）=====
  // 风格依据：极昼约 165BPM、4/4，失真主音吉他开头即高亢长鸣+推弦，中段
  // 音区明显低下（低音区闷扫/下行句法），之后再起；背景鼓点是核心驱动
  // （底鼓切分、军鼓反拍、踩镲密度、段尾加花）。本曲原创：E 小调 165BPM、
  // 32 小节无缝循环，高-低-高弧线——A 高亢(0-7) → B 低沉(8-15，主音降约
  // 一个八度、半拍军鼓+嗵鼓) → 爬升(16-19，军鼓滚奏渐强) → A' 再高亢
  // (20-27) → 转折下行(28-31) 回 A。同一循环分层混音——城镇钢琴/八音盒
  // +弦乐垫，战斗完整呈现弧线，Boss 鼓点加密+高八度和声（低段不加）；
  // 切场景只淡入淡出图层增益，不重启循环。
  private musicGain: GainNode | null = null
  private layers: Record<string, GainNode> = {}
  private delaySend: GainNode | null = null
  private reverbSend: GainNode | null = null
  // 每图层独立的延迟/混响发送增益，随场景增益同步——否则发送会绕过图层
  // 增益，城镇里也能听到战斗吉他的回声尾巴
  private layerSends: Record<string, { delay: GainNode; reverb: GainNode }> = {}
  // 贝斯侧链避让增益（底鼓触发时短暂压低，给底鼓让出低频瞬态）
  private bassDuck: GainNode | null = null
  // 当前未衰减完的开镲（闭镲踩下时 choke 截断，模拟真实踩镲开闭）
  private openHat: Record<string, GainNode[]> = {}
  // 当前调度步所属场景（离线渲染逐段传入，实时用 musicScene）：侧链触发用
  private stepScene: MusicScene = 'town'
  private musicTimer: number | null = null
  private nextStepAt = 0
  private step = 0
  private scheduledNotes = 0
  private static BPM = 165
  private static STEPS = 512 // 32 bars x 16 steps
  // 每小节和弦：[贝斯根音 midi, 和弦音 midi x3]
  private static CHORDS: [number, number[]][] = [
    // A 高亢段 Em Em C D / Em C Am B
    [40, [64, 67, 71]], [40, [64, 67, 71]], [36, [60, 64, 67]], [38, [62, 66, 69]],
    [40, [64, 67, 71]], [36, [60, 64, 67]], [33, [57, 60, 64]], [35, [59, 63, 66]],
    // B 低沉段 Em Em Am Am / C C B B（和声下沉、停滞感）
    [40, [59, 64, 67]], [40, [59, 64, 67]], [33, [57, 60, 64]], [33, [57, 60, 64]],
    [36, [55, 60, 64]], [36, [55, 60, 64]], [35, [54, 59, 63]], [35, [54, 59, 63]],
    // 爬升 Am B C D
    [33, [57, 60, 64]], [35, [59, 63, 66]], [36, [60, 64, 67]], [38, [62, 66, 69]],
    // A' 再高亢 Em Em C D / Em C Am B
    [40, [64, 67, 71]], [40, [64, 67, 71]], [36, [60, 64, 67]], [38, [62, 66, 69]],
    [40, [64, 67, 71]], [36, [60, 64, 67]], [33, [57, 60, 64]], [35, [59, 63, 66]],
    // 转折下行 C D Em B → 回 A
    [36, [60, 64, 67]], [38, [62, 66, 69]], [40, [64, 67, 71]], [35, [59, 63, 66]],
  ]
  // 原创主旋律：[起始步, midi, 长度步]，音区弧线即曲式（高→低→爬升→高→下行）
  private static MELODY: [number, number, number][][] = [
    // A 高亢段（midi 74-88）：开头高音长鸣、推弦、快速下行
    [[0, 88, 6], [6, 86, 2], [8, 83, 2], [10, 79, 2], [12, 83, 4]],
    [[0, 86, 8], [8, 83, 2], [10, 81, 2], [12, 79, 2], [14, 76, 2]],
    [[0, 84, 6], [6, 79, 2], [8, 76, 4], [12, 79, 2], [14, 84, 2]],
    [[0, 86, 4], [4, 83, 2], [6, 81, 2], [8, 78, 2], [10, 74, 2], [12, 78, 4]],
    [[0, 76, 1], [1, 79, 1], [2, 83, 1], [3, 88, 5], [8, 86, 2], [10, 83, 2], [12, 79, 2], [14, 83, 2]],
    [[0, 84, 8], [8, 83, 2], [10, 79, 2], [12, 76, 4]],
    [[0, 81, 4], [4, 84, 2], [6, 81, 2], [8, 76, 2], [10, 72, 2], [12, 76, 4]],
    [[0, 78, 4], [4, 75, 2], [6, 71, 2], [8, 75, 2], [10, 78, 2], [12, 83, 4]],
    // B 低沉段（midi 59-76）：降约一个八度、长音下行、句间留白
    [[0, 76, 8], [8, 74, 4], [12, 71, 4]],
    [[0, 72, 6], [6, 71, 2], [8, 67, 8]],
    [[0, 69, 8], [8, 67, 4], [12, 64, 4]],
    [[0, 64, 6], [6, 67, 2], [8, 69, 8]],
    [[0, 72, 8], [8, 71, 4], [12, 67, 4]],
    [[0, 67, 6], [6, 64, 2], [8, 60, 8]],
    [[0, 66, 8], [8, 63, 4], [12, 59, 4]],
    [[0, 62, 4], [4, 63, 4], [8, 66, 4], [12, 71, 4]],
    // 爬升段（69→88）：音区逐小节抬升、密度渐增
    [[0, 69, 4], [4, 72, 4], [8, 76, 4], [12, 79, 4]],
    [[0, 75, 2], [2, 78, 2], [4, 81, 4], [8, 83, 4], [12, 78, 4]],
    [[0, 79, 2], [2, 84, 2], [4, 88, 4], [8, 86, 2], [10, 84, 2], [12, 79, 4]],
    [[0, 81, 1], [1, 83, 1], [2, 86, 1], [3, 88, 5], [8, 86, 2], [10, 83, 2], [12, 86, 4]],
    // A' 再高亢段（变奏、更密）
    [[0, 88, 6], [6, 83, 2], [8, 79, 2], [10, 83, 2], [12, 86, 4]],
    [[0, 84, 4], [4, 88, 4], [8, 86, 2], [10, 84, 2], [12, 79, 4]],
    [[0, 83, 6], [6, 79, 2], [8, 74, 2], [10, 79, 2], [12, 83, 2], [14, 86, 2]],
    [[0, 86, 8], [8, 81, 2], [10, 78, 2], [12, 74, 4]],
    [[0, 88, 1], [1, 86, 1], [2, 83, 1], [3, 79, 1], [4, 76, 4], [8, 79, 2], [10, 83, 2], [12, 88, 4]],
    [[0, 84, 6], [6, 79, 2], [8, 84, 2], [10, 88, 2], [12, 86, 4]],
    [[0, 81, 2], [2, 84, 2], [4, 81, 2], [6, 76, 2], [8, 72, 2], [10, 76, 2], [12, 81, 4]],
    [[0, 83, 4], [4, 78, 2], [6, 75, 2], [8, 78, 2], [10, 83, 2], [12, 87, 4]],
    // 转折下行（84→71）：收束后回 A 高音
    [[0, 84, 6], [6, 79, 2], [8, 76, 4], [12, 79, 4]],
    [[0, 81, 4], [4, 78, 2], [6, 74, 2], [8, 78, 4], [12, 83, 4]],
    [[0, 83, 8], [8, 79, 4], [12, 76, 4]],
    [[0, 75, 2], [2, 78, 2], [4, 83, 2], [6, 87, 2], [8, 83, 8]],
  ]
  private static SCENE_GAINS: Record<MusicScene, Record<string, number>> = {
    town: { pad: 0.5, piano: 0.9, guitar: 0, harmony: 0, rhythm: 0, keys: 0.22, bass: 0.18, drums: 0, bossDrums: 0, arp: 0.45 },
    battle: { pad: 0.3, piano: 0, guitar: 0.95, harmony: 0, rhythm: 0.85, keys: 0.5, bass: 0.85, drums: 1.08, bossDrums: 0, arp: 0.25 },
    boss: { pad: 0.26, piano: 0, guitar: 1, harmony: 0.45, rhythm: 0.95, keys: 0.55, bass: 0.95, drums: 1.12, bossDrums: 0.95, arp: 0.3 },
  }

  private static hz(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12)
  }

  private startMusic(): void {
    if (!this.ctx || !this.master || this.musicTimer !== null || this.bgmSource === 'local') return
    if (this.bgmSource !== 'synth') this.setBgmSource('synth')
    const ctx = this.ctx
    this.musicGain = ctx.createGain()
    // 母带链：胶合压缩（慢起音保留鼓瞬态）→ 补偿增益 → 限制器兜底，
    // 双轨吉他墙+鼓组叠满时不削波、整体更"唱片感"
    const glue = ctx.createDynamicsCompressor()
    glue.threshold.value = -14; glue.ratio.value = 2.5; glue.attack.value = 0.012
    glue.release.value = 0.24; glue.knee.value = 18
    const makeup = ctx.createGain(); makeup.gain.value = 1.18
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -2.5; limiter.ratio.value = 20; limiter.attack.value = 0.002
    limiter.release.value = 0.09; limiter.knee.value = 0
    this.musicGain.connect(glue); glue.connect(makeup); makeup.connect(limiter)
    limiter.connect(this.master)
    // 空间延迟（冰原回声，附点八分）
    const delay = ctx.createDelay(1)
    delay.delayTime.value = (60 / Synth.BPM) * 0.75
    const fb = ctx.createGain(); fb.gain.value = 0.32
    const wet = ctx.createGain(); wet.gain.value = 0.16
    this.delaySend = ctx.createGain(); this.delaySend.gain.value = 1
    this.delaySend.connect(delay); delay.connect(fb); fb.connect(delay)
    delay.connect(wet); wet.connect(this.musicGain)
    // 混响空间：程序生成衰减噪声脉冲响应（1.7s、预延迟 18ms、湿声低通
    // 压暗），给主音吉他真实的房间感，而不是干巴巴贴在鼓前面
    const irLen = Math.floor(ctx.sampleRate * 1.7)
    const ir = ctx.createBuffer(2, irLen, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch)
      for (let i = 0; i < irLen; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 2.6)
    }
    const verb = ctx.createConvolver(); verb.buffer = ir
    const verbLp = ctx.createBiquadFilter(); verbLp.type = 'lowpass'; verbLp.frequency.value = 3400
    const verbWet = ctx.createGain(); verbWet.gain.value = 0.15
    const preDelay = ctx.createDelay(0.1); preDelay.delayTime.value = 0.018
    this.reverbSend = ctx.createGain(); this.reverbSend.gain.value = 1
    this.reverbSend.connect(preDelay); preDelay.connect(verb); verb.connect(verbLp)
    verbLp.connect(verbWet); verbWet.connect(this.musicGain)
    for (const name of Object.keys(Synth.SCENE_GAINS.town)) {
      const g = ctx.createGain()
      g.gain.value = 0
      if (name === 'guitar' || name === 'harmony' || name === 'rhythm') {
        // 电吉他音箱模拟链：前级增益 → 非对称软削波（偏置产生偶次谐波，
        // 接近电子管前级）→ 高通收紧低频 → 中频隆起 → 临场感微抬 →
        // 箱体高频滚降（去锯齿尖刺/嘶声）→ 压缩（延音胶合）→ 后级衰减。
        // 节奏吉他更闷：低通更低、不加临场感，保持闷扫定位。
        const lead = name !== 'rhythm'
        // 两级饱和：第一级软削波（电子管前级）→ 级间高通收紧 → 第二级
        // 非对称硬一点的饱和（后级），比单级 tanh 更有"咬劲"和动态压缩感
        const pre = ctx.createGain(); pre.gain.value = lead ? 2.1 : 1.8
        const mkShaper = (drive: number, bias: number): WaveShaperNode => {
          const sh = ctx.createWaveShaper()
          const curve = new Float32Array(1024)
          const norm = Math.tanh(drive + bias)
          for (let i = 0; i < 1024; i++) {
            const x = i / 512 - 1
            curve[i] = (Math.tanh(drive * x + bias) - Math.tanh(bias)) / norm
          }
          sh.curve = curve
          sh.oversample = '2x'
          return sh
        }
        const shaper = mkShaper(lead ? 1.9 : 2.4, lead ? 0.14 : 0.07)
        const interHp = ctx.createBiquadFilter(); interHp.type = 'highpass'
        interHp.frequency.value = lead ? 130 : 85
        const shaper2 = mkShaper(lead ? 2.6 : 3.2, lead ? 0.2 : 0.1)
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = lead ? 110 : 72
        const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 760; mid.Q.value = 0.8; mid.gain.value = lead ? 3.5 : 2
        const cab = ctx.createBiquadFilter(); cab.type = 'lowpass'; cab.frequency.value = lead ? 5600 : 2300; cab.Q.value = 0.4
        // 噪声门（静态向下扩展曲线）：电平低于门限的尾巴/嘶声被压掉，
        // 闷扫和连奏间隙更干净；门限很低，不吃正常延音
        const gate = ctx.createWaveShaper()
        const gateCurve = new Float32Array(1024)
        for (let i = 0; i < 1024; i++) {
          const x = i / 512 - 1
          const a = Math.abs(x)
          const th = 0.012
          gateCurve[i] = a <= th ? x * (a / th) * 0.25 : Math.sign(x) * (th * 0.25 + (a - th) * 1.01)
        }
        gate.curve = gateCurve
        const post = ctx.createGain(); post.gain.value = lead ? 0.5 : 0.66
        g.connect(pre); pre.connect(shaper); shaper.connect(interHp)
        interHp.connect(shaper2); shaper2.connect(hp); hp.connect(mid)
        if (lead) {
          const presence = ctx.createBiquadFilter(); presence.type = 'peaking'; presence.frequency.value = 3100; presence.Q.value = 1; presence.gain.value = 3.6
          const comp = ctx.createDynamicsCompressor()
          comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18; comp.knee.value = 12
          mid.connect(presence); presence.connect(cab); cab.connect(gate)
          gate.connect(comp); comp.connect(post)
        } else {
          mid.connect(cab); cab.connect(gate); gate.connect(post)
        }
        post.connect(this.musicGain)
      } else {
        // 混音频段分工：pad 让低频给贝斯/底鼓且压暗不抢主音，keys 占
        // 中频戳、arp 只留高频冰晶，鼓组高通去隆隆声；pan 拉开立体声
        // （pad 本体靠双 detune 音符左右分置，见 scheduleStep）
        const eq: [BiquadFilterType, number][] =
          name === 'pad' ? [['highpass', 170], ['lowpass', 2400]] :
          name === 'piano' ? [['highpass', 160]] :
          name === 'keys' ? [['highpass', 480], ['lowpass', 3800]] :
          name === 'arp' ? [['highpass', 1300]] :
          name === 'bass' ? [['lowpass', 950]] :
          [['highpass', 32]] // drums / bossDrums
        let node: AudioNode = g
        for (const [type, freq] of eq) {
          const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq
          node.connect(f); node = f
        }
        const pan = ctx.createStereoPanner()
        pan.pan.value = name === 'keys' ? -0.28 : name === 'arp' ? 0.36 : name === 'piano' ? -0.08 : 0
        node.connect(pan)
        if (name === 'bass') {
          this.bassDuck = ctx.createGain(); this.bassDuck.gain.value = 1
          pan.connect(this.bassDuck); this.bassDuck.connect(this.musicGain)
        } else {
          pan.connect(this.musicGain)
        }
      }
      this.layers[name] = g
      if (name === 'guitar' || name === 'harmony' || name === 'piano' || name === 'drums' || name === 'bossDrums') {
        const dSend = ctx.createGain(); dSend.gain.value = 0
        const rSend = ctx.createGain(); rSend.gain.value = 0
        dSend.connect(this.delaySend); rSend.connect(this.reverbSend)
        this.layerSends[name] = { delay: dSend, reverb: rSend }
      }
    }
    this.applyMusic(0.01)
    this.nextStepAt = ctx.currentTime + 0.06
    this.step = 0
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 25)
  }

  /** 场景切换：合成图层/本地音量淡入淡出，循环不中断、不重启曲目 */
  setMusicScene(scene: MusicScene): void {
    if (scene === this.musicScene && (this.musicTimer !== null || this.localAudio || this.bgmProbeStarted)) return
    this.musicScene = scene
    this.applyMusic(0.9)
  }

  applyMusic(fade = 0.15): void {
    this.applyLocalGain(fade)
    if (!this.ctx || !this.musicGain) return
    const t = this.ctx.currentTime
    const vol = this.musicMuted ? 0 : Math.max(0, Math.min(1, this.musicVolume)) ** 1.35 * 0.62
    this.musicGain.gain.setTargetAtTime(vol, t, fade / 3)
    const gains = Synth.SCENE_GAINS[this.musicScene]
    for (const [name, g] of Object.entries(this.layers)) {
      g.gain.setTargetAtTime(gains[name] ?? 0, t, fade / 3)
    }
    // 发送量随图层场景增益走：主音延迟 0.5 / 混响 0.65，钢琴只给延迟，
    // 鼓组只给房间混响（采样感的"房间"），不给延迟免得糊鼓点
    for (const [name, sends] of Object.entries(this.layerSends)) {
      const base = gains[name] ?? 0
      const drumLayer = name === 'drums' || name === 'bossDrums'
      sends.delay.gain.setTargetAtTime(drumLayer ? 0 : base * 0.5, t, fade / 3)
      sends.reverb.gain.setTargetAtTime(name === 'piano' ? 0 : base * (drumLayer ? 0.4 : 0.65), t, fade / 3)
    }
  }

  bgmState(): {
    source: 'pending' | 'local' | 'synth'
    playing: boolean
    synthPlaying: boolean
    localSrc: string | null
    currentTime: number
    duration: number
    loop: boolean
    paused: boolean
    playPending: boolean
    scene: MusicScene
    ctxState: string
    bar: number
    step: number
    scheduledNotes: number
    muted: boolean
    musicMuted: boolean
    volume: number
    musicVolume: number
    effectiveVolume: number
    targetVolume: number
  } {
    const localPlaying = !!this.localAudio && !this.localAudio.paused && !this.localAudio.ended
    const synthPlaying = this.musicTimer !== null && this.ctx?.state === 'running'
    return {
      source: this.bgmSource,
      playing: this.bgmSource === 'local' ? localPlaying : synthPlaying,
      synthPlaying,
      localSrc: this.localSrc,
      currentTime: this.localAudio?.currentTime ?? 0,
      duration: this.localAudio && Number.isFinite(this.localAudio.duration) ? this.localAudio.duration : 0,
      loop: this.localAudio?.loop ?? false,
      paused: this.localAudio?.paused ?? true,
      playPending: this.localPlayPending,
      scene: this.musicScene,
      ctxState: this.ctx?.state ?? 'none',
      bar: Math.floor(this.step / 16) % 32,
      step: this.step,
      scheduledNotes: this.scheduledNotes,
      muted: this.muted || this.musicMuted,
      musicMuted: this.musicMuted,
      volume: this.volume,
      musicVolume: this.musicVolume,
      effectiveVolume: this.bgmSource === 'local'
        ? this.localAudio?.volume ?? 0
        : this.muted || this.musicMuted
          ? 0
          : Math.max(0, Math.min(1, this.volume)) ** 1.35 *
            (Math.max(0, Math.min(1, this.musicVolume)) ** 1.35 * 0.62),
      targetVolume: this.bgmSource === 'local' ? this.localTargetVolume : 0,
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

  private note(layer: string, midi: number, at: number, dur: number, type: OscillatorType, peak: number, opts: { attack?: number; detune?: number; echo?: boolean; vibrato?: boolean; pluck?: boolean; bend?: number; pan?: number } = {}): void {
    if (!this.ctx) return
    const dest = this.layers[layer]
    if (!dest) return
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    osc.type = type
    const target = Synth.hz(midi)
    if (opts.bend) {
      // 推弦：从低半音数滑入目标音
      osc.frequency.setValueAtTime(target * Math.pow(2, -opts.bend / 12), at)
      osc.frequency.exponentialRampToValueAtTime(target, at + 0.1)
    } else {
      osc.frequency.value = target
    }
    if (opts.detune) osc.detune.value = opts.detune
    const g = ctx.createGain()
    const atk = opts.attack ?? 0.008
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(peak, at + atk)
    if (opts.pluck) {
      // 闷音/拨弦：快速衰减，不持续
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    } else {
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.55), at + Math.min(dur, atk + 0.12))
      g.gain.setValueAtTime(Math.max(0.0001, peak * 0.55), Math.max(at + atk + 0.12, at + dur - 0.05))
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    }
    osc.connect(g)
    if (opts.pan) {
      const panner = ctx.createStereoPanner(); panner.pan.value = opts.pan
      g.connect(panner); panner.connect(dest)
    } else {
      g.connect(dest)
    }
    if (opts.echo) g.connect(this.layerSends[layer]?.delay ?? this.delaySend ?? dest)
    if (opts.vibrato && dur > 0.35) {
      const lfo = ctx.createOscillator(); lfo.frequency.value = 5.8
      const lfoG = ctx.createGain(); lfoG.gain.value = 0
      lfoG.gain.setValueAtTime(0, at + 0.15)
      lfoG.gain.linearRampToValueAtTime(14, at + 0.4)
      lfo.connect(lfoG); lfoG.connect(osc.detune)
      lfo.start(at); lfo.stop(at + dur + 0.05)
    }
    osc.start(at); osc.stop(at + dur + 0.05)
    this.scheduledNotes++
  }

  /**
   * 主音电吉他单音（物理建模思路，替代裸锯齿+方波）：
   * - 拨弦激励：短噪声拨片声（带通随音高）+ 振幅过冲后快速回落
   * - 弦振动谐波：基频正弦打底（高音不薄）+ 低通锯齿补齿纹（拾音器
   *   音色，截止随音高）+ 二/三次谐波独立衰减（高次谐波衰减快）
   * - 推弦：低音滑入、稍停顿再 S 曲线推到目标音；揉弦：延迟起振、
   *   深度渐增（长音才有）；连奏：击勾弦/滑音不重新拨弦、无拨片声
   * - 延音/反馈：长音保持电平不衰，0.45s 后八度泛音缓升模拟反馈
   * 之后进图层的音箱模拟链（前级失真+中频隆起+箱体滚降+压缩）。
   */
  /**
   * 双轨加倍（double-tracking）：同一主音录两遍——左轨微降 6 音分、
   * 右轨微升 7 音分且晚 6.5ms、拾音器位置/揉弦速率各异，左右分置进
   * 同一音箱链（链路逐声道处理，立体声保留），形成摇滚"吉他墙"宽度
   * 而不是单轨居中。单轨电平降到约 0.72 避免叠加过载。
   */
  private leadNote(layer: string, midi: number, at: number, dur: number, peak: number, opts: { bend?: number; legatoFrom?: number } = {}): void {
    const wide = layer === 'harmony' ? 0.42 : 0.58
    this.leadVoice(layer, midi, at, dur, peak * 0.74, opts, -6, -wide, 0)
    this.leadVoice(layer, midi, at + 0.0065, dur, peak * 0.7, opts, 7, wide, 1)
    this.scheduledNotes++
  }

  private leadVoice(layer: string, midi: number, at: number, dur: number, peak: number, opts: { bend?: number; legatoFrom?: number }, detuneCents: number, pan: number, side: number): void {
    if (!this.ctx) return
    const dest = this.layers[layer]
    if (!dest) return
    const ctx = this.ctx
    const f0 = Synth.hz(midi)
    // 拾音器/拨弦位置动态：每音确定性微变（左右轨不同），位置决定
    // 谐波抑制（拨在节点处该次谐波消失，|sin(pi*n*pos)|）与拾音器亮度
    const seed = Math.sin(midi * 12.9898 + at * 78.233 + side * 37.719) * 43758.5453
    const pos = 0.13 + 0.15 * (seed - Math.floor(seed)) // 距琴桥的弦长比例
    const harm = (n: number): number => 0.4 + 0.85 * Math.abs(Math.sin(Math.PI * n * pos))
    const legato = opts.legatoFrom !== undefined
    const end = at + dur
    // 振幅包络：拨弦过冲 → 回落到延音电平 → 尾部释放；短音按弦衰减
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, at)
    if (legato) {
      env.gain.exponentialRampToValueAtTime(peak * 0.92, at + 0.03)
    } else {
      env.gain.exponentialRampToValueAtTime(peak * 1.18, at + 0.006)
      env.gain.exponentialRampToValueAtTime(peak * 0.84, at + Math.min(0.09, dur * 0.5))
    }
    if (dur > 0.3) {
      // 长音延音：电平基本不衰（压缩+反馈撑住），尾部 70ms 释放
      env.gain.setTargetAtTime(peak * 0.8, at + 0.1, 0.25)
      env.gain.setValueAtTime(peak * 0.8, Math.max(at + 0.12, end - 0.07))
      env.gain.exponentialRampToValueAtTime(0.0001, end)
    } else {
      env.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.32), Math.max(at + 0.04, end - 0.015))
      env.gain.exponentialRampToValueAtTime(0.0001, end)
    }
    const panner = ctx.createStereoPanner(); panner.pan.value = pan
    env.connect(panner); panner.connect(dest)
    const sends = this.layerSends[layer]
    if (sends) { env.connect(sends.delay); env.connect(sends.reverb) }
    // 音高轨迹：推弦 / 滑音 / 击勾弦，四个谐波振荡器共享（倍频缩放）
    const pitch = (osc: OscillatorNode, mult: number): void => {
      if (opts.bend) {
        const low = f0 * Math.pow(2, -opts.bend / 12) * mult
        osc.frequency.setValueAtTime(low, at)
        osc.frequency.setValueAtTime(low, at + 0.045) // 停顿蓄势
        osc.frequency.exponentialRampToValueAtTime(f0 * mult, at + Math.min(0.2, dur * 0.45))
      } else if (legato) {
        const from = Synth.hz(opts.legatoFrom as number) * mult
        const slide = Math.abs(midi - (opts.legatoFrom as number)) >= 3
        osc.frequency.setValueAtTime(from, at)
        osc.frequency.exponentialRampToValueAtTime(f0 * mult, at + (slide ? 0.055 : 0.025))
      } else {
        osc.frequency.value = f0 * mult
      }
    }
    // 揉弦颤音：延迟 0.18s 起振、深度 0→20 音分渐增、速率微升（长音）
    let lfo: OscillatorNode | null = null
    let lfoG: GainNode | null = null
    if (dur > 0.35) {
      lfo = ctx.createOscillator(); lfo.type = 'sine'
      lfo.frequency.setValueAtTime(4.9 + side * 0.14, at + 0.18)
      lfo.frequency.linearRampToValueAtTime(5.7 + side * 0.16, at + Math.min(dur, 0.9))
      lfoG = ctx.createGain(); lfoG.gain.value = 0
      lfoG.gain.setValueAtTime(0, at + 0.18)
      lfoG.gain.linearRampToValueAtTime(20, at + Math.min(dur, 0.65))
      lfo.connect(lfoG)
      lfo.start(at); lfo.stop(end + 0.05)
    }
    const voice = (type: OscillatorType, mult: number, gain: number, decayTo?: number, decayT = 0.14): void => {
      const osc = ctx.createOscillator(); osc.type = type
      osc.detune.value = detuneCents
      pitch(osc, mult)
      if (lfoG) lfoG.connect(osc.detune)
      const g = ctx.createGain(); g.gain.value = gain
      if (decayTo !== undefined) {
        g.gain.setValueAtTime(gain, at)
        g.gain.exponentialRampToValueAtTime(Math.max(0.0001, decayTo), at + decayT)
      }
      osc.connect(g); g.connect(env)
      osc.start(at); osc.stop(end + 0.05)
    }
    voice('sine', 1, 0.8) // 基频打底，高音区不薄不尖
    // 锯齿补齿纹，经拾音器低通（截止随音高、低音区更闷）
    const saw = ctx.createOscillator(); saw.type = 'sawtooth'
    saw.detune.value = detuneCents
    pitch(saw, 1)
    if (lfoG) lfoG.connect(saw.detune)
    const pickup = ctx.createBiquadFilter(); pickup.type = 'lowpass'
    pickup.Q.value = 0.6 + pos * 2.2
    pickup.frequency.value = Math.max(1600, Math.min(7000,
      f0 * (midi < 72 ? 3.0 : 4.6) * (1.32 - pos * 1.5)))
    const sawG = ctx.createGain(); sawG.gain.value = 0.78
    saw.connect(pickup); pickup.connect(sawG); sawG.connect(env)
    saw.start(at); saw.stop(end + 0.05)
    voice('sine', 2, 0.38 * harm(2), 0.13 * harm(2), 0.18) // 二次谐波：拨弦亮度，衰减快
    voice('sine', 3, 0.2 * harm(3), 0.045 * harm(3), 0.1) // 三次谐波：衰减更快
    // 反馈泛音：长音 0.45s 后八度泛音缓升（音箱反馈的"唱"感）
    if (dur > 0.65) {
      const osc = ctx.createOscillator(); osc.type = 'sine'
      osc.detune.value = detuneCents
      pitch(osc, 2)
      if (lfoG) lfoG.connect(osc.detune)
      const g = ctx.createGain(); g.gain.value = 0.0001
      g.gain.setValueAtTime(0.0001, at + 0.45)
      g.gain.exponentialRampToValueAtTime(0.13, Math.min(end - 0.05, at + 1.1))
      g.gain.exponentialRampToValueAtTime(0.0001, end)
      osc.connect(g); g.connect(env)
      osc.start(at); osc.stop(end + 0.05)
    }
    // 拨片激励噪声（连奏无此声）：短促带通，随音高上移
    if (!legato && this.noise) {
      const src = ctx.createBufferSource(); src.buffer = this.noise
      src.playbackRate.value = 0.92 + Math.random() * 0.16
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.1
      f.frequency.value = Math.max(1800, Math.min(4200, f0 * 1.8))
      const g = ctx.createGain()
      g.gain.setValueAtTime(peak * 0.5, at)
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.028)
      src.connect(f); f.connect(g); g.connect(env)
      src.start(at); src.stop(at + 0.05)
    }
  }

  /**
   * 鼓组（采样感多层合成）：每件乐器由瞬态层+腔体层+噪声层叠加，
   * 并按比例发送到房间混响；踩镲开/闭有 choke 截断与力度动态；
   * 底鼓触发贝斯侧链避让（非城镇场景）。
   */
  private drum(layer: string, kind: 'kick' | 'snare' | 'hat' | 'openHat' | 'crash' | 'tom', at: number, peak: number, tomHz = 160): void {
    if (!this.ctx || !this.noise) return
    const dest = this.layers[layer]
    if (!dest) return
    const ctx = this.ctx
    const room = this.layerSends[layer]?.reverb
    const toRoom = (node: AudioNode, amount: number): void => {
      if (!room || amount <= 0) return
      const g = ctx.createGain(); g.gain.value = amount
      node.connect(g); g.connect(room)
    }
    // 噪声层：滤波类型/频率/Q/峰值/衰减时长/房间发送比
    const noiseHit = (type: BiquadFilterType, freq: number, q: number, pk: number, dur: number, roomAmt: number): GainNode => {
      const src = ctx.createBufferSource(); src.buffer = this.noise
      src.playbackRate.value = 0.92 + Math.random() * 0.16
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q
      const g = ctx.createGain()
      g.gain.setValueAtTime(pk, at)
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, pk * 0.22), at + dur * 0.35)
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
      src.connect(f); f.connect(g); g.connect(dest); toRoom(g, roomAmt)
      src.start(at); src.stop(at + dur + 0.05)
      return g
    }
    // 金属泛音层（踩镲/吊镲的非谐波 partials，纯噪声做不出"金属"）
    const metal = (freqs: number[], pk: number, dur: number, roomAmt: number): GainNode[] => {
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7200
      const g = ctx.createGain()
      g.gain.setValueAtTime(pk, at)
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
      hp.connect(g); g.connect(dest); toRoom(g, roomAmt)
      for (const fq of freqs) {
        const osc = ctx.createOscillator(); osc.type = 'square'; osc.frequency.value = fq
        osc.connect(hp); osc.start(at); osc.stop(at + dur + 0.05)
      }
      return [g]
    }
    const body = (type: OscillatorType, f0: number, f1: number, pk: number, dur: number, roomAmt: number): void => {
      const osc = ctx.createOscillator(); osc.type = type
      osc.frequency.setValueAtTime(f0, at)
      if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, at + Math.min(0.11, dur * 0.6))
      const g = ctx.createGain()
      g.gain.setValueAtTime(pk, at)
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
      osc.connect(g); g.connect(dest); toRoom(g, roomAmt)
      osc.start(at); osc.stop(at + dur + 0.05)
    }
    if (kind === 'kick') {
      body('sine', 152, 43, peak, 0.17, 0) // 鼓腔低频下潜
      noiseHit('bandpass', 195, 1.1, peak * 0.5, 0.055, 0) // 鼓皮/腔体中低频
      noiseHit('highpass', 3400, 0.7, peak * 0.3, 0.022, 0.3) // 槌头咔哒
      // 侧链避让：贝斯在底鼓瞬态处压到约 55%，80ms 级释放回来
      if (layer === 'drums' && this.stepScene !== 'town' && this.bassDuck && peak >= 0.4) {
        const duck = this.bassDuck.gain
        duck.setTargetAtTime(0.55, at, 0.004)
        duck.setTargetAtTime(1, at + 0.028, 0.085)
      }
    } else if (kind === 'tom') {
      body('sine', tomHz, tomHz * 0.6, peak, 0.24, 0.5)
      body('sine', tomHz * 1.5, tomHz * 0.95, peak * 0.32, 0.1, 0.4) // 泛音
      noiseHit('bandpass', tomHz * 3.2, 1, peak * 0.35, 0.06, 0.5) // 皮面
    } else if (kind === 'snare') {
      noiseHit('bandpass', 1900, 0.8, peak, 0.16, 0.85) // 响弦噪声主体
      noiseHit('highpass', 6200, 0.7, peak * 0.55, 0.038, 0.7) // 敲击瞬态
      body('triangle', 186, 172, peak * 0.52, 0.08, 0.6) // 鼓腔基频
      noiseHit('bandpass', 430, 2.4, peak * 0.42, 0.11, 0.7) // 腔体共振
    } else if (kind === 'hat' || kind === 'openHat') {
      const open = kind === 'openHat'
      if (!open && this.openHat[layer]) {
        // 闭镲踩下：截断上一记开镲的尾巴（choke）
        for (const g of this.openHat[layer]) g.gain.setTargetAtTime(0.0001, at, 0.007)
        delete this.openHat[layer]
      }
      const dur = open ? 0.32 : peak < 0.05 ? 0.028 : 0.045 // 力度动态：幽灵音更短
      const main = noiseHit('highpass', 8400, 0.7, peak, dur, open ? 0.55 : 0)
      const partials = metal(open ? [6120, 8450, 10900, 14200] : [8450, 12700],
        peak * 0.34, open ? 0.24 : dur * 0.8, open ? 0.4 : 0.18)
      if (open) this.openHat[layer] = [main, ...partials]
    } else {
      // crash：噪声主体+金属泛音长尾，房间发送拉满
      noiseHit('highpass', 6400, 0.7, peak, 1.25, 1)
      metal([5230, 7610, 10400, 13300], peak * 0.4, 0.75, 0.9)
      noiseHit('bandpass', 3200, 0.8, peak * 0.5, 0.5, 0.9)
    }
    this.scheduledNotes++
  }

  /**
   * 贝斯单音：正弦次低频打底 + 锯齿经低通包络（拨片起音亮、迅速收暗；
   * 指奏更圆、起音慢）+ 拨片/手指触弦噪声。低频让给底鼓靠侧链避让。
   */
  private bassNote(midi: number, at: number, dur: number, peak: number, pick: boolean): void {
    if (!this.ctx) return
    const dest = this.layers.bass
    if (!dest) return
    const ctx = this.ctx
    const f0 = Synth.hz(midi)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, at)
    env.gain.exponentialRampToValueAtTime(peak, at + (pick ? 0.004 : 0.013))
    env.gain.exponentialRampToValueAtTime(peak * 0.62, at + Math.min(0.14, dur * 0.6))
    env.gain.setValueAtTime(peak * 0.62, Math.max(at + 0.05, at + dur - 0.03))
    env.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    env.connect(dest)
    const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = f0
    const subG = ctx.createGain(); subG.gain.value = 0.95
    sub.connect(subG); subG.connect(env); sub.start(at); sub.stop(at + dur + 0.05)
    const saw = ctx.createOscillator(); saw.type = 'sawtooth'; saw.frequency.value = f0
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.1
    lp.frequency.setValueAtTime(pick ? 1500 : 720, at)
    lp.frequency.exponentialRampToValueAtTime(pick ? 430 : 290, at + 0.1)
    const sawG = ctx.createGain(); sawG.gain.value = pick ? 0.5 : 0.34
    saw.connect(lp); lp.connect(sawG); sawG.connect(env)
    saw.start(at); saw.stop(at + dur + 0.05)
    const harm2 = ctx.createOscillator(); harm2.type = 'sine'; harm2.frequency.value = f0 * 2
    const harmG = ctx.createGain()
    harmG.gain.setValueAtTime(0.24, at)
    harmG.gain.exponentialRampToValueAtTime(0.08, at + Math.min(dur, 0.16))
    harm2.connect(harmG); harmG.connect(env); harm2.start(at); harm2.stop(at + dur + 0.05)
    if (this.noise) {
      const src = ctx.createBufferSource(); src.buffer = this.noise
      const f = ctx.createBiquadFilter()
      f.type = pick ? 'bandpass' : 'lowpass'
      f.frequency.value = pick ? 1500 : 320
      const g = ctx.createGain()
      g.gain.setValueAtTime(peak * (pick ? 0.4 : 0.22), at)
      g.gain.exponentialRampToValueAtTime(0.0001, at + (pick ? 0.018 : 0.032))
      src.connect(f); f.connect(g); g.connect(dest)
      src.start(at); src.stop(at + 0.06)
    }
    this.scheduledNotes++
  }

  private scheduleStep(step: number, at: number, stepDur: number, scene: MusicScene = this.musicScene): void {
    this.stepScene = scene
    const bar = Math.floor(step / 16)
    const s = step % 16
    const [root, chord] = Synth.CHORDS[bar]
    // 曲式弧线：A 高亢 0-7 / B 低沉 8-15 / 爬升 16-19 / A' 高亢 20-27 / 转折 28-31
    const section = bar < 8 ? 'A' : bar < 16 ? 'B' : bar < 20 ? 'build' : bar < 28 ? 'A2' : 'turn'
    const low = section === 'B'
    // 弦乐垫：整小节和弦（低段音量收、音区随和弦下沉）
    if (s === 0) {
      const padPeak = low ? 0.02 : 0.026
      for (const m of chord) {
        this.note('pad', m, at, stepDur * 16.5, 'sawtooth', padPeak, { attack: 0.35, detune: -6, pan: -0.42 })
        this.note('pad', m, at, stepDur * 16.5, 'sawtooth', padPeak, { attack: 0.35, detune: 6, pan: 0.42 })
      }
      this.note('pad', root + 12, at, stepDur * 16.5, 'triangle', low ? 0.055 : 0.045, { attack: 0.3 })
    }
    // 主旋律：城镇钢琴/八音盒，战斗失真主音吉他（长音推弦+颤音）；
    // Boss 高八度和声只在高段加，低段保持低沉不抬音区
    const melody = Synth.MELODY[bar]
    for (let i = 0; i < melody.length; i++) {
      const [off, midi, len] = melody[i]
      if (off !== s) continue
      const dur = stepDur * len
      const bend = len >= 6 ? 2 : undefined
      // 连奏判定：与前一音无缝相接的快速跑动（击勾弦）或小音程衔接
      // （滑音/击弦），不重新拨弦；跨小节取上一小节末音
      const prevBar = Synth.MELODY[(bar + 31) % 32]
      const prev = i > 0 ? melody[i - 1] : prevBar[prevBar.length - 1]
      const prevEnd = i > 0 ? prev[0] + prev[2] : prev[0] + prev[2] - 16
      const interval = Math.abs(midi - prev[1])
      const legato = !bend && prevEnd === off && interval >= 1 && interval <= 7 &&
        ((len <= 2 && prev[2] <= 2) || interval <= 2)
      const legatoFrom = legato ? prev[1] : undefined
      this.note('piano', midi, at, Math.max(dur, 0.5), 'triangle', 0.16, { echo: true })
      if (!low) this.note('piano', midi + 12, at, Math.max(dur * 0.7, 0.3), 'sine', 0.045, { echo: true })
      this.leadNote('guitar', midi, at, dur * 0.97, low ? 0.078 : 0.102, { bend, legatoFrom })
      if (!low) this.leadNote('harmony', midi + 12, at, dur * 0.97, 0.062, { bend, legatoFrom: legatoFrom !== undefined ? legatoFrom + 12 : undefined })
    }
    // 节奏吉他：高段低音强力和弦闷扫疾走；低段降八度、更闷更疏（切分重击）
    if (low) {
      if (s === 0 || s === 3 || s === 6 || s === 8 || s === 11 || s === 14) {
        const accent = s === 0 || s === 8
        const peak = accent ? 0.09 : 0.068
        const dur = stepDur * (accent ? 2.4 : 1.4)
        this.note('rhythm', root, at, dur, 'sawtooth', peak, { pluck: true, pan: -0.4 })
        this.note('rhythm', root + 7, at, dur, 'sawtooth', peak * 0.85, { pluck: true, detune: 3, pan: 0.4 })
        this.note('rhythm', root + 12, at, dur, 'sawtooth', peak * 0.55, { pluck: true, detune: -3 })
      }
    } else {
      const accent = s % 4 === 0
      const open = (bar % 4 === 3 && s === 14) || s === 0
      const peak = accent ? 0.085 : 0.055
      const dur = open ? stepDur * 2.2 : stepDur * 0.92
      this.note('rhythm', root + 12, at, dur, 'sawtooth', peak, { pluck: !open, pan: -0.45 })
      this.note('rhythm', root + 19, at, dur, 'sawtooth', peak * 0.8, { pluck: !open, detune: 3, pan: 0.45 })
      if (open) this.note('rhythm', root + 24, at, dur, 'sawtooth', peak * 0.6, { detune: -3 })
    }
    // 键盘合成五度音：切分和弦戳（低段降八度、更疏）
    if (low ? s === 6 || s === 14 : s === 2 || s === 7 || s === 10 || s === 14) {
      const base = low ? chord[0] : chord[0] + 12
      this.note('keys', base, at, stepDur * 1.6, 'triangle', 0.07, { pluck: true, echo: true })
      this.note('keys', base + 7, at, stepDur * 1.6, 'sawtooth', 0.032, { pluck: true, echo: true })
    }
    // 冰晶琶音（高段八分轮转；低段停，只留每小节一颗低音冰晶）
    if (!low && s % 2 === 0) {
      const seq = [0, 1, 2, 1, 0, 2, 1, 2]
      this.note('arp', chord[seq[s / 2]] + 12, at, stepDur * 2.4, 'sine', 0.045, { echo: true })
    }
    if (low && s === 0) this.note('arp', chord[2], at, stepDur * 6, 'sine', 0.04, { echo: true })
    // 贝斯：高段 gallop 疾走；低段与底鼓锁定的长音重击；爬升段八分推进
    if (low) {
      if (s === 0 || s === 6 || s === 8 || s === 11) {
        const dur = stepDur * (s === 0 || s === 8 ? 3.4 : 1.8)
        this.bassNote(root, at, dur, 0.125, false) // 低段指奏长音
      }
    } else if (section === 'build') {
      if (s % 2 === 0) {
        const midi = s === 14 ? root + 12 : root
        this.bassNote(midi, at, stepDur * 1.8, 0.115, true)
      }
    } else if (s % 4 === 0 || s % 4 === 2 || s % 4 === 3) {
      const midi = s === 12 ? root + 12 : root
      const dur = stepDur * (s % 4 === 0 ? 1.9 : 0.92)
      const peak = s % 4 === 0 ? 1 : 0.78
      this.bassNote(midi, at, dur, 0.12 * peak, true) // 高段拨片 gallop
    }
    // ===== 鼓组（核心驱动，按段落换鼓型）=====
    if (section === 'A' || section === 'A2' || section === 'turn') {
      // 高段：底鼓切分驱动（1、3 拍 + 拍前抢拍）、军鼓 2/4 反拍、踩镲八分
      // 反拍加重、尾拍开镲；乐句头吊镲；每 4 小节尾嗵鼓下行、8 小节尾军鼓加花
      if (s === 0 || s === 6 || s === 8 || s === 10) this.drum('drums', 'kick', at, s === 6 || s === 10 ? 0.46 : 0.6)
      if (section === 'A2' && (s === 3 || s === 14)) this.drum('drums', 'kick', at, 0.42)
      if (s === 4 || s === 12) this.drum('drums', 'snare', at, 0.38)
      if (s % 2 === 0) this.drum('drums', s === 14 ? 'openHat' : 'hat', at, s % 4 === 2 ? 0.13 : 0.08)
      if (s === 0 && (bar === 0 || bar === 20)) this.drum('drums', 'crash', at, 0.18)
      if (s === 0 && bar % 4 === 0 && bar !== 0 && bar !== 20) this.drum('drums', 'crash', at, 0.11)
      if (bar % 4 === 3 && s >= 12) this.drum('drums', 'tom', at, 0.32, [220, 185, 155, 125][s - 12])
      if ((bar === 7 || bar === 27 || bar === 31) && s >= 8 && s % 2 === 0) this.drum('drums', 'snare', at, 0.16 + (s - 8) * 0.03)
    } else if (low) {
      // 低段半拍（half-time）：军鼓只打第 3 拍一记重击，底鼓低频切分与贝斯/
      // 节奏吉他锁定，踩镲十六分闭镲低音量持续推进，嗵鼓低音点缀——沉但不停
      if (s === 0 || s === 6 || s === 11) this.drum('drums', 'kick', at, s === 0 ? 0.64 : 0.5)
      if (s === 8) this.drum('drums', 'snare', at, 0.4)
      if (s === 15) this.drum('drums', 'snare', at, 0.14) // 幽灵音勾回下一小节
      this.drum('drums', 'hat', at, s % 4 === 0 ? 0.06 : s % 2 === 0 ? 0.042 : 0.026)
      if ((bar === 11 || bar === 15) && (s === 12 || s === 14)) this.drum('drums', 'tom', at, 0.3, s === 12 ? 140 : 110)
      if (s === 0 && bar === 8) this.drum('drums', 'crash', at, 0.13)
    } else {
      // 爬升段：底鼓四分踩点、军鼓八分→十六分滚奏渐强、踩镲渐密，
      // 最后一小节全十六分滚奏 + 嗵鼓上行，冲进 A' 吊镲
      const buildBar = bar - 16 // 0..3
      if (s % 4 === 0) this.drum('drums', 'kick', at, 0.52 + buildBar * 0.04)
      if (buildBar < 2 ? s % 2 === 0 : true) this.drum('drums', 'snare', at, 0.1 + buildBar * 0.07 + s * 0.006)
      if (buildBar >= 1) this.drum('drums', 'hat', at, s % 2 === 0 ? 0.09 : 0.05)
      else if (s % 2 === 0) this.drum('drums', 'hat', at, 0.08)
      if (bar === 19 && s >= 12) this.drum('drums', 'tom', at, 0.3, [125, 155, 185, 220][s - 12])
    }
    // Boss 加密层：双踩+十六分踩镲+军鼓加花（低段只加踩镲密度，不破半拍）
    if (!low && (s === 3 || s === 11 || s === 14 || s === 15)) this.drum('bossDrums', 'kick', at, 0.44)
    if (s % 2 === 1) this.drum('bossDrums', 'hat', at, low ? 0.035 : 0.06)
    if (!low && bar % 4 === 3 && s >= 12) this.drum('bossDrums', 'snare', at, 0.15 + (s - 12) * 0.05)
  }
}

export type MusicScene = 'town' | 'battle' | 'boss'

export const audio = new Synth()
if (typeof window !== 'undefined') {
  ;(window as unknown as { __AUDIO__?: Synth }).__AUDIO__ = audio
}
