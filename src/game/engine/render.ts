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
import type { Game } from './game'

export function project(x: number, z: number, y: number, cam: number): { sx: number; sy: number; gy: number; depth: number } {
  const t = clamp((z - ROOM_Z0) / (ROOM_Z1 - ROOM_Z0), 0, 1)
  const gy = GROUND_FAR + (GROUND_NEAR - GROUND_FAR) * t
  const depth = 0.82 + t * 0.4
  return { sx: x - cam, sy: gy - y * depth, gy, depth }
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
  drawBackdrop(ctx, g.theme, cam, g.time, g.roomIndex)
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
        blitKey(ctx, ghost.pose, p.sx, p.gy - ghost.y * p.depth, 2.05 * p.depth, ghost.facing < 0)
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
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_FAR)
  if (theme === 'forest') {
    sky.addColorStop(0, '#1a2438')
    sky.addColorStop(1, '#314838')
  } else {
    sky.addColorStop(0, '#12151c')
    sky.addColorStop(1, '#2a241f')
  }
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, VIEW_W, VIEW_H)

  if (theme === 'forest') {
    ctx.fillStyle = '#d8d2c4'
    const moon = 140 + Math.sin(time * 0.15) * 4
    ctx.beginPath()
    ctx.arc(moon, 48, 14, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#1a2438'
    ctx.beginPath()
    ctx.arc(moon + 6, 46, 12, 0, Math.PI * 2)
    ctx.fill()
    const ox = -((cam * 0.25 + room * 40) % 180)
    ctx.fillStyle = '#15261c'
    for (let i = -1; i < 8; i++) {
      const x = ox + i * 180
      ctx.fillRect(x, 78, 26, GROUND_FAR - 70)
      ctx.beginPath()
      ctx.arc(x + 13, 78, 28, Math.PI, 0)
      ctx.fill()
    }
    const ox2 = -((cam * 0.45) % 120)
    ctx.fillStyle = '#1c3326'
    for (let i = -1; i < 12; i++) {
      const x = ox2 + i * 120 + (room % 2) * 20
      ctx.fillRect(x, 110, 16, GROUND_FAR - 100)
      ctx.fillRect(x - 10, 124, 36, 8)
    }
  } else {
    const ox = -((cam * 0.3) % 140)
    for (let i = -1; i < 10; i++) {
      const x = ox + i * 140
      ctx.fillStyle = '#232833'
      ctx.fillRect(x, 36, 70, GROUND_FAR - 40)
      ctx.fillStyle = i % 2 === 0 ? '#ffb15a' : '#7ec8ff'
      ctx.globalAlpha = 0.35 + Math.sin(time * 3 + i) * 0.15
      ctx.fillRect(x + 10, 52, 16, 22)
      ctx.fillRect(x + 36, 70, 16, 18)
      ctx.globalAlpha = 1
      ctx.fillStyle = '#3a414c'
      ctx.fillRect(x + 78, 20, 10, GROUND_FAR - 16)
    }
    ctx.fillStyle = '#5a4636'
    ctx.fillRect(0, GROUND_FAR - 18, VIEW_W, 10)
  }
}

