import { assets } from '../assets/AssetRegistry'
import type { SpriteAsset } from '../assets/pixel'
import {
  FONT,
  GROUND_FAR,
  GROUND_NEAR,
  ROOM_W,
  ROOM_Z0,
  ROOM_Z1,
  VIEW_H,
  VIEW_W,
  clamp,
} from '../consts'
import { RARITY_COLOR } from '../types'
import type { Actor, Bullet } from '../types'
import { enemyFrame, frameKey } from '../assets/cc0'
import { LAUNCHER } from '../assets/sprites'
import type { Game } from './game'

export function project(x: number, z: number, y: number, cam: number): { sx: number; sy: number; gy: number; depth: number } {
  const t = clamp((z - ROOM_Z0) / (ROOM_Z1 - ROOM_Z0), 0, 1)
  const u = t * (0.62 + 0.38 * t)
  const gy = GROUND_FAR + (GROUND_NEAR - GROUND_FAR) * u
  const depth = 0.78 + u * 0.46
  const spread = 0.78 + u * 0.44
  const sx = VIEW_W / 2 + (x - cam - VIEW_W / 2) * spread
  return { sx, sy: gy - y * depth, gy, depth }
}

function blit(ctx: CanvasRenderingContext2D, spr: SpriteAsset, sx: number, feet: number, scale: number, flip: boolean): void {
  ctx.save()
  ctx.translate(Math.round(sx), Math.round(feet))
  ctx.scale((flip ? -1 : 1) * scale, scale)
  ctx.drawImage(spr.image, Math.round(-spr.ax), Math.round(-spr.ay))
  ctx.restore()
}

function blitKey(
  ctx: CanvasRenderingContext2D,
  key: string,
  sx: number,
  feet: number,
  scale: number,
  flip: boolean,
  outline?: string,
): void {
  if (outline) {
    const tinted = assets.tint(key, outline)
    blit(ctx, tinted, sx - 1, feet, scale, flip)
    blit(ctx, tinted, sx + 1, feet, scale, flip)
    blit(ctx, tinted, sx, feet - 1, scale, flip)
    blit(ctx, tinted, sx, feet + 1, scale, flip)
  }
  blit(ctx, assets.get(key), sx, feet, scale, flip)
}

