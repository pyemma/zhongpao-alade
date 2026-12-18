/**
 * CC0 pixel VFX sheets in `public/assets/vfx/`.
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
  'muzzle-fire': { url: '/assets/vfx/muzzle-fire.png', fw: 80, fh: 80, cols: 3, count: 3, ax: 20, ay: 30 },
  'muzzle-ion': { url: '/assets/vfx/muzzle-ion.png', fw: 80, fh: 80, cols: 3, count: 3, ax: 20, ay: 30 },
  'torch-fire': { url: '/assets/vfx/torch-fire.png', fw: 42, fh: 42, cols: 3, count: 3, ax: 21, ay: 21 },
  'torch-ion': { url: '/assets/vfx/torch-ion.png', fw: 42, fh: 42, cols: 3, count: 3, ax: 21, ay: 21 },
  slash: { url: '/assets/vfx/slash.png', fw: 96, fh: 96, cols: 4, count: 4, ax: 48, ay: 48 },
  charged: { url: '/assets/vfx/charged.png', fw: 63, fh: 48, cols: 6, count: 6, ax: 40, ay: 24 },
  pulse: { url: '/assets/vfx/pulse.png', fw: 63, fh: 32, cols: 4, count: 4, ax: 36, ay: 17 },
  hits: { url: '/assets/vfx/hits.png', fw: 32, fh: 32, cols: 7, count: 7, ax: 16, ay: 16 },
  'sv-explosion': { url: '/assets/vfx/sv-explosion.png', fw: 112, fh: 128, cols: 9, count: 9, ax: 56, ay: 72 },
  'explosion-large': { url: '/assets/vfx/explosion-large.png', fw: 128, fh: 128, cols: 6, count: 6, ax: 64, ay: 64 },
  'explosion-medium': { url: '/assets/vfx/explosion-medium.png', fw: 64, fh: 64, cols: 6, count: 6, ax: 32, ay: 32 },
  flame: {
    url: '/assets/vfx/fx-flame.png',
    fw: 100,
    fh: 100,
    cols: 7,
    count: 49,
    ax: 52,
    ay: 54,
    pick: [14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24],
  },
  lightning: {
    url: '/assets/vfx/fx-lightning.png',
    fw: 100,
    fh: 100,
    cols: 7,
    count: 49,
    ax: 49,
    ay: 62,
    pick: [14, 15, 16, 17, 18, 19, 20],
  },
  shock: {
    url: '/assets/vfx/fx-shock.png',
    fw: 100,
    fh: 100,
    cols: 6,
    count: 36,
    ax: 50,
    ay: 52,
    pick: Array.from({ length: 30 }, (_, i) => i + 1),
  },
  ring: { url: '/assets/vfx/fx-ring.png', fw: 100, fh: 100, cols: 8, count: 8, ax: 50, ay: 55 },
  bolt: { url: '/assets/vfx/bolt.png', fw: 96, fh: 128, cols: 4, count: 4, ax: 48, ay: 64 },
  'flame-jet': { url: '/assets/vfx/flame-jet.png', fw: 184, fh: 104, cols: 4, count: 19, ax: 30, ay: 60 },
  'flame-jet-ion': { url: '/assets/vfx/flame-jet-ion.png', fw: 184, fh: 104, cols: 4, count: 19, ax: 30, ay: 60 },
  'black-hole': { url: '/assets/vfx/black-hole.png', fw: 200, fh: 200, cols: 4, count: 16, ax: 100, ay: 100 },
}

const clips = new Map<string, VfxClip>()
let pending: Promise<void> | null = null

export function installVfxSheets(): Promise<void> {
  pending ??= load().catch((err: unknown) => {
    console.warn('CC0 特效没有换上', err)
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
