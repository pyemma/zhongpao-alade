export interface SpriteAsset {
  image: HTMLCanvasElement
  ax: number
  ay: number
}

export interface SpriteSink {
  register(key: string, spr: SpriteAsset): void
}

export const INK = '#14121a'

export function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  return { canvas, ctx }
}

export function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(x | 0, y | 0, w | 0, h | 0)
}

export function box(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  ink = INK,
): void {
  ctx.fillStyle = ink
  ctx.fillRect((x | 0) - 1, (y | 0) - 1, (w | 0) + 2, (h | 0) + 2)
  ctx.fillStyle = fill
  ctx.fillRect(x | 0, y | 0, w | 0, h | 0)
}

export function sprite(w: number, h: number, ax: number, ay: number, draw: (ctx: CanvasRenderingContext2D) => void): SpriteAsset {
  const { canvas, ctx } = makeCanvas(w, h)
  draw(ctx)
  return { image: canvas, ax, ay }
}

/** Fill, then trace a single dark silhouette. Padding keeps the outline from clipping. */
export function art(w: number, h: number, ax: number, ay: number, draw: (ctx: CanvasRenderingContext2D) => void): SpriteAsset {
  const pad = 2
  const spr = sprite(w + pad * 2, h + pad * 2, ax + pad, ay + pad, (ctx) => {
    ctx.translate(pad, pad)
    draw(ctx)
  })
  const ctx = spr.image.getContext('2d')
  if (ctx) outline(ctx, spr.image.width, spr.image.height)
  return spr
}

export function plate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  mid: string,
  hi: string,
  lo: string,
): void {
  rect(ctx, x, y, w, h, mid)
  if (h > 3) rect(ctx, x, y, w, Math.max(1, (h / 3) | 0), hi)
  if (w > 3) rect(ctx, x, y, 1, h, hi)
  rect(ctx, x, y + h - Math.max(1, (h / 4) | 0), w, Math.max(1, (h / 4) | 0), lo)
}

export function outline(ctx: CanvasRenderingContext2D, w: number, h: number, color = INK): void {
  const img = ctx.getImageData(0, 0, w, h)
  const src = img.data
  const out = new Uint8ClampedArray(src)
  const n = parseInt(color.slice(1), 16)
  const R = (n >> 16) & 255
  const G = (n >> 8) & 255
  const B = n & 255
  const solid = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false
    return src[((y * w + x) << 2) + 3] > 24
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (solid(x, y)) continue
      if (!(solid(x + 1, y) || solid(x - 1, y) || solid(x, y + 1) || solid(x, y - 1))) continue
      const i = (y * w + x) << 2
      out[i] = R
      out[i + 1] = G
      out[i + 2] = B
      out[i + 3] = 255
    }
  }
  img.data.set(out)
  ctx.putImageData(img, 0, 0)
}

/** Recolor by brightness so the silhouette and shading stay readable. */
export function shadeSprite(src: SpriteAsset, hex: string): SpriteAsset {
  const c = document.createElement('canvas')
  c.width = src.image.width
  c.height = src.image.height
  const ctx = c.getContext('2d')!
  ctx.drawImage(src.image, 0, 0)
  const img = ctx.getImageData(0, 0, c.width, c.height)
  const d = img.data
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue
    const lum = (d[i] * 0.25 + d[i + 1] * 0.6 + d[i + 2] * 0.15) / 255
    // Blend the species tint with the original palette so detailed
    // generated sprites keep their metal, leather, and glow colors.
    d[i] = Math.min(255, Math.round(d[i] * 0.58 + lum * r * 1.35 * 0.42))
    d[i + 1] = Math.min(255, Math.round(d[i + 1] * 0.58 + lum * g * 1.35 * 0.42))
    d[i + 2] = Math.min(255, Math.round(d[i + 2] * 0.58 + lum * b * 1.35 * 0.42))
  }
  ctx.putImageData(img, 0, 0)
  return { image: c, ax: src.ax, ay: src.ay }
}

export function tintSprite(src: SpriteAsset, hex: string): SpriteAsset {
  const c = document.createElement('canvas')
  c.width = src.image.width
  c.height = src.image.height
  const ctx = c.getContext('2d')!
  ctx.drawImage(src.image, 0, 0)
  const img = ctx.getImageData(0, 0, c.width, c.height)
  const d = img.data
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue
    d[i] = r
    d[i + 1] = g
    d[i + 2] = b
  }
  ctx.putImageData(img, 0, 0)
  return { image: c, ax: src.ax, ay: src.ay }
}
