import { useEffect, useRef } from 'react'
import { assets } from '../game/assets/AssetRegistry'
import { bodyKey, frameKey } from '../game/assets/cc0'
import { drawPortrait } from '../game/assets/sprites'

export function PixIcon({ id, size = 32 }: { id: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const dpr = Math.max(1, Math.min(2, Math.round(window.devicePixelRatio || 1)))
    canvas.width = size * dpr
    canvas.height = size * dpr
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.imageSmoothingEnabled = false
      const spr = assets.get(id)
      const box = opaqueBox(spr.image)
      const w = Math.max(1, box.x1 - box.x0 + 1)
      const h = Math.max(1, box.y1 - box.y0 + 1)
      const sc = Math.min((size * dpr) / w, (size * dpr) / h)
      const dw = w * sc
      const dh = h * sc
      ctx.drawImage(spr.image, box.x0, box.y0, w, h, (size * dpr - dw) / 2, (size * dpr - dh) / 2, dw, dh)
    }
    draw()
    return assets.subscribe(draw)
  }, [id, size])
  return <canvas ref={ref} className="pix" width={size} height={size} />
}

function opaqueBox(image: HTMLCanvasElement): { x0: number; y0: number; x1: number; y1: number } {
  const ctx = image.getContext('2d')
  if (!ctx) return { x0: 0, y0: 0, x1: image.width - 1, y1: image.height - 1 }
  const { data, width, height } = ctx.getImageData(0, 0, image.width, image.height)
  let x0 = width
  let y0 = height
  let x1 = 0
  let y1 = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 20) continue
      if (x < x0) x0 = x
      if (y < y0) y0 = y
      if (x > x1) x1 = x
      if (y > y1) y1 = y
    }
  }
  if (x1 < x0) return { x0: 0, y0: 0, x1: width - 1, y1: height - 1 }
  return { x0, y0, x1, y1 }
}

export function HeroStage() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    let raf = 0
    const loop = (t: number) => {
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.imageSmoothingEnabled = false
        drawPortrait(ctx, canvas.width, canvas.height, t)
        const body = bodyKey()
        const pose = frameKey(Math.floor(t / 500) % 2 === 0 ? `${body}.idle` : `${body}.run1`, t / 1000)
        const spr = assets.get(pose)
        const left = spr.ax
        const right = Math.max(1, spr.image.width - spr.ax)
        const sc = Math.min((canvas.height - 16) / spr.ay, (canvas.width - 10) / (left + right))
        ctx.save()
        ctx.translate(5 + left * sc, canvas.height - 4)
        ctx.scale(sc, sc)
        ctx.drawImage(spr.image, -spr.ax, -spr.ay)
        ctx.restore()
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])
  return <canvas ref={ref} className="hero" width={230} height={132} />
}