export function renderGame(canvas: HTMLCanvasElement, g: Game): void {
  const dpr = Math.max(1, Math.min(2, Math.round(window.devicePixelRatio || 1)))
  if (canvas.width !== VIEW_W * dpr || canvas.height !== VIEW_H * dpr) {
    canvas.width = VIEW_W * dpr
    canvas.height = VIEW_H * dpr
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.imageSmoothingEnabled = false
  const cam = Math.round(g.cam)
  ctx.save()
  ctx.translate(Math.round(g.shakeX), Math.round(g.shakeY))
  drawDiorama(ctx, g.theme, cam, g.time, g.roomIndex)
  drawFloorGrid(ctx, cam, g.theme)

  for (const w of g.warnings) drawWarning(ctx, w, cam, g.time)
  if (g.portalOn) drawPortal(ctx, cam, g.time, true)
  else if (!g.bossRoom) drawPortal(ctx, cam, g.time, false)

  for (const loot of g.loots) drawBeam(ctx, loot.x, loot.z, cam, loot.item.rarity, g.time)

  const drawables: { z: number; draw: () => void }[] = []
  for (const ghost of g.ghosts) {
    drawables.push({
      z: ghost.z - 2,
      draw: () => {
        const p = project(ghost.x, ghost.z, ghost.y, cam)
        ctx.globalAlpha = clamp(ghost.life / 0.16, 0, 0.45)
        blitKey(ctx, frameKey(ghost.pose, g.time), p.sx, p.sy, LAUNCHER.scale * p.depth, ghost.facing < 0)
        ctx.globalAlpha = 1
      },
    })
  }
  for (const a of g.actors) {
    if (a.team === 'player') continue
    drawables.push({
      z: a.z,
      draw: () => drawActor(ctx, a, cam, g.time),
    })
  }
  if (g.player && g.phase !== 'town') {
    drawables.push({
      z: g.player.z,
      draw: () => drawPlayer(ctx, g, cam),
    })
  }
  for (const b of g.bullets) {
    drawables.push({
      z: b.z,
      draw: () => drawBullet(ctx, b, cam, g.time),
    })
  }
  for (const loot of g.loots) {
    drawables.push({
      z: loot.z,
      draw: () => drawLoot(ctx, loot.x, loot.z, loot.y, cam, loot.item.rarity),
    })
  }
  drawables.sort((a, b) => a.z - b.z)
  for (const d of drawables) d.draw()

  drawCastFx(ctx, g, cam)
  for (const beam of g.beams) drawBeamFx(ctx, beam, cam, g.time)
  for (const boom of g.booms) drawBoom(ctx, boom, cam)
  for (const arc of g.arcs) drawArc(ctx, arc, cam, g.time)
  for (const p of g.particles) {
    const pr = project(p.x, p.z, p.y, cam)
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1)
    ctx.fillStyle = p.color
    ctx.fillRect(Math.round(pr.sx), Math.round(pr.sy), p.size, p.size)
  }
  ctx.globalAlpha = 1

  ctx.font = `800 13px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const t of g.texts) {
    const pr = project(t.x, t.z, t.y, cam)
    ctx.globalAlpha = clamp(t.life / (t.max * 0.35), 0, 1)
    ctx.lineWidth = 3
    ctx.strokeStyle = '#140c08'
    ctx.font = `800 ${t.size}px ${FONT}`
    ctx.strokeText(t.text, pr.sx, pr.sy)
    ctx.fillStyle = t.color
    ctx.fillText(t.text, pr.sx, pr.sy)
  }
  ctx.globalAlpha = 1

  for (const loot of g.loots) {
    if (loot.item.rarity !== 'epic' && loot.item.rarity !== 'unique') continue
    const pr = project(loot.x, loot.z, 18, cam)
    ctx.font = `700 12px ${FONT}`
    ctx.fillStyle = RARITY_COLOR[loot.item.rarity]
    ctx.strokeStyle = '#140c08'
    ctx.lineWidth = 3
    ctx.strokeText(loot.item.name, pr.sx, pr.gy - 28)
    ctx.fillText(loot.item.name, pr.sx, pr.gy - 28)
  }

  if (g.cutin > 0) drawCutin(ctx, g)
  ctx.restore()
  drawGrade(ctx, g.theme, g.time)

  if (g.flash > 0) {
    ctx.fillStyle = `rgba(255,244,220,${clamp(g.flash, 0, 0.45)})`
    ctx.fillRect(0, 0, VIEW_W, VIEW_H)
  }
  if (g.fade > 0) {
    ctx.fillStyle = `rgba(0,0,0,${clamp(g.fade, 0, 1)})`
    ctx.fillRect(0, 0, VIEW_W, VIEW_H)
  }
}

function drawBackdrop(ctx: CanvasRenderingContext2D, theme: 'forest' | 'factory', cam: number, time: number, room: number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_FAR + 30)
  if (theme === 'forest') {
    sky.addColorStop(0, '#12182c')
    sky.addColorStop(0.45, '#24344c')
    sky.addColorStop(0.78, '#4a5a48')
    sky.addColorStop(1, '#6a6848')
  } else {
    sky.addColorStop(0, '#0c1018')
    sky.addColorStop(0.55, '#1a2030')
    sky.addColorStop(1, '#3a2a24')
  }
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, VIEW_W, VIEW_H)

  if (theme === 'forest') drawForestSky(ctx, cam, time, room)
  else drawFactorySky(ctx, cam, time, room)
}

function drawForestSky(ctx: CanvasRenderingContext2D, cam: number, time: number, room: number): void {
  for (let i = 0; i < 48; i++) {
    const x = (i * 137 + room * 20) % VIEW_W
    const y = (i * 47) % 78
    ctx.fillStyle = i % 6 === 0 ? '#fff6e0' : '#c5d0e4'
    ctx.globalAlpha = 0.35 + (i % 4) * 0.12 + Math.sin(time * 1.6 + i) * 0.08
    ctx.fillRect(x, y, i % 9 === 0 ? 2 : 1, 1)
  }
  ctx.globalAlpha = 1
  const moon = 720 - room * 30
  const glow = ctx.createRadialGradient(moon, 46, 4, moon, 46, 46)
  glow.addColorStop(0, 'rgba(255, 236, 196, 0.55)')
  glow.addColorStop(1, 'rgba(255, 236, 196, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(moon - 50, 0, 100, 100)
  ctx.fillStyle = '#f4ecd4'
  ctx.beginPath()
  ctx.arc(moon, 46, 16, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#d9d0b4'
  ctx.beginPath()
  ctx.arc(moon - 4, 42, 3, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#12182c'
  ctx.beginPath()
  ctx.arc(moon + 7, 44, 13, 0, Math.PI * 2)
  ctx.fill()

  const ridge = -((cam * 0.12) % 220)
  ctx.fillStyle = '#1a2838'
  ctx.beginPath()
  ctx.moveTo(0, GROUND_FAR - 8)
  for (let x = 0; x <= VIEW_W + 40; x += 40) {
    const h = 36 + Math.sin((x + ridge) * 0.02) * 18 + ((x / 40 + room) % 3) * 8
    ctx.lineTo(x, GROUND_FAR - 28 - h)
  }
  ctx.lineTo(VIEW_W, GROUND_FAR - 8)
  ctx.fill()

  const far = -((cam * 0.28 + room * 50) % 200)
  ctx.fillStyle = '#15261c'
  for (let i = -1; i < 8; i++) {
    const x = far + i * 200
    pine(ctx, x + 20, GROUND_FAR - 6, 34, 78)
    pine(ctx, x + 70, GROUND_FAR - 2, 22, 56)
    ctx.fillStyle = '#243428'
    ctx.fillRect(x + 120, GROUND_FAR - 52, 18, 52)
    ctx.beginPath()
    ctx.moveTo(x + 110, GROUND_FAR - 48)
    ctx.lineTo(x + 129, GROUND_FAR - 78)
    ctx.lineTo(x + 148, GROUND_FAR - 48)
    ctx.fill()
    ctx.fillStyle = '#15261c'
  }

  const mid = -((cam * 0.55) % 160)
  for (let i = -1; i < 9; i++) {
    const x = mid + i * 160 + (room % 2) * 24
    ruin(ctx, x, GROUND_FAR)
    pine(ctx, x + 90, GROUND_FAR + 4, 18, 48)
  }
  ctx.fillStyle = 'rgba(180, 190, 160, 0.18)'
  ctx.fillRect(0, GROUND_FAR - 16, VIEW_W, 22)
  ctx.fillStyle = 'rgba(255, 236, 196, 0.07)'
  ctx.beginPath()
  ctx.moveTo(moon - 30, 30)
  ctx.lineTo(moon - 80, GROUND_FAR)
  ctx.lineTo(moon + 180, GROUND_FAR)
  ctx.lineTo(moon + 24, 30)
  ctx.fill()
}

let diorama: HTMLCanvasElement | null = null
let dioramaSoft: HTMLCanvasElement | null = null

function drawDiorama(
  ctx: CanvasRenderingContext2D,
  theme: 'forest' | 'factory',
  cam: number,
  time: number,
  room: number,
): void {
  const hw = Math.round(VIEW_W / 3)
  const hh = Math.round(VIEW_H / 3)
  if (!diorama || !dioramaSoft || diorama.width !== hw) {
    diorama = document.createElement('canvas')
    diorama.width = hw
    diorama.height = hh
    dioramaSoft = document.createElement('canvas')
    dioramaSoft.width = hw
    dioramaSoft.height = hh
  }
  const back = diorama.getContext('2d')
  const soft = dioramaSoft.getContext('2d')
  if (!back || !soft) {
    drawBackdrop(ctx, theme, cam, time, room)
    return
  }
  back.setTransform(hw / VIEW_W, 0, 0, hh / VIEW_H, 0, 0)
  back.clearRect(0, 0, VIEW_W, VIEW_H)
  back.imageSmoothingEnabled = true
  drawBackdrop(back, theme, cam, time, room)
  soft.setTransform(1, 0, 0, 1, 0, 0)
  soft.clearRect(0, 0, hw, hh)
  soft.filter = 'blur(1.6px)'
  soft.drawImage(diorama, 0, 0)
  soft.filter = 'none'
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(dioramaSoft, 0, 0, VIEW_W, VIEW_H)
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.22
  ctx.drawImage(dioramaSoft, -18, -12, VIEW_W + 36, VIEW_H + 24)
  ctx.restore()
  ctx.imageSmoothingEnabled = false
}

function drawGrade(ctx: CanvasRenderingContext2D, theme: 'forest' | 'factory', time: number): void {
  ctx.save()
  const spot = ctx.createRadialGradient(VIEW_W * 0.4, 280, 30, VIEW_W * 0.42, 300, 260)
  spot.addColorStop(0, theme === 'forest' ? 'rgba(255, 214, 160, 0.14)' : 'rgba(255, 150, 80, 0.12)')
  spot.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = spot
  ctx.fillRect(0, GROUND_FAR, VIEW_W, VIEW_H - GROUND_FAR)
  for (let i = 0; i < 16; i++) {
    const x = (i * 149 + time * 14) % (VIEW_W + 24) - 12
    const y = 90 + ((i * 67) % 250) + Math.sin(time * 0.7 + i) * 5
    ctx.globalAlpha = 0.12 + (i % 4) * 0.06
    ctx.fillStyle = theme === 'forest' ? '#fff1c4' : '#ffd0a4'
    ctx.fillRect(x, y, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1)
  }
  ctx.globalAlpha = 1
  const vig = ctx.createRadialGradient(VIEW_W / 2, 230, 140, VIEW_W / 2, 250, 640)
  vig.addColorStop(0, 'rgba(0,0,0,0)')
  vig.addColorStop(0.62, 'rgba(0,0,0,0.05)')
  vig.addColorStop(1, 'rgba(6, 4, 10, 0.62)')
  ctx.fillStyle = vig
  ctx.fillRect(0, 0, VIEW_W, VIEW_H)
  ctx.restore()
}

function pine(ctx: CanvasRenderingContext2D, x: number, ground: number, w: number, h: number): void {
  ctx.fillStyle = '#101c16'
  ctx.fillRect(x + w * 0.4, ground - h * 0.35, Math.max(2, w * 0.16), h * 0.35)
  ctx.fillStyle = '#1c3326'
  ctx.beginPath()
  ctx.moveTo(x, ground - h * 0.35)
  ctx.lineTo(x + w / 2, ground - h)
  ctx.lineTo(x + w, ground - h * 0.35)
  ctx.fill()
  ctx.fillStyle = '#243e2e'
  ctx.beginPath()
  ctx.moveTo(x + w * 0.12, ground - h * 0.55)
  ctx.lineTo(x + w / 2, ground - h * 0.95)
  ctx.lineTo(x + w * 0.88, ground - h * 0.55)
  ctx.fill()
}

function ruin(ctx: CanvasRenderingContext2D, x: number, ground: number): void {
  ctx.fillStyle = '#3a4038'
  ctx.fillRect(x, ground - 46, 10, 46)
  ctx.fillRect(x + 34, ground - 38, 10, 38)
  ctx.fillRect(x + 4, ground - 48, 36, 8)
  ctx.fillStyle = '#4a5648'
  ctx.fillRect(x + 2, ground - 44, 3, 20)
  ctx.fillStyle = '#2a3228'
  ctx.beginPath()
  ctx.arc(x + 22, ground - 28, 12, Math.PI, 0)
  ctx.fill()
  ctx.fillStyle = '#1a221c'
  ctx.fillRect(x + 14, ground - 28, 16, 28)
  ctx.fillStyle = '#3d6a32'
  ctx.fillRect(x + 8, ground - 18, 3, 12)
  ctx.fillRect(x + 30, ground - 24, 2, 16)
}

function drawFactorySky(ctx: CanvasRenderingContext2D, cam: number, time: number, room: number): void {
  const glow = ctx.createRadialGradient(180 + room * 40, GROUND_FAR, 10, 220, GROUND_FAR - 20, 180)
  glow.addColorStop(0, 'rgba(255, 120, 40, 0.28)')
  glow.addColorStop(1, 'rgba(255, 120, 40, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 40, 420, GROUND_FAR)
  const ox = -((cam * 0.35) % 180)
  for (let i = -1; i < 8; i++) {
    const x = ox + i * 180
    ctx.fillStyle = '#1a2030'
    ctx.fillRect(x, 28, 150, GROUND_FAR - 28)
    ctx.fillStyle = '#242c3c'
    ctx.fillRect(x + 6, 36, 138, GROUND_FAR - 44)
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const wx = x + 18 + c * 42
        const wy = 48 + r * 28
        ctx.fillStyle = '#0e1218'
        ctx.fillRect(wx, wy, 26, 16)
        const lit = (i + c + r + room) % 3 !== 0
        ctx.fillStyle = lit ? (c === 1 ? 'rgba(255,170,70,0.55)' : 'rgba(120,190,255,0.35)') : '#1a2230'
        ctx.globalAlpha = lit ? 0.45 + Math.sin(time * 2 + i + c) * 0.15 : 1
        ctx.fillRect(wx + 2, wy + 2, 22, 12)
        ctx.globalAlpha = 1
      }
    }
    ctx.fillStyle = '#3a4454'
    ctx.fillRect(x + 148, 8, 14, GROUND_FAR - 8)
    ctx.fillStyle = '#5a4634'
    ctx.fillRect(x + 160, GROUND_FAR - 36, 8, 8)
    ctx.fillRect(x + 168, GROUND_FAR - 28, 8, 8)
  }
  ctx.strokeStyle = '#4a4038'
  ctx.lineWidth = 4
  const py = -((cam * 0.5) % 90)
  for (let i = -1; i < 14; i++) {
    const x = py + i * 90
    ctx.beginPath()
    ctx.moveTo(x, 18)
    ctx.lineTo(x + 40, 18)
    ctx.lineTo(x + 40, 34)
    ctx.stroke()
  }
  ctx.fillStyle = '#2a241c'
  ctx.fillRect(0, GROUND_FAR - 14, VIEW_W, 16)
  ctx.fillStyle = '#6a5438'
  ctx.fillRect(0, GROUND_FAR - 14, VIEW_W, 3)
}

function drawFloorGrid(ctx: CanvasRenderingContext2D, cam: number, theme: 'forest' | 'factory'): void {
  const far = project(0, ROOM_Z0, 0, cam)
  const near = project(0, ROOM_Z1, 0, cam)
  ctx.fillStyle = theme === 'forest' ? '#241f1a' : '#1c2028'
  ctx.fillRect(0, far.gy - 2, VIEW_W, VIEW_H - far.gy + 2)
  const bands = 11
  const tile = 84
  const x0 = Math.floor((cam - 280) / tile) * tile
  const x1 = cam + VIEW_W + 280
  for (let i = 0; i < bands; i++) {
    const z0 = ROOM_Z0 + ((ROOM_Z1 - ROOM_Z0) * i) / bands
    const z1 = ROOM_Z0 + ((ROOM_Z1 - ROOM_Z0) * (i + 1)) / bands
    for (let x = x0; x < x1; x += tile) {
      const a = project(x, z0, 0, cam)
      const b = project(x + tile, z0, 0, cam)
      const c = project(x + tile, z1, 0, cam)
      const d = project(x, z1, 0, cam)
      const alt = (Math.floor(x / tile) + i) % 2 === 0
      if (theme === 'forest') ctx.fillStyle = alt ? '#3c342b' : '#312b25'
      else ctx.fillStyle = alt ? '#353b48' : '#2a303a'
      ctx.beginPath()
      ctx.moveTo(a.sx, a.gy)
      ctx.lineTo(b.sx, b.gy)
      ctx.lineTo(c.sx, c.gy)
      ctx.lineTo(d.sx, d.gy)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = theme === 'forest' ? 'rgba(16,12,8,0.28)' : 'rgba(8,10,14,0.32)'
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.strokeStyle = alt ? 'rgba(255,244,220,0.07)' : 'rgba(0,0,0,0.25)'
      ctx.beginPath()
      ctx.moveTo(a.sx, a.gy + 1)
      ctx.lineTo(b.sx, b.gy + 1)
      ctx.stroke()
      const specks = 2 + ((i + Math.floor(x / tile)) % 2)
      for (let s = 0; s < specks; s++) {
        const fx = x + 8 + ((i * 19 + s * 31 + Math.floor(x / tile) * 7) % (tile - 16))
        const fz = z0 + 2 + ((s * 5 + i * 3) % Math.max(3, z1 - z0 - 3))
        const p = project(fx, fz, 0, cam)
        ctx.fillStyle = theme === 'forest' ? 'rgba(20,16,12,0.35)' : 'rgba(180,190,210,0.08)'
        ctx.fillRect(p.sx | 0, p.gy | 0, s === 0 ? 3 : 2, 1)
      }
    }
  }
  ctx.fillStyle = theme === 'forest' ? '#4a6238' : '#6a4634'
  ctx.fillRect(0, far.gy - 3, VIEW_W, 4)
  ctx.fillStyle = theme === 'forest' ? '#2e3a28' : '#3a2c28'
  ctx.fillRect(0, far.gy + 1, VIEW_W, 2)
  const fog = ctx.createLinearGradient(0, near.gy - 24, 0, VIEW_H)
  fog.addColorStop(0, 'rgba(0,0,0,0)')
  fog.addColorStop(1, 'rgba(0,0,0,0.28)')
  ctx.fillStyle = fog
  ctx.fillRect(0, near.gy - 8, VIEW_W, VIEW_H - near.gy + 8)
  if (theme === 'factory') {
    const z = ROOM_Z1 - 26
    const start = Math.floor((cam - 200) / 96) * 96
    ctx.fillStyle = '#e2c15a'
    for (let x = start; x < cam + VIEW_W + 200; x += 96) {
      const a = project(x, z, 0, cam)
      const b = project(x + 40, z, 0, cam)
      const c = project(x + 40, z + 7, 0, cam)
      const d = project(x, z + 7, 0, cam)
      ctx.beginPath()
      ctx.moveTo(a.sx, a.gy)
      ctx.lineTo(b.sx, b.gy)
      ctx.lineTo(c.sx, c.gy)
      ctx.lineTo(d.sx, d.gy)
      ctx.fill()
    }
  }
}

function drawWarning(
  ctx: CanvasRenderingContext2D,
  w: { x: number; z: number; rx: number; rz: number; t: number; delay: number; color: string },
  cam: number,
  time: number,
): void {
  const c = project(w.x, w.z, 0, cam)
  const pulse = 0.35 + Math.sin(time * 18) * 0.15 + clamp(w.t / w.delay, 0, 1) * 0.3
  ctx.save()
  ctx.translate(c.sx, c.gy)
  ctx.scale(1, 0.55)
  ctx.beginPath()
  ctx.ellipse(0, 0, w.rx, w.rz, 0, 0, Math.PI * 2)
  ctx.fillStyle = w.color
  ctx.globalAlpha = pulse * 0.45
  ctx.fill()
  ctx.globalAlpha = 0.9
  ctx.lineWidth = 2
  ctx.strokeStyle = w.color
  ctx.stroke()
  ctx.restore()
}

function drawPortal(ctx: CanvasRenderingContext2D, cam: number, time: number, open: boolean): void {
  const c = project(ROOM_W - 130, 155, 0, cam)
  if (c.sx < -40 || c.sx > VIEW_W + 40) return
  ctx.save()
  ctx.translate(c.sx, c.gy)
  ctx.fillStyle = open ? '#d7b56a' : '#3a3a44'
  ctx.fillRect(-16, -78, 8, 78)
  ctx.fillRect(16, -78, 8, 78)
  ctx.fillRect(-16, -86, 40, 8)
  ctx.scale(1, 0.55)
  ctx.beginPath()
  ctx.ellipse(4, 0, 26, 18, 0, 0, Math.PI * 2)
  ctx.fillStyle = open ? `rgba(120, 220, 255, ${0.35 + Math.sin(time * 6) * 0.15})` : 'rgba(0,0,0,0.35)'
  ctx.fill()
  if (open) {
    ctx.strokeStyle = '#e9fbff'
    ctx.lineWidth = 2
    ctx.stroke()
  }
  ctx.restore()
  ctx.fillStyle = open ? '#e7f8ff' : '#8a8478'
  ctx.font = `700 12px ${FONT}`
  ctx.textAlign = 'center'
  ctx.fillText(open ? '入口' : '封印', c.sx + 4, c.gy - 96)
}

function drawBeam(ctx: CanvasRenderingContext2D, x: number, z: number, cam: number, rarity: string, time: number): void {
  if (rarity !== 'epic' && rarity !== 'unique') return
  const c = project(x, z, 0, cam)
  const epic = rarity === 'epic'
  const h = epic ? c.gy : c.gy * 0.72
  const col = epic ? '255, 210, 90' : '255, 130, 210'
  const grad = ctx.createLinearGradient(c.sx, c.gy, c.sx, c.gy - h)
  grad.addColorStop(0, `rgba(${col},0.05)`)
  grad.addColorStop(0.2, `rgba(${col},0.75)`)
  grad.addColorStop(1, `rgba(${col},0.05)`)
  ctx.fillStyle = grad
  ctx.globalAlpha = 0.85 + Math.sin(time * 8) * 0.15
  ctx.fillRect(c.sx - (epic ? 9 : 5), c.gy - h, epic ? 18 : 10, h)
  ctx.fillStyle = '#fffaf0'
  ctx.fillRect(c.sx - 2, c.gy - h, 4, h)
  ctx.globalAlpha = 1
}

function drawActor(ctx: CanvasRenderingContext2D, a: Actor, cam: number, time: number): void {
  const p = project(a.x, a.z, a.y, cam)
  const scale = a.scale * p.depth * (a.dead ? 1 : 1)
  ctx.save()
  ctx.globalAlpha = a.dead ? clamp(a.deathT / 0.45, 0, 0.8) : 1
  shadow(ctx, p.sx, p.gy, a.radius * p.depth)
  let outline: string | undefined
  if (a.superArmor && a.broken <= 0) outline = Math.floor(time * 10) % 2 === 0 ? '#ffd35a' : '#ff4d4d'
  if (a.broken > 0) outline = '#9ad7ff'
  if (a.flash > 0) outline = '#ffffff'
  const moving = Math.abs(a.vx) + Math.abs(a.vz) > 12
  const sprite = enemyFrame(a.sprite, time, a.id, moving && !a.dead)
  blitKey(ctx, sprite, p.sx, p.sy, scale, a.facing < 0, outline)
  if (!a.dead) {
    const w = a.boss ? 64 : 36
    const pct = clamp(a.hp / a.maxHp, 0, 1)
    const by = p.sy - a.height * p.depth - 8
    ctx.fillStyle = '#000a'
    ctx.fillRect(p.sx - w / 2, by, w, 4)
    ctx.fillStyle = a.boss ? '#ff5a5a' : a.elite ? '#ffb13b' : '#e24b4b'
    ctx.fillRect(p.sx - w / 2, by, w * pct, 4)
    if (a.boss && a.breakMax > 0) {
      ctx.fillStyle = '#241808'
      ctx.fillRect(p.sx - w / 2, by - 5, w, 3)
      ctx.fillStyle = a.broken > 0 ? '#9ad7ff' : '#f0c14a'
      ctx.fillRect(p.sx - w / 2, by - 5, w * clamp(a.broken > 0 ? 1 : a.breakGauge / a.breakMax, 0, 1), 3)
    }
    if (a.burn > 0) {
      ctx.fillStyle = '#ff8a3a'
      ctx.fillRect(p.sx - 8, by - 8, 4, 4)
    }
    if (a.shock > 0) {
      ctx.fillStyle = '#8fd8ff'
      ctx.fillRect(p.sx + 4, by - 8, 4, 4)
    }
  }
  ctx.restore()
}

function drawPlayer(ctx: CanvasRenderingContext2D, g: Game, cam: number): void {
  const a = g.player
  const p = project(a.x, a.z, a.y, cam)
  const scale = LAUNCHER.scale * p.depth * (g.landT > 0 ? 0.92 : 1)
  shadow(ctx, p.sx, p.gy, 16 * p.depth)
  if (g.buffT > 0) {
    ctx.save()
    ctx.translate(p.sx, p.gy)
    ctx.scale(1, 0.5)
    ctx.beginPath()
    ctx.arc(0, 0, 22 + Math.sin(g.time * 8) * 2, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(255, 214, 120, ${0.4 + Math.sin(g.time * 6) * 0.2})`
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.restore()
    for (let i = 0; i < 6; i++) {
      const ang = g.time * 5 + i * 1.05
      ctx.fillStyle = i % 2 === 0 ? '#ffe7a0' : '#fff'
      ctx.fillRect(p.sx + Math.cos(ang) * 18, p.sy - 26 + Math.sin(ang) * 12, 3, 3)
    }
  }
  const blink = a.invuln > 0 && Math.floor(g.time * 16) % 2 === 0
  ctx.save()
  ctx.globalAlpha = blink ? 0.45 : 1
  let outline: string | undefined
  if (g.playerSuper()) outline = Math.floor(g.time * 12) % 2 === 0 ? '#ffd35a' : '#ff4455'
  if (a.flash > 0) outline = '#ffffff'
  const pose = frameKey(g.poseKey(), g.time)
  blitKey(ctx, pose, p.sx, p.sy, scale, a.facing < 0, outline)
  ctx.restore()
  if (g.muzzle > 0) {
    const tip = barrelTip(p.sx, p.sy, a.facing, scale)
    const mx = tip.x
    const my = tip.y
    const len = g.muzzleLen * 1.15
    ctx.fillStyle = g.muzzleColor
    ctx.globalAlpha = clamp(g.muzzle / 0.08, 0.4, 1)
    ctx.fillRect(mx, my, a.facing * len, 4)
    ctx.fillStyle = '#fff'
    ctx.fillRect(mx, my + 1, a.facing * len * 0.45, 2)
    ctx.fillStyle = '#ffb13b'
    ctx.fillRect(mx + a.facing * len * 0.7, my - 2, a.facing * 6, 8)
    ctx.globalAlpha = 1
  }
  if (g.action?.kind === 'charge') {
    const ratio = clamp(g.action.t / (g.action.skillId === 'laser' ? 0.86 : 0.8), 0, 1)
    const barY = p.sy - LAUNCHER.crown * scale
    ctx.fillStyle = '#000a'
    ctx.fillRect(p.sx - 22, barY, 44, 5)
    ctx.fillStyle = g.action.skillId === 'laser' ? '#9be7ff' : '#d7b0ff'
    ctx.fillRect(p.sx - 22, barY, 44 * ratio, 5)
  }
}

