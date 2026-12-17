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
