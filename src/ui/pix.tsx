import { useEffect, useRef } from 'react'
import { assets } from '../game/assets/AssetRegistry'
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
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(assets.get(id).image, 0, 0, size * dpr, size * dpr)
  }, [id, size])
  return <canvas ref={ref} className="pix" width={size} height={size} />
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
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        drawPortrait(ctx, canvas.width, canvas.height, t)
        const pose = ['player.idle', 'player.idle', 'player.run1', 'player.run2'][Math.floor(t / 180) % 4]
        const spr = assets.get(pose)
        const sc = Math.min(150 / spr.image.width, 116 / spr.ay)
        ctx.save()
        ctx.translate(canvas.width * 0.36, canvas.height - 8)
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
