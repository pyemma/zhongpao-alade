/**
 * Generated pixel VFX sheets in `public/assets/vfx-v2/`, matching the launcher and monster art.
 * Each clip is optional: if its image never arrives, callers keep the drawn effect.
 */

export interface VfxClip {
  frames: HTMLCanvasElement[]
  ax: number
  ay: number
}

interface Spec {
  url: string
  fw: number
  fh: number
  cols: number
  count: number
  ax: number
  ay: number
  /** Row-major cells to keep. Defaults to the whole sheet in order. */
  pick?: number[]
}

const SPECS: Record<string, Spec> = {
  'muzzle-fire': { url: '/assets/vfx-v2/muzzle-fire.png', fw: 128, fh: 96, cols: 4, count: 4, ax: 10, ay: 48 },
  'muzzle-ion': { url: '/assets/vfx-v2/muzzle-ion.png', fw: 128, fh: 96, cols: 4, count: 4, ax: 10, ay: 48 },
  'torch-fire': { url: '/assets/vfx-v2/torch-fire.png', fw: 64, fh: 64, cols: 4, count: 4, ax: 32, ay: 32 },
  'torch-ion': { url: '/assets/vfx-v2/torch-ion.png', fw: 64, fh: 64, cols: 4, count: 4, ax: 32, ay: 32 },
  slash: { url: '/assets/vfx-v2/slash.png', fw: 128, fh: 128, cols: 4, count: 4, ax: 64, ay: 64 },
  charged: { url: '/assets/vfx-v2/charged.png', fw: 96, fh: 96, cols: 4, count: 4, ax: 48, ay: 48 },
  pulse: { url: '/assets/vfx-v2/pulse.png', fw: 128, fh: 64, cols: 4, count: 4, ax: 8, ay: 32 },
  hits: { url: '/assets/vfx-v2/hits.png', fw: 64, fh: 64, cols: 4, count: 4, ax: 32, ay: 32 },
  'sv-explosion': { url: '/assets/vfx-v2/sv-explosion.png', fw: 160, fh: 160, cols: 4, count: 4, ax: 80, ay: 88 },
  'explosion-large': { url: '/assets/vfx-v2/explosion-large.png', fw: 160, fh: 160, cols: 4, count: 4, ax: 80, ay: 80 },
  'explosion-medium': { url: '/assets/vfx-v2/explosion-medium.png', fw: 96, fh: 96, cols: 4, count: 4, ax: 48, ay: 48 },
  flame: { url: '/assets/vfx-v2/flame.png', fw: 128, fh: 96, cols: 4, count: 4, ax: 6, ay: 48 },
  lightning: { url: '/assets/vfx-v2/lightning.png', fw: 128, fh: 192, cols: 4, count: 4, ax: 64, ay: 176 },
  shock: { url: '/assets/vfx-v2/shock.png', fw: 160, fh: 160, cols: 4, count: 4, ax: 80, ay: 80 },
  ring: { url: '/assets/vfx-v2/ring.png', fw: 160, fh: 160, cols: 4, count: 4, ax: 80, ay: 80 },
  bolt: { url: '/assets/vfx-v2/bolt.png', fw: 128, fh: 192, cols: 4, count: 4, ax: 64, ay: 176 },
  'flame-jet': { url: '/assets/vfx-v2/flame-jet.png', fw: 256, fh: 128, cols: 4, count: 4, ax: 6, ay: 64 },
  'flame-jet-ion': { url: '/assets/vfx-v2/flame-jet-ion.png', fw: 256, fh: 128, cols: 4, count: 4, ax: 6, ay: 64 },
  'black-hole': { url: '/assets/vfx-v2/black-hole.png', fw: 192, fh: 160, cols: 4, count: 4, ax: 96, ay: 80 },
  'blood-slash-blue': { url: '/assets/vfx-blood/slash-blue.png', fw: 192, fh: 144, cols: 4, count: 4, ax: 96, ay: 72 },
  'blood-slash-red': { url: '/assets/vfx-blood/slash-red.png', fw: 192, fh: 120, cols: 4, count: 4, ax: 96, ay: 60 },
  'blood-cross-h': { url: '/assets/vfx-blood/cross-h.png', fw: 192, fh: 96, cols: 4, count: 4, ax: 96, ay: 48 },
  'blood-cross-v': { url: '/assets/vfx-blood/cross-v.png', fw: 120, fh: 192, cols: 4, count: 4, ax: 60, ay: 96 },
  'blood-eruption': { url: '/assets/vfx-blood/eruption.png', fw: 192, fh: 144, cols: 4, count: 4, ax: 96, ay: 132 },
  'blood-crater': { url: '/assets/vfx-blood/crater.png', fw: 224, fh: 160, cols: 4, count: 4, ax: 112, ay: 148 },
  'blood-pool': { url: '/assets/vfx-blood/pool.png', fw: 224, fh: 128, cols: 4, count: 4, ax: 112, ay: 96 },
  'blood-claw': { url: '/assets/vfx-blood/claw.png', fw: 160, fh: 160, cols: 4, count: 4, ax: 80, ay: 80 },
  'tracer-hit': { url: '/assets/vfx-v2/tracer-hit.png', fw: 64, fh: 64, cols: 4, count: 4, ax: 32, ay: 32 },
  'charge-core': { url: '/assets/vfx-v2/charge-core.png', fw: 96, fh: 96, cols: 4, count: 4, ax: 48, ay: 48 },
  'beam-seg': { url: '/assets/vfx-v2/beam-seg.png', fw: 128, fh: 64, cols: 4, count: 4, ax: 64, ay: 32 },
  'nen-orb': { url: '/assets/vfx-v2/nen-orb.png', fw: 96, fh: 96, cols: 4, count: 4, ax: 48, ay: 48 },
  'nen-tiger': { url: '/assets/vfx-v2/nen-tiger.png', fw: 160, fh: 96, cols: 4, count: 4, ax: 80, ay: 48 },
  'nen-roar': { url: '/assets/vfx-v2/nen-roar.png', fw: 320, fh: 320, cols: 4, count: 4, ax: 160, ay: 160 },
  'nen-beam': { url: '/assets/vfx-v2/nen-beam.png', fw: 256, fh: 192, cols: 2, count: 2, ax: 0, ay: 96 },
  'nen-dragon': { url: '/assets/vfx-v2/nen-dragon.png', fw: 384, fh: 224, cols: 1, count: 1, ax: 192, ay: 112 },
  'nen-dragon-azure': { url: '/assets/vfx-v2/nen-dragon-azure.png', fw: 384, fh: 224, cols: 1, count: 1, ax: 192, ay: 112 },
  'nen-dragon-crimson': { url: '/assets/vfx-v2/nen-dragon-crimson.png', fw: 384, fh: 224, cols: 1, count: 1, ax: 192, ay: 112 },
  'nen-lion': { url: '/assets/vfx-v2/nen-lion.png', fw: 320, fh: 320, cols: 1, count: 1, ax: 160, ay: 160 },
  'nen-lotus': { url: '/assets/vfx-v2/nen-seal.png', fw: 280, fh: 280, cols: 1, count: 1, ax: 140, ay: 140 },
  'nen-dhead': { url: '/assets/vfx-v2/nen-dragonhead.png', fw: 267, fh: 267, cols: 1, count: 1, ax: 133, ay: 133 },
  'nen-vortex': { url: '/assets/vfx-v2/nen-vortex.png', fw: 267, fh: 267, cols: 1, count: 1, ax: 133, ay: 133 },
  'nen-pillar': { url: '/assets/vfx-v2/nen-pillar.png', fw: 267, fh: 267, cols: 1, count: 1, ax: 133, ay: 133 },
  'nen-petals': { url: '/assets/vfx-v2/nen-petals.png', fw: 267, fh: 267, cols: 1, count: 1, ax: 133, ay: 133 },
  'abyss-rift': { url: '/assets/vfx-v2/abyss-rift.png', fw: 282, fh: 352, cols: 1, count: 1, ax: 141, ay: 330 },
  'nen-bigorb': { url: '/assets/vfx-v2/nen-bigorb.png', fw: 256, fh: 256, cols: 1, count: 1, ax: 128, ay: 128 },
  'nen-dragonhead': { url: '/assets/vfx-v2/nen-dragonhead.png', fw: 320, fh: 224, cols: 1, count: 1, ax: 40, ay: 112 },
  'holy-arc': { url: '/assets/vfx-v2/holy-arc.png?v=1', fw: 192, fh: 192, cols: 1, count: 1, ax: 96, ay: 96 },
  'holy-hammer': { url: '/assets/vfx-v2/holy-hammer.png?v=1', fw: 192, fh: 192, cols: 1, count: 1, ax: 96, ay: 150 },
  'holy-pillar': { url: '/assets/vfx-v2/holy-pillar.png?v=1', fw: 192, fh: 192, cols: 1, count: 1, ax: 96, ay: 184 },
  'holy-seal': { url: '/assets/vfx-v2/holy-seal.png?v=1', fw: 192, fh: 192, cols: 1, count: 1, ax: 96, ay: 96 },
  'holy-spear': { url: '/assets/vfx-v2/holy-spear.png?v=1', fw: 192, fh: 192, cols: 1, count: 1, ax: 150, ay: 96 },
  'holy-burst': { url: '/assets/vfx-v2/holy-burst.png?v=1', fw: 192, fh: 192, cols: 1, count: 1, ax: 96, ay: 96 },
  'holy-buff-courage': { url: '/assets/icons-v2/hbless.png?v=6', fw: 160, fh: 160, cols: 1, count: 1, ax: 80, ay: 80 },
  'holy-buff-guardian': { url: '/assets/icons-v2/hfort.png?v=6', fw: 160, fh: 160, cols: 1, count: 1, ax: 80, ay: 80 },
  'holy-buff-wisdom': { url: '/assets/icons-v2/hwisdom.png?v=6', fw: 160, fh: 160, cols: 1, count: 1, ax: 80, ay: 80 },
  'holy-buff-angel': { url: '/assets/icons-v2/hangel.png?v=6', fw: 160, fh: 160, cols: 1, count: 1, ax: 80, ay: 80 },
}

