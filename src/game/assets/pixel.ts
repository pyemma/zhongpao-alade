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

/** Smooth illustrated sprite with one dark silhouette. */
export function fig(
  w: number,
  h: number,
  ax: number,
  ay: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
  radius = 5,
): SpriteAsset {
  const pad = radius + 2
  const spr = sprite(w + pad * 2, h + pad * 2, ax + pad, ay + pad, (ctx) => {
    ctx.imageSmoothingEnabled = true
    ctx.translate(pad, pad)
    draw(ctx)
  })
  const ctx = spr.image.getContext('2d')
  if (ctx) halo(ctx, spr.image.width, spr.image.height, radius)
  return spr
}

export function ell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot: number,
  mid: string,
  hi: string,
  lo: string,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  const g = ctx.createLinearGradient(-rx, -ry, rx * 0.45, ry)
  g.addColorStop(0, hi)
  g.addColorStop(0.42, mid)
  g.addColorStop(1, lo)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(0, 0, Math.max(0.6, rx), Math.max(0.6, ry), 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export function capsule(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r: number,
  mid: string,
  hi: string,
  lo: string,
): void {
  const ang = Math.atan2(y2 - y1, x2 - x1)
  const len = Math.max(1, Math.hypot(x2 - x1, y2 - y1))
  ctx.save()
  ctx.translate(x1, y1)
  ctx.rotate(ang)
  const g = ctx.createLinearGradient(0, -r, 0, r)
  g.addColorStop(0, hi)
  g.addColorStop(0.48, mid)
  g.addColorStop(1, lo)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, r, Math.PI / 2, Math.PI * 1.5)
  ctx.arc(len, 0, r, Math.PI * 1.5, Math.PI / 2)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.16)'
  ctx.beginPath()
  ctx.ellipse(len * 0.5, -r * 0.32, len * 0.28, r * 0.22, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function halo(ctx: CanvasRenderingContext2D, w: number, h: number, radius: number, color = INK): void {
  const img = ctx.getImageData(0, 0, w, h)
  const src = img.data
  const out = new Uint8ClampedArray(src)
  const n = parseInt(color.slice(1), 16)
  const R = (n >> 16) & 255
  const G = (n >> 8) & 255
  const B = n & 255
  const r2 = radius * radius
  const solid = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false
    return src[((y * w + x) << 2) + 3] > 20
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (solid(x, y)) continue
      let hit = false
      for (let dy = -radius; dy <= radius && !hit; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (dx * dx + dy * dy > r2) continue
          if (solid(x + dx, y + dy)) {
            hit = true
            break
          }
        }
      }
      if (!hit) continue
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