function barrelTip(sx: number, feet: number, facing: number, scale: number): { x: number; y: number } {
  return { x: sx + facing * LAUNCHER.muzzleX * scale, y: feet - LAUNCHER.muzzleY * scale }
}

function shadow(ctx: CanvasRenderingContext2D, sx: number, gy: number, rx: number): void {
  ctx.save()
  ctx.translate(sx, gy)
  ctx.scale(1, 0.45)
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  ctx.beginPath()
  ctx.ellipse(0, 0, rx, rx * 0.7, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawBullet(ctx: CanvasRenderingContext2D, b: Bullet, cam: number, time: number): void {
  if (b.delay > 0) return
  const p = project(b.x, b.z, b.y, cam)
  shadow(ctx, project(b.x, b.z, 0, cam).sx, project(b.x, b.z, 0, cam).gy, 5)
  if (b.kind === 'grenade') {
    ctx.fillStyle = 'rgba(180,176,160,0.55)'
    ctx.fillRect(p.sx - b.vx * 0.01, p.sy + 4, 4, 4)
    ctx.fillStyle = '#6aaa45'
    ctx.fillRect(p.sx - 4, p.sy - 4, 8, 8)
    ctx.fillStyle = Math.floor(time * 16) % 2 === 0 ? '#ffd36a' : '#ff8a3a'
    ctx.fillRect(p.sx - 2, p.sy - 7, 4, 3)
    return
  }
  if (b.kind === 'orb') {
    const r = 8 + b.charge * 8 + Math.sin(time * 20) * 1.5
    ctx.strokeStyle = '#e4ccff'
    ctx.globalAlpha = 0.7
    ctx.beginPath()
    ctx.arc(p.sx, p.sy, r + 6, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.fillStyle = '#c9a0ff'
    ctx.beginPath()
    ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#f4e8ff'
    ctx.beginPath()
    ctx.arc(p.sx, p.sy, r * 0.4, 0, Math.PI * 2)
    ctx.fill()
    for (let i = 0; i < 3; i++) {
      const ang = time * 8 + i * 2.1 + b.id
      ctx.fillStyle = '#fff'
      ctx.fillRect(p.sx + Math.cos(ang) * (r + 4) - 1, p.sy + Math.sin(ang) * (r + 4) * 0.6 - 1, 3, 3)
    }
    return
  }
  if (b.kind === 'missile') {
    const trail = Math.sign(b.vx || 1)
    ctx.fillStyle = '#ff9a3c'
    ctx.fillRect(p.sx - trail * 10, p.sy - 1, trail * 8, 3)
    ctx.fillStyle = '#fff2c0'
    ctx.fillRect(p.sx - trail * 6, p.sy, trail * 3, 2)
    ctx.fillStyle = '#e8eef6'
    ctx.fillRect(p.sx - 5, p.sy - 2, 10, 4)
    ctx.fillStyle = '#ff5a3c'
    ctx.fillRect(p.sx + trail * 4, p.sy - 1, 3, 2)
    return
  }
  if (b.team === 'enemy') {
    ctx.fillStyle = '#ff5a4a'
    ctx.fillRect(p.sx - 4, p.sy - 2, 8, 4)
    ctx.fillStyle = '#ffd0c8'
    ctx.fillRect(p.sx - Math.sign(b.vx || 1) * 8, p.sy - 1, 6, 2)
    return
  }
  const dir = Math.sign(b.vx || 1)
  ctx.fillStyle = b.skillId === 'gatling' ? '#ffe08a' : '#fff3bf'
  ctx.globalAlpha = 0.55
  ctx.fillRect(p.sx - dir * 14, p.sy - 1, dir * 12, 2)
  ctx.globalAlpha = 1
  ctx.fillStyle = '#ffe08a'
  ctx.fillRect(p.sx - 6, p.sy - 2, 12, 3)
  ctx.fillStyle = '#fff'
  ctx.fillRect(p.sx + dir * 4, p.sy - 1, 4, 2)
}

function drawLoot(ctx: CanvasRenderingContext2D, x: number, z: number, y: number, cam: number, rarity: string): void {
  const p = project(x, z, y, cam)
  const c = RARITY_COLOR[rarity as keyof typeof RARITY_COLOR] ?? '#fff'
  shadow(ctx, project(x, z, 0, cam).sx, project(x, z, 0, cam).gy, 7)
  ctx.fillStyle = '#1a140e'
  ctx.fillRect(p.sx - 7, p.sy - 8, 14, 10)
  ctx.fillStyle = c
  ctx.fillRect(p.sx - 6, p.sy - 7, 12, 8)
  ctx.fillStyle = '#fff6e0'
  ctx.fillRect(p.sx - 2, p.sy - 5, 4, 4)
}

function drawBeamFx(
  ctx: CanvasRenderingContext2D,
  b: { x: number; z: number; y: number; len: number; dir: number; thick: number; life: number; max: number; color: string; tx: number; tz: number; vertical: boolean },
  cam: number,
  time: number,
): void {
  const alpha = clamp(b.life / b.max, 0, 1)
  ctx.globalAlpha = alpha
  if (b.vertical) {
    const p = project(b.tx, b.tz, 0, cam)
    const top = project(b.tx, b.tz, 240, cam)
    ctx.fillStyle = b.color
    ctx.globalAlpha = alpha * 0.35
    ctx.fillRect(p.sx - b.thick, top.sy, b.thick * 2, p.gy - top.sy)
    ctx.globalAlpha = alpha
    ctx.fillRect(p.sx - b.thick * 0.35, top.sy, b.thick * 0.7, p.gy - top.sy)
    ctx.fillStyle = '#fff'
    ctx.fillRect(p.sx - 1, top.sy, 3, p.gy - top.sy)
    ctx.save()
    ctx.translate(p.sx, p.gy)
    ctx.scale(1, 0.5)
    ctx.strokeStyle = b.color
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(0, 0, b.thick + 6, b.thick * 0.6, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  } else {
    const p = project(b.x, b.z, b.y, cam)
    const w = b.len * b.dir
    const left = b.dir > 0 ? p.sx : p.sx + w
    const width = Math.abs(w)
    ctx.fillStyle = b.color
    ctx.globalAlpha = alpha * 0.28
    ctx.fillRect(left, p.sy - b.thick, width, b.thick * 2)
    ctx.globalAlpha = alpha * 0.85
    ctx.fillRect(left, p.sy - b.thick / 2, width, b.thick)
    ctx.globalAlpha = alpha
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(left, p.sy - 1, width, 3)
    ctx.fillStyle = b.color
    for (let i = 0; i < 10; i++) {
      const t = (i / 10 + time * 0.8) % 1
      const yj = Math.sin(time * 24 + i) * b.thick * 0.35
      ctx.fillRect(left + width * t, p.sy + yj, 3, 3)
    }
  }
  ctx.globalAlpha = 1
}

function drawBoom(ctx: CanvasRenderingContext2D, b: { x: number; z: number; r: number; life: number; max: number; color: string }, cam: number): void {
  const p = project(b.x, b.z, 0, cam)
  const k = 1 - b.life / b.max
  ctx.save()
  ctx.translate(p.sx, p.gy)
  ctx.scale(1, 0.55)
  if (k < 0.4) {
    ctx.fillStyle = '#fff6d0'
    ctx.globalAlpha = (1 - k / 0.4) * 0.65
    ctx.beginPath()
    ctx.arc(0, 0, b.r * (0.2 + k), 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.strokeStyle = b.color
  ctx.globalAlpha = 1 - k
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(0, 0, b.r * (0.35 + k * 0.7), 0, Math.PI * 2)
  ctx.stroke()
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(0, 0, b.r * (0.15 + k * 0.45), 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
  ctx.globalAlpha = 1
}

function drawCastFx(ctx: CanvasRenderingContext2D, g: Game, cam: number): void {
  const a = g.player
  if (!a || g.phase === 'town') return
  const p = project(a.x, a.z, a.y, cam)
  const act = g.action
  const body = LAUNCHER.scale * p.depth
  const feet = p.sy
  const tip = barrelTip(p.sx, feet, a.facing, body)
  if (g.dashT > 0) {
    ctx.globalAlpha = 0.7
    ctx.fillStyle = '#efe7d6'
    for (let i = 0; i < 4; i++) ctx.fillRect(p.sx - a.facing * (16 + i * 14), feet - 48 - i * 4, 10, 2)
    ctx.globalAlpha = 1
  }
  if (act?.skillId === 'kick' && act.t > 0.08 && act.t < 0.26) {
    ctx.save()
    ctx.translate(p.sx + a.facing * 28 * body, feet - 12 * body)
    ctx.strokeStyle = '#fff6e0'
    ctx.lineWidth = 3
    ctx.globalAlpha = 0.9
    ctx.beginPath()
    const start = a.facing > 0 ? -1.15 : Math.PI - 1.15
    ctx.arc(0, 0, 28 + act.t * 40, start, start + 2.3)
    ctx.stroke()
    ctx.restore()
    ctx.globalAlpha = 1
  }
  if (act?.skillId === 'gatling' && act.kind === 'channel') {
    const spin = Math.floor(g.time * 36) % 3
    ctx.fillStyle = '#ffe7a0'
    ctx.globalAlpha = 0.85
    ctx.fillRect(tip.x, tip.y - 2 - spin, a.facing * (18 + spin * 10), 4 + spin)
    ctx.fillStyle = '#fff'
    ctx.fillRect(tip.x, tip.y, a.facing * 10, 3)
    ctx.globalAlpha = 1
  }
  if (act?.skillId === 'flame' && act.kind === 'channel') {
    const dir = a.facing
    for (let i = 8; i >= 0; i--) {
      const t = i / 8
      const reach = 12 + i * 20
      const fat = Math.sin(t * Math.PI) * 0.85 + 0.45
      const rx = Math.max(6, 26 * fat)
      const ry = Math.max(5, 16 * fat)
      const wobble = Math.sin(g.time * 28 + i * 1.3) * (2 + i * 0.7)
      ctx.globalAlpha = 0.2 + (8 - i) * 0.07
      ctx.fillStyle = i > 6 ? '#ff3c18' : i > 3 ? '#ff9228' : '#ffe7a4'
      ctx.beginPath()
      ctx.ellipse(tip.x + dir * reach, tip.y + wobble, rx, ry, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 0.95
    ctx.fillStyle = '#fff8e4'
    ctx.beginPath()
    ctx.ellipse(tip.x + dir * 10, tip.y, 8, 5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
  }
  if (act?.kind === 'charge') {
    const cap = act.skillId === 'laser' ? 0.86 : 0.8
    const ratio = clamp(act.t / cap, 0, 1)
    const col = act.skillId === 'laser' ? '#9be7ff' : '#d7b0ff'
    const r = 6 + ratio * 16
    const cx = tip.x
    const cy = tip.y
    ctx.fillStyle = col
    ctx.globalAlpha = 0.3 + ratio * 0.5
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.fillStyle = '#fff'
    ctx.fillRect(cx - 1, cy - 1, 3, 3)
  }
}

function drawArc(ctx: CanvasRenderingContext2D, arc: { points: { x: number; z: number; y: number }[]; life: number; max: number }, cam: number, time: number): void {
  if (arc.points.length < 2) return
  ctx.globalAlpha = clamp(arc.life / arc.max, 0, 1)
  ctx.strokeStyle = '#d8f6ff'
  ctx.lineWidth = 2
  ctx.beginPath()
  arc.points.forEach((pt, i) => {
    const p = project(pt.x, pt.z, pt.y, cam)
    const j = Math.sin(time * 40 + i) * 4
    if (i === 0) ctx.moveTo(p.sx, p.sy + j)
    else ctx.lineTo(p.sx + j, p.sy)
  })
  ctx.stroke()
  ctx.globalAlpha = 1
}

function drawCutin(ctx: CanvasRenderingContext2D, g: Game): void {
  ctx.save()
  ctx.globalAlpha = clamp(Math.min(1, g.cutin / 0.18), 0, 1)
  ctx.fillStyle = 'rgba(4, 6, 12, 0.72)'
  ctx.fillRect(0, 150, VIEW_W, 150)
  ctx.fillStyle = '#ffd36a'
  ctx.fillRect(0, 150, VIEW_W, 3)
  ctx.fillRect(0, 297, VIEW_W, 3)
  const pose = assets.get(frameKey('player.fire', g.time))
  blit(ctx, pose, 150, 300, LAUNCHER.scale, false)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#ffd36a'
  ctx.font = `800 18px ${FONT}`
  ctx.fillText('觉醒', 300, 200)
  ctx.fillStyle = '#fff8ea'
  ctx.font = `800 36px ${FONT}`
  ctx.fillText('卫星射线', 300, 246)
  ctx.fillStyle = '#c8bba4'
  ctx.font = `600 14px ${FONT}`
  ctx.fillText('轨道炮击 · 枪炮师', 300, 276)
  ctx.restore()
}