function drawFloorGrid(ctx: CanvasRenderingContext2D, cam: number, theme: 'forest' | 'factory'): void {
  const far = project(0, ROOM_Z0, 0, cam)
  const near = project(0, ROOM_Z1, 0, cam)
  ctx.fillStyle = theme === 'forest' ? '#2a261f' : '#2a303a'
  ctx.fillRect(0, far.gy, VIEW_W, VIEW_H - far.gy)
  const grad = ctx.createLinearGradient(0, far.gy, 0, near.gy)
  grad.addColorStop(0, 'rgba(0,0,0,0.25)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, far.gy, VIEW_W, near.gy - far.gy)
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'
  ctx.lineWidth = 1
  for (let z = ROOM_Z0; z <= ROOM_Z1; z += 32) {
    const a = project(0, z, 0, cam)
    ctx.beginPath()
    ctx.moveTo(0, Math.round(a.gy) + 0.5)
    ctx.lineTo(VIEW_W, Math.round(a.gy) + 0.5)
    ctx.stroke()
  }
  for (let x = Math.floor(cam / 64) * 64; x < cam + VIEW_W + 64; x += 64) {
    const a = project(x, ROOM_Z0, 0, cam)
    const b = project(x, ROOM_Z1, 0, cam)
    ctx.beginPath()
    ctx.moveTo(Math.round(a.sx), Math.round(a.gy))
    ctx.lineTo(Math.round(b.sx), Math.round(b.gy))
    ctx.stroke()
  }
  ctx.fillStyle = theme === 'forest' ? '#6a8f4e' : '#c4553a'
  ctx.fillRect(0, far.gy, VIEW_W, 3)
  if (theme === 'factory') {
    ctx.fillStyle = '#d6b13a'
    for (let x = -((cam * 1) % 48); x < VIEW_W; x += 48) ctx.fillRect(x, near.gy - 16, 24, 6)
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
  const bob = a.dead ? 0 : Math.sin(time * 10 + a.id) * (Math.abs(a.vx) > 20 ? 1 : 0)
  blitKey(ctx, a.sprite, p.sx, p.gy - bob, scale, a.facing < 0, outline)
  if (!a.dead) {
    const w = a.boss ? 64 : 36
    const pct = clamp(a.hp / a.maxHp, 0, 1)
    const by = p.gy - a.height * p.depth - 8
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
  const scale = 2.05 * p.depth * (g.landT > 0 ? 0.92 : 1)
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
  const pose = g.poseKey()
  blitKey(ctx, pose, p.sx, p.gy, scale, a.facing < 0, outline)
  ctx.restore()
  if (g.muzzle > 0) {
    const mx = p.sx + a.facing * 32 * p.depth
    const my = p.sy - 22 * p.depth
    const len = g.muzzleLen * p.depth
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
    ctx.fillStyle = '#000a'
    ctx.fillRect(p.sx - 16, p.gy - 62 * p.depth, 32, 4)
    ctx.fillStyle = g.action.skillId === 'laser' ? '#9be7ff' : '#d7b0ff'
    ctx.fillRect(p.sx - 16, p.gy - 62 * p.depth, 32 * ratio, 4)
  }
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
  if (g.dashT > 0) {
    ctx.globalAlpha = 0.7
    ctx.fillStyle = '#efe7d6'
    for (let i = 0; i < 4; i++) ctx.fillRect(p.sx - a.facing * (16 + i * 9), p.sy - 14 - i * 3, 7, 2)
    ctx.globalAlpha = 1
  }
  if (act?.skillId === 'kick' && act.t > 0.08 && act.t < 0.26) {
    ctx.save()
    ctx.translate(p.sx + a.facing * 26 * p.depth, p.sy - 18 * p.depth)
    ctx.strokeStyle = '#fff6e0'
    ctx.lineWidth = 3
    ctx.globalAlpha = 0.9
    ctx.beginPath()
    const start = a.facing > 0 ? -1.15 : Math.PI - 1.15
    ctx.arc(0, 0, 16 + act.t * 20, start, start + 2.3)
    ctx.stroke()
    ctx.restore()
    ctx.globalAlpha = 1
  }
  if (act?.skillId === 'gatling' && act.kind === 'channel') {
    const spin = Math.floor(g.time * 36) % 3
    ctx.fillStyle = '#ffe7a0'
    ctx.globalAlpha = 0.85
    ctx.fillRect(p.sx + a.facing * 30 * p.depth, p.sy - 24 * p.depth - spin, a.facing * (12 + spin * 5), 2 + spin)
    ctx.fillStyle = '#fff'
    ctx.fillRect(p.sx + a.facing * 34 * p.depth, p.sy - 23 * p.depth, a.facing * 4, 2)
    ctx.globalAlpha = 1
  }
  if (act?.skillId === 'flame' && act.kind === 'channel') {
    for (let i = 0; i < 9; i++) {
      const reach = (16 + i * 15) * p.depth
      const h = 8 + (i % 3) * 5
      const wobble = Math.sin(g.time * 28 + i) * 3
      const sx = p.sx + a.facing * reach
      const sy = p.sy - 20 * p.depth + wobble
      ctx.globalAlpha = 0.45 + (i % 3) * 0.15
      ctx.fillStyle = i % 2 === 0 ? '#ff8a3a' : '#ffd36a'
      ctx.fillRect(sx, sy, a.facing * (12 + (8 - i)), h)
      ctx.fillStyle = '#fff2c0'
      ctx.fillRect(sx, sy + 2, a.facing * 5, 2)
    }
    ctx.globalAlpha = 1
  }
  if (act?.kind === 'charge') {
    const cap = act.skillId === 'laser' ? 0.86 : 0.8
    const ratio = clamp(act.t / cap, 0, 1)
    const col = act.skillId === 'laser' ? '#9be7ff' : '#d7b0ff'
    const r = 4 + ratio * 10
    const cx = p.sx + a.facing * 34 * p.depth
    const cy = p.sy - 22 * p.depth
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
  const pose = assets.get('player.fire')
  blit(ctx, pose, 210, 290, 3.1, false)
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