const clips = new Map<string, VfxClip>()
let pending: Promise<void> | null = null

export function installVfxSheets(): Promise<void> {
  pending ??= load().catch((err: unknown) => {
    console.warn('新版特效没有换上', err)
  })
  return pending
}

export function vfxCount(name: string): number {
  return clips.get(name)?.frames.length ?? 0
}

export function drawVfx(
  ctx: CanvasRenderingContext2D,
  name: string,
  frame: number,
  x: number,
  y: number,
  scale: number,
  facing: number,
  alpha: number,
  additive: boolean,
  spin = 0,
  squash = 1,
): boolean {
  const clip = clips.get(name)
  if (!clip || clip.frames.length === 0 || alpha <= 0) return false
  const n = clip.frames.length
  const i = ((Math.floor(frame) % n) + n) % n
  ctx.save()
  ctx.imageSmoothingEnabled = false
  ctx.globalCompositeOperation = additive ? 'lighter' : 'source-over'
  ctx.globalAlpha = alpha
  ctx.translate(Math.round(x), Math.round(y))
  if (spin) ctx.rotate(spin)
  ctx.scale(facing < 0 ? -scale : scale, scale * squash)
  ctx.drawImage(clip.frames[i], Math.round(-clip.ax), Math.round(-clip.ay))
  ctx.restore()
  return true
}

