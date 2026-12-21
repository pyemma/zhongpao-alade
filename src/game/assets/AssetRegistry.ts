import { registerSprites } from './sprites'
import { shadeSprite, tintSprite, type SpriteAsset } from './pixel'

/**
 * Procedural sprites live here by default.
 * Drop in a PNG or decoded audio buffer later — call `loadSprite` / `loadAudio`
 * and the renderer / synth will use the override without any other engine change.
 * See `applyAssetOverrides`.
 */
class AssetRegistry {
  private sprites = new Map<string, SpriteAsset>()
  private tints = new Map<string, SpriteAsset>()
  private shades = new Map<string, SpriteAsset>()
  private audio = new Map<string, AudioBuffer>()
  private listeners = new Set<() => void>()
  private ready = false

  ensure(): void {
    if (this.ready) return
    this.ready = true
    registerSprites(this)
  }

  register(key: string, spr: SpriteAsset): void {
    this.sprites.set(key, spr)
    for (const k of [...this.tints.keys()]) {
      if (k.startsWith(`${key}|`)) this.tints.delete(k)
    }
    for (const fn of this.listeners) fn()
  }

  has(key: string): boolean {
    this.ensure()
    return this.sprites.has(key)
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private warnedMissing = new Set<string>()
  private placeholder: SpriteAsset | null = null

  get(key: string): SpriteAsset {
    this.ensure()
    const spr = this.sprites.get(key)
    if (spr) return spr
    // Never silently substitute another sprite (a missing set emblem once
    // rendered as the launcher everywhere). Warn once per key and show an
    // obvious placeholder so the gap is visible instead of misleading.
    if (!this.warnedMissing.has(key)) {
      this.warnedMissing.add(key)
      console.warn(`[assets] 缺少精灵：${key}`)
    }
    if (!this.placeholder) this.placeholder = makePlaceholder()
    return this.placeholder
  }

  tint(key: string, hex: string): SpriteAsset {
    const id = `${key}|${hex}`
    const cached = this.tints.get(id)
    if (cached) return cached
    const tinted = tintSprite(this.get(key), hex)
    this.tints.set(id, tinted)
    return tinted
  }

  /** Hue shift that keeps the sprite's shadows. Used to tell species apart. */
  shade(key: string, hex: string): SpriteAsset {
    const id = `${key}|${hex}`
    const cached = this.shades.get(id)
    if (cached) return cached
    const shaded = shadeSprite(this.get(key), hex)
    this.shades.set(id, shaded)
    return shaded
  }

  /** Replace a procedural sprite with a decoded image. Anchor defaults to the previous sprite. */
  async loadSprite(key: string, url: string, ax?: number, ay?: number): Promise<void> {
    this.ensure()
    const img = await loadImage(url)
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    canvas.getContext('2d')!.drawImage(img, 0, 0)
    const prev = this.sprites.get(key)
    this.register(key, {
      image: canvas,
      ax: ax ?? prev?.ax ?? Math.floor(img.width / 2),
      ay: ay ?? prev?.ay ?? img.height,
    })
  }

  /** Register a decoded audio buffer. The synth plays this instead of the procedural voice. */
  loadAudio(key: string, buffer: AudioBuffer): void {
    this.audio.set(key, buffer)
  }

  async loadAudioUrl(key: string, url: string, ctx: AudioContext): Promise<void> {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`音频加载失败 ${url}`)
    const buf = await ctx.decodeAudioData(await res.arrayBuffer())
    this.loadAudio(key, buf)
  }

  getAudio(key: string): AudioBuffer | null {
    return this.audio.get(key) ?? null
  }
}

/** Magenta-bordered box with a pixel "?" — unmistakably a missing asset. */
function makePlaceholder(): SpriteAsset {
  const canvas = document.createElement('canvas')
  canvas.width = 32
  canvas.height = 32
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#2a0a2e'
  ctx.fillRect(0, 0, 32, 32)
  ctx.fillStyle = '#ff00ff'
  ctx.fillRect(0, 0, 32, 3)
  ctx.fillRect(0, 29, 32, 3)
  ctx.fillRect(0, 0, 3, 32)
  ctx.fillRect(29, 0, 3, 32)
  // 5x7 "?" glyph, 2px per cell, centered
  const glyph = ['01110', '10001', '00001', '00110', '00100', '00000', '00100']
  ctx.fillStyle = '#ffd7ff'
  glyph.forEach((row, y) => {
    ;[...row].forEach((cell, x) => {
      if (cell === '1') ctx.fillRect(11 + x * 2, 9 + y * 2, 2, 2)
    })
  })
  return { image: canvas, ax: 16, ay: 32 }
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`图片加载失败 ${url}`))
    img.src = url
  })
}

export const assets = new AssetRegistry()