async function load(): Promise<void> {
  await Promise.all(
    Object.entries(SPECS).map(async ([name, spec]) => {
      try {
        const img = await loadImage(spec.url)
        const clip = slice(img, spec)
        if (clip.frames.length === 0) return
        clips.set(name, clip)
        if (name === 'flame') clips.set('flame-plasma', shiftHue(clip, 0.48))
      } catch (err) {
        console.warn('特效缺张', name, err)
      }
    }),
  )
}

function slice(img: HTMLImageElement, spec: Spec): VfxClip {
  const indexes = spec.pick ?? Array.from({ length: spec.count }, (_, i) => i)
  const frames: HTMLCanvasElement[] = []
  for (const index of indexes) {
    const col = index % spec.cols
    const row = Math.floor(index / spec.cols)
    const sx = col * spec.fw
    const sy = row * spec.fh
    if (sx + spec.fw > img.width || sy + spec.fh > img.height) continue
    const canvas = document.createElement('canvas')
    canvas.width = spec.fw
    canvas.height = spec.fh
    const ctx = canvas.getContext('2d')
    if (!ctx) continue
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(img, sx, sy, spec.fw, spec.fh, 0, 0, spec.fw, spec.fh)
    frames.push(canvas)
  }
  return { frames, ax: spec.ax, ay: spec.ay }
}

function shiftHue(clip: VfxClip, turn: number): VfxClip {
  const frames = clip.frames.map((src) => {
    const canvas = document.createElement('canvas')
    canvas.width = src.width
    canvas.height = src.height
    const ctx = canvas.getContext('2d')
    if (!ctx) return src
    ctx.drawImage(src, 0, 0)
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const data = image.data
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 8) continue
      const [h, s, v] = rgbToHsv(data[i], data[i + 1], data[i + 2])
      const [r, g, b] = hsvToRgb((h + turn) % 1, s, v)
      data[i] = r
      data[i + 1] = g
      data[i + 2] = b
    }
    ctx.putImageData(image, 0, 0)
    return canvas
  })
  return { frames, ax: clip.ax, ay: clip.ay }
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const d = max - min
  let h = 0
  if (d > 0) {
    if (max === rn) h = ((gn - bn) / d) % 6
    else if (max === gn) h = (bn - rn) / d + 2
    else h = (rn - gn) / d + 4
    h /= 6
    if (h < 0) h += 1
  }
  const s = max === 0 ? 0 : d / max
  return [h, s, max]
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const c = v * s
  const hp = h * 6
  const x = c * (1 - Math.abs((hp % 2) - 1))
  const m = v - c
  let r = 0
  let g = 0
  let b = 0
  if (hp < 1) {
    r = c
    g = x
  } else if (hp < 2) {
    r = x
    g = c
  } else if (hp < 3) {
    g = c
    b = x
  } else if (hp < 4) {
    g = x
    b = c
  } else if (hp < 5) {
    r = x
    b = c
  } else {
    r = c
    b = x
  }
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)]
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`图片加载失败 ${url}`))
    img.src = url
  })
}
