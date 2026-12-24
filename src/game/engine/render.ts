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
import type { Actor, Bullet, HolyFx } from '../types'
import { bodyScale, enemyFrame, frameKey, handOf, priestArt, type EnemyPose } from '../assets/cc0'
import { LAUNCHER } from '../assets/sprites'
import { profile } from '../profile'
import { drawVfx, vfxCount } from '../assets/vfx'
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

/** 安图恩机制状态提示：状态牌+倒计时条、属性球/安全区标注、目标标记。 */
function drawAntonMechHud(ctx: CanvasRenderingContext2D, g: Game, cam: number): void {
  if (g.dungeonId !== 'anton') return
  ctx.save()
  ctx.textAlign = 'center'
  const label = (x: number, z: number, y: number, text: string, color: string, size = 15) => {
    const p = project(x, z, y, cam)
    ctx.font = `bold ${size}px ${FONT}`
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.85)'
    ctx.strokeText(text, p.sx, p.sy); ctx.fillStyle = color; ctx.fillText(text, p.sx, p.sy)
    return p
  }
  // 机制球标注（属性球/血球/红球/能量球）：颜色与球一致，带跳动箭头
  for (const orb of g.antonOrbs) {
    const hint = orb.kind === 'element' ? `▼ ${orb.label}球·打碎它` : orb.kind === 'blood' ? '▼ 血球·打碎躲角落' : orb.kind === 'red' ? '▼ 红球·快打爆' : orb.kind === 'crystal' ? `▼ ${orb.label}封印水晶·打碎点亮` : '▼ 能量球·打碎防回血'
    label(orb.x, orb.z, 122 + Math.sin(g.time * 6) * 6, hint, orb.color, 14)
  }
  // 光阵/字阵/龟壳圈
  for (const c of g.antonCircles) {
    const p = project(c.x, c.z, 0, cam)
    const lit = c.word === 'lit' || c.word === 'shell'
    ctx.strokeStyle = lit ? 'rgba(255,225,74,0.95)' : 'rgba(255,154,90,0.85)'
    ctx.lineWidth = 3
    ctx.beginPath(); ctx.ellipse(p.sx, p.gy, 150 * p.depth, 52 * p.depth, 0, 0, Math.PI * 2); ctx.stroke()
    const text = c.label === '龟壳' ? '🐢 龟壳掩体·站它后面引虫撞'
      : c.label.includes('光阵') ? (lit ? `✦ ${c.label}已点亮` : `${c.label}·打碎封印水晶`)
      : c.word ? `字阵「${c.word}」` : '字阵·带字站进来'
    label(c.x, c.z, 64, text, lit ? '#ffe14a' : '#ffb15a', 14)
  }
  // 玛特伽当前字（跟随玩家头顶）
  if (g.antonWord) {
    label(g.player.x, g.player.z, g.player.y + 132 + Math.sin(g.time * 5) * 4, `字「${g.antonWord}」${Math.ceil(g.antonWordT)}s`, '#ffe14a', 19)
  }
  if (g.antonSafe) {
    label(g.antonSafe.x, g.antonSafe.z, 96, `安全区 ${Math.max(0, g.antonMechT).toFixed(1)}s`, '#8dff9a', 17)
  }
  // 阶段倒计时（屏幕上方中央）：读条/窗口/机制周期都给玩家明确时间感
  const phaseText =
    g.antonMech === 'devour' && g.antonPhase === 'orbs' ? `吞噬魔吃球 ${Math.ceil(Math.max(0, g.antonMechT))}s·打碎三颗留一颗`
    : g.antonMech === 'gate' && g.antonPhase === 'zombies' ? `克瑞夫读条 ${Math.ceil(Math.max(0, g.antonMechT))}s·打碎两颗封印水晶`
    : g.antonMech === 'energy' && g.antonPhase === 'pillars' ? `能量爆发 ${Math.ceil(Math.max(0, g.antonMechT))}s·击碎传送柱`
    : g.antonMech === 'tremor' && g.antonPhase === 'blood' ? `血球爆炸 ${Math.ceil(Math.max(0, g.antonMechT))}s`
    : g.antonMech === 'tremor' && g.antonPhase === 'flash' ? '闪光！背对塔伊奥利'
    : g.antonMech === 'matega' && g.antonPhase === 'shield' ? `玛特伽反伤罩·锁血 ${Math.round(g.antonLock * 100)}%·等出拳打字`
    : ''
  if (phaseText) label(cam + VIEW_W / 2, 155, 205, phaseText, '#ff9a5a', 16)
  const phaseDur =
    g.antonPhase === 'broken' ? (g.antonMech === 'energy' ? 8 : g.antonMech === 'hatch' ? 9 : g.antonMech === 'matega' ? 10 : 12)
    : g.antonMech === 'gate' && g.antonPhase === 'creepBroken' ? 14
    : g.antonMech === 'heart' ? (g.antonPhase === 'weak' ? 10 : 9)
    : 0
  for (const a of g.actors) {
    if (a.team !== 'enemy' || a.dead || !a.defId.startsWith('anton_') || a.defId === 'anton_orb') continue
    let text = ''; let color = '#fff'
    if (g.antonShield.has(a.id)) {
      text = a.defId === 'anton_creef' ? '🛡 无敌·打碎光阵水晶破防'
        : a.defId === 'anton_krat' && a.name.includes('分身') ? '🛡 分身无敌·躲开它'
        : a.defId === 'anton_krat' ? '🛡 护盾中·先杀克瑞夫'
        : a.defId === 'anton_matega' ? '🛡 反伤罩·出拳瞬间打他得字'
        : a.defId === 'anton_worm' ? '🛡 无敌·站龟壳后引他撞壳'
        : a.defId === 'anton_egale' ? '🛡 能量护盾·拆传送柱'
        : '🛡 超级护甲·吃球破防'
      color = '#7ee7ff'
    }
    else if (g.antonVuln.has(a.id)) { text = `⚔ 破防虚弱 +${Math.round(((g.antonVuln.get(a.id) ?? 1) - 1) * 100)}% ${phaseDur > 0 && g.antonMechT > 0 ? g.antonMechT.toFixed(1) + 's' : ''}`; color = '#ffe14a' }
    else if (a.defId === 'anton_pillar') { text = `⚡ 传送柱·击碎削厄伽勒血`; color = '#ffb15a' }
    else if (a.defId === 'anton_turtle') { text = '🐢 杀它留龟壳'; color = '#8dff9a' }
    else if (a.defId === 'anton_zombie') { text = '干扰僵尸·击杀清场'; color = '#8dff9a' }
    else if (a.defId === 'anton_taioli') { text = g.antonPhase === 'flash' ? '☀ 闪光中·背对他' : g.antonPhase === 'blood' ? '🩸 血球阶段' : g.antonPhase === 'hole' ? '🕳 黑洞吸人·跑开' : '毁灭之塔伊奥利'; color = '#c99aff' }
    else if (a.defId === 'anton_matega' && g.antonPhase === 'phase2') { text = '🔥 属性阶段·躲技能输出'; color = '#ff9a5a' }
    else if (a.defId === 'anton_matega' && g.antonPhase === 'elite') { text = '🛡 先杀召唤精英'; color = '#7ee7ff' }
    if (!text) continue
    const p = project(a.x, a.z, a.height * 0.58, cam)
    ctx.font = `bold 15px ${FONT}`
    const tw = ctx.measureText(text).width
    ctx.fillStyle = 'rgba(0,0,0,0.68)'
    ctx.fillRect(p.sx - tw / 2 - 8, p.sy - 15, tw + 16, 22)
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.85)'
    ctx.strokeText(text, p.sx, p.sy); ctx.fillStyle = color; ctx.fillText(text, p.sx, p.sy)
    if (phaseDur > 0 && g.antonMechT > 0 && g.antonVuln.has(a.id)) {
      const w = 110, frac = Math.min(1, g.antonMechT / phaseDur)
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(p.sx - w / 2, p.sy + 10, w, 6)
      ctx.fillStyle = color; ctx.fillRect(p.sx - w / 2, p.sy + 10, w * frac, 6)
    }
    const gp = project(a.x, a.z, 0, cam)
    ctx.strokeStyle = 'rgba(255,211,90,0.8)'; ctx.lineWidth = 3
    ctx.beginPath(); ctx.ellipse(gp.sx, gp.gy, a.radius * 1.5 * gp.depth, a.radius * 0.55 * gp.depth, 0, 0, Math.PI * 2); ctx.stroke()
  }
  ctx.restore()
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
  bodyTint?: string,
): void {
  if (outline) {
    const tinted = assets.tint(key, outline)
    blit(ctx, tinted, sx - 1, feet, scale, flip)
    blit(ctx, tinted, sx + 1, feet, scale, flip)
    blit(ctx, tinted, sx, feet - 1, scale, flip)
    blit(ctx, tinted, sx, feet + 1, scale, flip)
  }
  blit(ctx, bodyTint ? assets.shade(key, bodyTint) : assets.get(key), sx, feet, scale, flip)
}


// ---- HD-2D scene art (generated pixel backdrops / ground / props / foreground) ----
const sceneImgs = new Map<string, HTMLImageElement>()
function sceneImg(name: string): HTMLImageElement {
  let img = sceneImgs.get(name)
  if (!img) {
    img = new Image()
    img.src = `/assets/scene-v2/${name}.png`
    sceneImgs.set(name, img)
  }
  return img
}

function drawSceneBackdrop(ctx: CanvasRenderingContext2D, theme: 'forest' | 'factory' | 'frost' | 'ember' | 'anton', cam: number): void {
  const img = sceneImg(`${theme === 'frost' ? 'forest' : theme === 'ember' || theme === 'anton' ? 'factory' : theme}-backdrop`)
  if (!img.complete || !img.naturalWidth) return
  const w = 960
  const h = GROUND_FAR + 26
  const off = -(((cam * 0.32) % (w * 2)) + w * 2) % (w * 2)
  for (let i = -1; i < 3; i++) {
    const x = off + i * w
    ctx.save()
    if (i % 2 !== 0) {
      ctx.translate(x + w, 0)
      ctx.scale(-1, 1)
      ctx.drawImage(img, 0, 0, w, h)
    } else {
      ctx.drawImage(img, x, 0, w, h)
    }
    ctx.restore()
  }
  // Atmospheric haze where backdrop meets ground.
  const haze = ctx.createLinearGradient(0, GROUND_FAR - 46, 0, GROUND_FAR + 26)
  haze.addColorStop(0, 'rgba(10,16,26,0)')
  haze.addColorStop(1, theme === 'forest' ? 'rgba(16,26,30,0.55)' : 'rgba(14,16,22,0.55)')
  ctx.fillStyle = haze
  ctx.fillRect(0, GROUND_FAR - 46, VIEW_W, 72)
}

function drawTexturedGround(ctx: CanvasRenderingContext2D, cam: number, theme: 'forest' | 'factory' | 'frost' | 'ember' | 'anton'): boolean {
  const img = sceneImg(`${theme === 'frost' ? 'forest' : theme === 'ember' || theme === 'anton' ? 'factory' : theme}-ground`)
  if (!img.complete || !img.naturalWidth) return false
  const far = project(0, ROOM_Z0, 0, cam)
  ctx.fillStyle = theme === 'forest' ? '#1c1a16' : '#14181f'
  ctx.fillRect(0, far.gy - 2, VIEW_W, VIEW_H - far.gy + 2)
  // Perspective strips: sample horizontal slices of the tile, wider/taller near camera.
  const bands = 14
  for (let i = 0; i < bands; i++) {
    const z0 = ROOM_Z0 + ((ROOM_Z1 - ROOM_Z0) * i) / bands
    const z1 = ROOM_Z0 + ((ROOM_Z1 - ROOM_Z0) * (i + 1)) / bands
    const a = project(0, z0, 0, cam)
    const b = project(0, z1, 0, cam)
    const tileW = 300 * a.depth
    const srcY = ((i * 53) % 320) + 10
    const srcH = 26
    const startX = -(((cam * a.depth) % tileW) + tileW) % tileW - tileW
    for (let x = startX; x < VIEW_W + tileW; x += tileW) {
      ctx.drawImage(img, 0, srcY, 384, srcH, x, a.gy - 1, tileW + 1, b.gy - a.gy + 2)
    }
    // Depth shading: far bands darker/cooler, near bands warmer.
    ctx.fillStyle = `rgba(8,10,18,${(1 - i / bands) * 0.34})`
    ctx.fillRect(0, a.gy - 1, VIEW_W, b.gy - a.gy + 2)
  }
  const fog = ctx.createLinearGradient(0, VIEW_H - 90, 0, VIEW_H)
  fog.addColorStop(0, 'rgba(0,0,0,0)')
  fog.addColorStop(1, 'rgba(0,0,0,0.32)')
  ctx.fillStyle = fog
  ctx.fillRect(0, VIEW_H - 90, VIEW_W, 90)
  return true
}

function drawProps(ctx: CanvasRenderingContext2D, cam: number, theme: 'forest' | 'factory' | 'frost' | 'ember' | 'anton', room: number): void {
  const img = sceneImg(`${theme === 'frost' ? 'forest' : theme === 'ember' || theme === 'anton' ? 'factory' : theme}-props`)
  if (!img.complete || !img.naturalWidth) return
  // Deterministic prop placements per room, along the far and near edges.
  const spots: [number, number, number][] = [
    [140, ROOM_Z0 + 14, 0.34],
    [520, ROOM_Z0 + 10, 0.3],
    [900, ROOM_Z0 + 16, 0.38],
    [1280, ROOM_Z0 + 12, 0.32],
    [300, ROOM_Z1 - 8, 0.5],
    [1080, ROOM_Z1 - 6, 0.55],
  ]
  const segW = img.naturalWidth / 5
  spots.forEach(([wx, z, sc], i) => {
    const p = project(wx + room * 37, z, 0, cam)
    if (p.sx < -160 || p.sx > VIEW_W + 160) return
    const seg = (i + room) % 5
    const w = segW * sc * p.depth
    const h = img.naturalHeight * sc * p.depth
    ctx.save()
    ctx.globalAlpha = z < 100 ? 0.92 : 0.98
    ctx.drawImage(img, seg * segW, 0, segW, img.naturalHeight, p.sx - w / 2, p.gy - h, w, h)
    ctx.restore()
  })
}

function drawSceneForeground(ctx: CanvasRenderingContext2D, cam: number, theme: 'forest' | 'factory' | 'frost' | 'ember' | 'anton'): void {
  const img = sceneImg(`${theme === 'frost' ? 'forest' : theme === 'ember' || theme === 'anton' ? 'factory' : theme}-foreground`)
  if (!img.complete || !img.naturalWidth) return
  const w = 1200
  const off = -(((cam * 1.18) % (w * 2)) + w * 2) % (w * 2)
  ctx.save()
  ctx.globalAlpha = 0.9
  for (let i = -1; i < 3; i++) {
    const x = off + i * w
    if (i % 2 !== 0) {
      ctx.save()
      ctx.translate(x + w, 0)
      ctx.scale(-1, 1)
      ctx.drawImage(img, 0, 0, w, VIEW_H)
      ctx.restore()
    } else {
      ctx.drawImage(img, x, 0, w, VIEW_H)
    }
  }
  ctx.restore()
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
  drawSceneBackdrop(ctx, g.theme, cam)
  if (!drawTexturedGround(ctx, cam, g.theme)) drawFloorGrid(ctx, cam, g.theme)
  drawProps(ctx, cam, g.theme, g.roomIndex)
  if (g.theme === 'frost' || g.theme === 'ember' || g.theme === 'anton') {
    // 安图恩：熔岩火山色调（比熔火洞窟更深的红橙）。
    ctx.fillStyle = g.theme === 'frost' ? 'rgba(120,190,255,0.20)' : g.theme === 'anton' ? 'rgba(255,64,24,0.24)' : 'rgba(255,110,40,0.18)'
    ctx.fillRect(0, 0, VIEW_W, VIEW_H)
  }
  // 安图恩机制视觉：属性球（四角发光球）与安全区（绿圈）。
  if (g.antonOrbs.length) {
    const colors = ['#ff5a3a', '#7ee7ff', '#fff3bf', '#c99aff']
    g.antonOrbs.forEach((orb, i) => {
      const p = project(orb.x, orb.z, 46 + Math.sin(g.time * 4 + i) * 8, cam)
      ctx.save()
      ctx.globalAlpha = 0.9
      ctx.fillStyle = colors[i % colors.length]
      ctx.beginPath()
      ctx.arc(p.sx, p.sy, 17 * p.depth, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = 0.35
      ctx.beginPath()
      ctx.arc(p.sx, p.sy, 30 * p.depth, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    })
  }
  if (g.antonSafe) {
    const p = project(g.antonSafe.x, g.antonSafe.z, 0, cam)
    ctx.save()
    ctx.strokeStyle = '#8dff9a'
    ctx.lineWidth = 4
    ctx.globalAlpha = 0.75 + Math.sin(g.time * 8) * 0.25
    ctx.beginPath()
    ctx.ellipse(p.sx, p.gy, g.antonSafe.r * p.depth, g.antonSafe.r * 0.42 * p.depth, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = 'rgba(80,255,140,0.14)'
    ctx.fill()
    ctx.restore()
  }

  for (const w of g.warnings) drawWarning(ctx, w, cam, g.time)
  for (const h of g.holyFx) if (h.kind === 'seal') drawHolyFx(ctx, h, cam, g.time)
  drawGroundFx(ctx, g, cam)
  if (g.riftState === 'available' || g.riftState === 'inside') drawRift(ctx, cam, g.time, g.riftX)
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
        blitKey(ctx, frameKey(ghost.pose, g.time), p.sx, p.sy, bodyScale() * p.depth, ghost.facing < 0)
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
  // 机制状态牌在演员之后画：此前在演员之前，大体型 Boss 精灵会把牌子盖住。
  drawAntonMechHud(ctx, g, cam)
  drawSceneForeground(ctx, cam, g.theme)
  for (const b of g.bullets) {
    if (b.skillId === 'hcross' || b.skillId === 'horb') drawBullet(ctx, b, cam, g.time)
  }

  if (g.action?.skillId === 'satellite') {
    ctx.fillStyle = 'rgba(2, 6, 16, 0.4)'
    ctx.fillRect(0, 0, VIEW_W, VIEW_H)
  }
  if (g.flash > 0) {
    ctx.fillStyle = `rgba(255,244,220,${clamp(g.flash, 0, 0.5)})`
    ctx.fillRect(0, 0, VIEW_W, VIEW_H)
  }
  drawCastFx(ctx, g, cam)
  for (const beam of g.beams) drawBeamFx(ctx, beam, cam, g.time)
  for (const h of g.holyFx) if (h.kind !== 'seal') drawHolyFx(ctx, h, cam, g.time)
  if (g.orbital) drawOrbitalBeams(ctx, g.orbital.x, g.orbital.z, cam, g.time)
  for (const boom of g.booms) drawBoom(ctx, boom, cam)
  for (const fx of g.spriteFx) {
    const pr = project(fx.x, fx.z, fx.y, cam)
    const k = 1 - fx.life / fx.max
    drawVfx(ctx, fx.clip, k * vfxCount(fx.clip), pr.sx, pr.sy, fx.scale * pr.depth, fx.facing, clamp(fx.life / fx.max, 0, 1), fx.additive, fx.spin)
  }
  for (const arc of g.arcs) drawArc(ctx, arc, cam, g.time)
  for (const p of g.particles) {
    const pr = project(p.x, p.z, p.y, cam)
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1)
    ctx.fillStyle = p.color
    if (p.round) {
      ctx.beginPath()
      ctx.arc(pr.sx, pr.sy, Math.max(1.5, p.size), 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.fillRect(Math.round(pr.sx), Math.round(pr.sy), p.size, p.size)
    }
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
    if (!['epic','unique','mythic','infinite'].includes(loot.item.rarity)) continue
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
  drawHd2d(ctx, canvas, g, cam)
  drawGrade(ctx, g.theme, g.time)

  if (g.fade > 0) {
    ctx.fillStyle = `rgba(0,0,0,${clamp(g.fade, 0, 1)})`
    ctx.fillRect(0, 0, VIEW_W, VIEW_H)
  }
}

function drawBackdrop(ctx: CanvasRenderingContext2D, theme: 'forest' | 'factory' | 'frost' | 'ember' | 'anton', cam: number, time: number, room: number): void {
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
  theme: 'forest' | 'factory' | 'frost' | 'ember' | 'anton',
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

// HD-2D (Octopath-style) post pass: tilt-shift depth blur, bloom, light pool.
let hdTemp: HTMLCanvasElement | null = null
let hdBand: HTMLCanvasElement | null = null
function drawHd2d(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, g: Game, cam: number): void {
  if (!hdTemp) { hdTemp = document.createElement('canvas'); hdTemp.width = VIEW_W / 2; hdTemp.height = VIEW_H / 2 }
  if (!hdBand) { hdBand = document.createElement('canvas'); hdBand.width = VIEW_W / 2; hdBand.height = VIEW_H / 2 }
  const t = hdTemp.getContext('2d')
  const b = hdBand.getContext('2d')
  if (!t || !b) return
  t.setTransform(1, 0, 0, 1, 0, 0)
  t.clearRect(0, 0, hdTemp.width, hdTemp.height)
  t.drawImage(canvas, 0, 0, hdTemp.width, hdTemp.height)
  ctx.save()
  // Bloom: soft additive glow from bright skill effects and lights.
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.16
  ctx.filter = 'blur(6px) brightness(1.15)'
  ctx.drawImage(hdTemp, 0, 0, VIEW_W, VIEW_H)
  ctx.filter = 'none'
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  // Tilt-shift: blur far background (top) and near foreground (bottom).
  for (const [y0, y1, flip] of [[0, 150, false], [VIEW_H - 90, VIEW_H, true]] as const) {
    b.setTransform(1, 0, 0, 1, 0, 0)
    b.clearRect(0, 0, hdBand.width, hdBand.height)
    b.filter = 'blur(3px)'
    b.drawImage(hdTemp, 0, 0)
    b.filter = 'none'
    b.globalCompositeOperation = 'destination-in'
    const grad = b.createLinearGradient(0, flip ? hdBand.height : 0, 0, flip ? hdBand.height - (y1 - y0) / 2 : (y1 - y0) / 2)
    grad.addColorStop(0, 'rgba(0,0,0,0.92)')
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    b.fillStyle = grad
    b.fillRect(0, 0, hdBand.width, hdBand.height)
    b.globalCompositeOperation = 'source-over'
    ctx.drawImage(hdBand, 0, 0, VIEW_W, VIEW_H)
  }
  // Warm light pool following the player, like a lantern in HD-2D scenes.
  if (g.player && g.phase !== 'town') {
    const pr = project(g.player.x, g.player.z, 40, cam)
    const pool = ctx.createRadialGradient(pr.sx, pr.sy, 10, pr.sx, pr.sy, 190)
    pool.addColorStop(0, g.theme === 'forest' ? 'rgba(255,214,150,0.20)' : 'rgba(255,170,100,0.18)')
    pool.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = pool
    ctx.fillRect(pr.sx - 200, pr.sy - 200, 400, 400)
    ctx.globalCompositeOperation = 'source-over'
  }
  ctx.restore()
}

function drawGrade(ctx: CanvasRenderingContext2D, theme: 'forest' | 'factory' | 'frost' | 'ember' | 'anton', time: number): void {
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

function drawFloorGrid(ctx: CanvasRenderingContext2D, cam: number, theme: 'forest' | 'factory' | 'frost' | 'ember' | 'anton'): void {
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
  if (w.rx > 80 && w.color === '#ffd36a') {
    drawReticle(ctx, w, cam, time)
    return
  }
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

function drawRift(ctx: CanvasRenderingContext2D, cam: number, time: number, x: number): void {
  const c = project(x, 155, 0, cam)
  if (c.sx < -160 || c.sx > VIEW_W + 160) return
  const pulse = 1 + Math.sin(time * 4) * 0.05
  ctx.save()
  ctx.globalAlpha = 0.92
  drawVfx(ctx, 'abyss-rift', 0, c.sx, c.gy + 6, 0.62 * pulse * c.depth, 1, 0.95, true)
  ctx.restore()
  ctx.save()
  ctx.font = 'bold 15px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#c99aff'
  ctx.shadowColor = '#5a2ca0'
  ctx.shadowBlur = 8
  ctx.fillText('深渊裂缝', c.sx, c.gy - 196 * c.depth)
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
  if (!['epic','unique','mythic','infinite'].includes(rarity)) return
  const c = project(x, z, 0, cam)
  const epic = rarity === 'epic'
  const h = epic ? c.gy : c.gy * 0.72
  const col = rarity === 'mythic' ? '255, 70, 70' : rarity === 'infinite' ? '110, 255, 210' : epic ? '255, 210, 90' : '255, 130, 210'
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
  if ((a.stunGuardT ?? 0) > 0 && a.broken <= 0) outline = '#ffd35a'
  if (a.broken > 0) outline = '#9ad7ff'
  if (a.flash > 0) outline = '#ffffff'
  // 僵直抖动：受击硬直期间小幅横向抖动，配合闪白/hurt 姿势做打击反馈。
  const jitter = a.hitstun > 0.03 && !a.dead ? Math.sin(time * 90 + a.id * 7) * 1.6 : 0
  const moving = Math.abs(a.vx) + Math.abs(a.vz) > 12
  let pose: EnemyPose = moving ? 'move' : 'idle'
  if (a.dead) pose = 'down'
  else if (a.hitstun > 0.03) pose = 'hurt'
  else if (a.mode === 'windup' || a.fuse) pose = 'windup'
  else if (a.mode === 'charge' || a.mode === 'leap') pose = 'strike'
  else if (a.attackT > 0) pose = a.swung || a.attackT < 0.16 ? 'strike' : 'windup'
  else if (a.telegraph > 0 && !moving) pose = 'windup'
  const sprite = enemyFrame(a.sprite, time, a.id, pose)
  blitKey(ctx, sprite, p.sx + jitter, p.sy, scale, a.facing < 0, outline, a.tint)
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
    // 霸体压制减速提示：头顶显示当前减速百分比，让玩家看出连击压制生效。
    if ((a.armorSlow ?? 0) > 0.02) {
      ctx.font = 'bold 11px sans-serif'
      ctx.textAlign = 'center'
      ctx.lineWidth = 3
      ctx.strokeStyle = 'rgba(0,0,0,0.85)'
      const slowText = `压制 -${Math.round((a.armorSlow ?? 0) * 100)}%`
      // 压制文字放脚下：头顶位置远景时会被顶部 HUD/Boss 条/toast 挡住（实测截图）。
      const slowY = p.gy + 16
      ctx.strokeText(slowText, p.sx, slowY)
      ctx.fillStyle = '#7ee7ff'
      ctx.fillText(slowText, p.sx, slowY)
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
  const scale = bodyScale() * p.depth * (g.landT > 0 ? 0.92 : 1)
  shadow(ctx, p.sx, p.gy, 16 * p.depth)
  if (g.buffT > 0) {
    ctx.save()
    ctx.translate(p.sx, p.gy)
    ctx.scale(1, 0.42)
    ctx.strokeStyle = '#ffb43a'
    ctx.globalAlpha = 0.7
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(0, 0, 16 + Math.sin(g.time * 7) * 2, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = 0.28
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.arc(0, 0, 28 + Math.sin(g.time * 4) * 3, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    for (let i = 0; i < 6; i++) {
      const ph = (g.time * 0.55 + i * 0.17) % 1
      ctx.globalAlpha = (1 - ph) * 0.85
      ctx.fillStyle = i % 2 === 0 ? '#ffe08a' : '#fff6d0'
      ctx.fillRect(p.sx + Math.cos(i * 1.2 + g.time) * 14, p.sy - ph * 52, 2, 2)
    }
    ctx.globalAlpha = 1
  }
  const blink = a.invuln > 0 && Math.floor(g.time * 16) % 2 === 0
  ctx.save()
  ctx.globalAlpha = blink ? 0.45 : 1
  let outline: string | undefined
  if (g.playerSuper()) outline = Math.floor(g.time * 12) % 2 === 0 ? '#ffd35a' : '#ff4455'
  if (a.flash > 0) outline = '#ffffff'
  const pose = frameKey(g.poseKey(), g.time)
  const kick = a.facing * g.recoilVis * 48
  if (g.buffPop > 0) {
    ctx.save()
    ctx.globalAlpha = clamp(g.buffPop / 0.34, 0, 0.7)
    blit(ctx, assets.tint(pose, '#ffb43a'), p.sx - a.facing * 10, p.sy, scale, a.facing < 0)
    ctx.restore()
  }
  blitKey(ctx, pose, p.sx - kick, p.sy, scale, a.facing < 0, outline)
  if (profile.classId === 'priest' && !priestArt()) {
    drawCross(ctx, barrelTip(p.sx - kick, p.sy, a.facing, scale), a.facing)
  }
  ctx.restore()
  if (profile.classId === 'priest' || profile.classId === 'berserker') drawHolyRings(ctx, p.sx, p.gy, g)
  if (g.muzzle > 0) {
    drawMuzzle(ctx, barrelTip(p.sx - kick, p.sy, a.facing, scale), a.facing, g.muzzle, g.muzzleColor, g.muzzleLen, g.time, g.buffT > 0)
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

function drawCross(
  ctx: CanvasRenderingContext2D,
  hand: { x: number; y: number },
  facing: number,
): void {
  ctx.save()
  ctx.translate(hand.x, hand.y)
  ctx.rotate(facing < 0 ? 0.5 : -0.5)
  ctx.fillStyle = '#c9a04a'
  ctx.fillRect(-3, -18, 6, 34)
  ctx.fillRect(-12, -8, 24, 6)
  ctx.fillStyle = '#fff6d0'
  ctx.fillRect(-1, -16, 2, 28)
  ctx.fillRect(-10, -6, 20, 2)
  ctx.restore()
}

function drawHolyRings(ctx: CanvasRenderingContext2D, sx: number, gy: number, g: Game): void {
  const rings = [
    g.blessT > 0 ? '#ffe08a' : '',
    g.honorT > 0 ? '#ffd36a' : '',
    g.guardT > 0 ? '#9ad7ff' : '',
    g.fortT > 0 ? '#ffd35a' : '',
    g.swiftT > 0 ? '#b6ff8a' : '',
    g.mightT > 0 ? '#ff8a6a' : '',
    g.auraT > 0 ? '#fff6d0' : '',
    g.frenzyT > 0 ? '#ff3344' : '',
    g.bloodT > 0 ? '#c1122f' : '',
    g.deathT > 0 ? '#ff6a5a' : '',
  ].filter((color) => color)
  if (!rings.length && g.shield <= 0) return
  ctx.save()
  ctx.translate(sx, gy)
  ctx.scale(1, 0.42)
  rings.forEach((color, i) => {
    ctx.strokeStyle = color
    ctx.globalAlpha = 0.75
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, 0, 18 + i * 7 + Math.sin(g.time * 5 + i) * 1.5, 0, Math.PI * 2)
    ctx.stroke()
  })
  ctx.restore()
  ctx.globalAlpha = 1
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
  if (b.skillId === 'nlotus') {
    const bob = Math.sin(time * 9 + b.x * 0.02) * 14
    drawVfx(ctx, 'nen-dragon', 0, p.sx, p.sy + bob, 1.05, b.vx < 0 ? -1 : 1, 0.98, true)
    return
  }
  if (b.kind === 'shell') {
    const flip = b.vx < 0
    const dir = flip ? -1 : 1
    const blink = b.fuse > 0 && Math.floor(time * 14) % 2 === 0
    const animated = assets.has('gear.shell.0')
    const frame = Math.floor(time * 18) % 4
    const shellKey = animated ? (b.fuse > 0 ? `gear.shellStuck.${blink ? 1 : 0}` : `gear.shell.${frame}`) : assets.has('gear.shell') ? 'gear.shell' : 'prop.shell'
    const shellScale = animated ? 0.82 : shellKey === 'gear.shell' ? 2.55 : 2.15
    if (b.fuse <= 0) {
      // Pixel speed lines and a second flame layer make the shell read as a
      // heavy rocket-propelled round instead of a floating icon.
      ctx.save()
      ctx.globalAlpha = 0.75
      for (let i = 0; i < 5; i++) {
        const yy = p.sy - 14 + i * 7 + Math.sin(time * 31 + i) * 1.5
        ctx.fillStyle = i % 2 ? '#ffb43a' : '#fff0b0'
        ctx.fillRect(p.sx - dir * (58 + i * 9), yy, dir * (24 - i * 2), 3)
      }
      ctx.restore()
      drawVfx(ctx, 'muzzle-fire', frame, p.sx - dir * 48, p.sy, 0.62, dir, 0.9, true)
    }
    blit(ctx, assets.get(shellKey), p.sx, p.sy, shellScale, flip)
    if (b.fuse > 0) {
      const gnd = project(b.x, b.z, 0, cam)
      const pulse = 16 + (0.35 - Math.min(0.35, b.fuse)) * 90
      ctx.save()
      ctx.translate(gnd.sx, gnd.gy)
      ctx.scale(1, 0.45)
      ctx.strokeStyle = blink ? '#ff3030' : '#ffe14a'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.ellipse(0, 0, pulse, pulse, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
    return
  }
  if (b.kind === 'orb') {
    const scale = 0.62 + b.charge * 0.34
    if (!drawVfx(ctx, 'black-hole', time * 10, p.sx, p.sy, scale, 1, 1, false)) {
      const r = 28 + b.charge * 22
      ctx.fillStyle = '#120818'
      ctx.beginPath()
      ctx.arc(p.sx, p.sy, r * 0.42, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#c9a0ff'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.ellipse(p.sx, p.sy, r, r * 0.36, time * 2, 0, Math.PI * 2)
      ctx.stroke()
    }
    return
  }
  if (b.kind === 'missile') {
    const trail = Math.sign(b.vx || 1)
    if (assets.has('gear.microMissile.0')) {
      const frame = Math.floor(time * 18) % 4
      drawVfx(ctx, 'muzzle-ion', frame, p.sx - trail * 38, p.sy, 0.45, trail, 0.75, true)
      blit(ctx, assets.get(`gear.microMissile.${frame}`), p.sx, p.sy, 0.58, trail < 0)
      return
    }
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
    // Projectile shape/color matches the monster that fired it (skillId = enemy:<defId>).
    const src = b.skillId.startsWith('enemy:') ? b.skillId.slice(6) : ''
    const dir = Math.sign(b.vx || 1)
    if (src === 'frost_archer') {
      // Ice arrow: pale shaft, crystal head, fletching.
      ctx.fillStyle = '#bfe9ff'
      ctx.fillRect(p.sx - dir * 10, p.sy - 1, dir * 14, 2)
      ctx.fillStyle = '#e8fbff'
      ctx.beginPath()
      ctx.moveTo(p.sx + dir * 11, p.sy)
      ctx.lineTo(p.sx + dir * 3, p.sy - 4)
      ctx.lineTo(p.sx + dir * 3, p.sy + 4)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#5fb8e8'
      ctx.fillRect(p.sx - dir * 12, p.sy - 4, dir * 4, 3)
      ctx.fillRect(p.sx - dir * 12, p.sy + 1, dir * 4, 3)
      return
    }
    if (src.startsWith('frost_') || src === 'boss_frost') {
      // Ice shard.
      ctx.fillStyle = 'rgba(125,215,255,0.35)'
      ctx.fillRect(p.sx - dir * 14, p.sy - 2, dir * 10, 4)
      ctx.fillStyle = '#aee6ff'
      ctx.beginPath()
      ctx.moveTo(p.sx + dir * 10, p.sy)
      ctx.lineTo(p.sx - dir * 5, p.sy - 5)
      ctx.lineTo(p.sx - dir * 2, p.sy)
      ctx.lineTo(p.sx - dir * 5, p.sy + 5)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(p.sx - 1, p.sy - 1, 4, 2)
      return
    }
    if (src.startsWith('ember_') || src.startsWith('anton_') || src === 'boss_ember' || src === 'furnace_flamer') {
      // Lava fireball with flickering tail.
      const flick = Math.sin(time * 26 + b.id) * 2
      ctx.fillStyle = 'rgba(255,90,40,0.4)'
      ctx.beginPath()
      ctx.arc(p.sx - dir * 8, p.sy, 6 + flick * 0.4, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ff7a2a'
      ctx.beginPath()
      ctx.arc(p.sx, p.sy, 6, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ffd23c'
      ctx.beginPath()
      ctx.arc(p.sx + dir * 1, p.sy - 1, 3.4, 0, Math.PI * 2)
      ctx.fill()
      return
    }
    if (src === 'arc_drone') {
      ctx.strokeStyle = '#7ee7ff'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(p.sx - dir * 12, p.sy + 3)
      ctx.lineTo(p.sx - dir * 4, p.sy - 4)
      ctx.lineTo(p.sx + dir * 2, p.sy + 3)
      ctx.lineTo(p.sx + dir * 10, p.sy - 2)
      ctx.stroke()
      ctx.fillStyle = '#eaffff'
      ctx.fillRect(p.sx - 2, p.sy - 2, 4, 4)
      return
    }
    if (src === 'poison_bloom') {
      ctx.fillStyle = '#9dff57'
      ctx.beginPath()
      ctx.arc(p.sx, p.sy, 5, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#eaffc8'
      ctx.fillRect(p.sx - 2, p.sy - 3, 3, 3)
      return
    }
    if (src === 'shadow_assassin' || src === 'goblin_shaman') {
      ctx.fillStyle = '#b07dff'
      ctx.beginPath()
      ctx.moveTo(p.sx + dir * 9, p.sy)
      ctx.lineTo(p.sx - dir * 6, p.sy - 4)
      ctx.lineTo(p.sx - dir * 3, p.sy)
      ctx.lineTo(p.sx - dir * 6, p.sy + 4)
      ctx.closePath()
      ctx.fill()
      return
    }
    if (src === 'rock_golem') {
      ctx.fillStyle = '#8a6f4d'
      ctx.fillRect(p.sx - 5, p.sy - 5, 10, 10)
      ctx.fillStyle = '#c9b18a'
      ctx.fillRect(p.sx - 5, p.sy - 5, 10, 3)
      return
    }
    ctx.fillStyle = '#ff5a4a'
    ctx.fillRect(p.sx - 4, p.sy - 2, 8, 4)
    ctx.fillStyle = '#ffd0c8'
    ctx.fillRect(p.sx - dir * 8, p.sy - 1, 6, 2)
    return
  }
  const dir = Math.sign(b.vx || 1)
  if (b.skillId === 'hcross') {
    ctx.save()
    ctx.translate(p.sx, p.sy)
    ctx.rotate(dir * 0.08)
    ctx.fillStyle = 'rgba(255, 196, 72, 0.28)'
    ctx.fillRect(-dir * 46, -16, dir * 46, 32)
    ctx.fillStyle = '#fff8e4'
    ctx.fillRect(-8, -34, 16, 68)
    ctx.fillRect(-30, -9, 60, 18)
    ctx.fillStyle = '#ffd36a'
    ctx.fillRect(-4, -28, 8, 56)
    ctx.fillRect(-24, -4, 48, 8)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(-2, -22, 4, 44)
    ctx.fillRect(-18, -2, 36, 4)
    ctx.restore()
    return
  }
  if (b.skillId === 'horb') {
    const pulse = 22 + Math.sin(time * 12) * 3
    ctx.fillStyle = 'rgba(255, 168, 48, 0.35)'
    ctx.beginPath()
    ctx.arc(p.sx - dir * 22, p.sy, pulse * 0.72, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffb43a'
    ctx.beginPath()
    ctx.arc(p.sx, p.sy, pulse + 8, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fff6d0'
    ctx.beginPath()
    ctx.arc(p.sx, p.sy, pulse, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(p.sx - 4, p.sy - 5, pulse * 0.38, 0, Math.PI * 2)
    ctx.fill()
    drawVfx(ctx, 'ring', Math.floor(time * 10), p.sx, p.sy, 0.42, 1, 0.9, true)
    drawVfx(ctx, 'slash', Math.floor(time * 12), p.sx, p.sy, 0.55, dir, 0.55, true)
    return
  }
  if (b.skillId === 'nlotus') {
    const bob = Math.sin(time * 9 + b.x * 0.02) * 14
    drawVfx(ctx, 'nen-dragon', 0, p.sx, p.sy + bob, 1.05, dir, 0.98, true)
    return
  }
  if (b.skillId === 'bblade') {
    // Thin piercing blood blade: long orange-red spear wave with a red wake.
    drawVfx(ctx, 'blood-slash-red', Math.floor(time * 14), p.sx - dir * 48, p.sy - 6, 0.78, dir, 0.75, true)
    if (!drawVfx(ctx, 'blood-cross-h', Math.floor(time * 16), p.sx, p.sy, 1.0, dir, 0.98, true)) {
      ctx.save(); ctx.translate(p.sx,p.sy)
      ctx.fillStyle='#8f0f22'; ctx.beginPath(); ctx.moveTo(dir*72,0); ctx.lineTo(-dir*40,-26); ctx.lineTo(-dir*14,0); ctx.lineTo(-dir*40,26); ctx.closePath(); ctx.fill()
      ctx.fillStyle='#ffd0c8'; ctx.fillRect(-dir*36,-3,dir*96,6)
      ctx.restore()
    }
    return
  }
  if (b.skillId === 'gatling') {
    if (assets.has('gear.tracer.0')) {
      const frame = Math.floor(time * 24 + b.x * 0.05) % 4
      blit(ctx, assets.get(`gear.tracer.${frame}`), p.sx, p.sy, 0.62, dir < 0)
      ctx.globalAlpha = 0.5
      ctx.fillStyle = '#ffb43a'
      ctx.fillRect(p.sx - dir * 64, p.sy - 5, dir * 20, 2)
      ctx.fillRect(p.sx - dir * 58, p.sy + 4, dir * 14, 2)
      ctx.globalAlpha = 1
      return
    }
    ctx.fillStyle = '#ffe14a'
    ctx.fillRect(p.sx - dir * 18, p.sy - 1, dir * 24, 3)
    ctx.fillStyle = '#fff'
    ctx.fillRect(p.sx + dir * 2, p.sy - 1, dir * 6, 2)
    return
  }
  ctx.fillStyle = '#fff'
  ctx.fillRect(p.sx - dir * 4, p.sy - 1, dir * 8, 2)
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

// 聚念气功波: giant golden dragon beam cannon, tiled beam + dragon head.
function drawNenBeam(
  ctx: CanvasRenderingContext2D,
  b: { x: number; z: number; y: number; len: number; dir: number; thick: number },
  cam: number,
  time: number,
  alpha: number,
): void {
  const p = project(b.x, b.z, b.y, cam)
  const x0 = b.dir > 0 ? p.sx : p.sx - b.len
  const x1 = x0 + b.len
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.globalCompositeOperation = 'lighter'
  // Layered continuous beam: outer glow, golden body, white-hot core.
  // Wavy edges animated by time so it reads as raw energy, not a tiled sprite.
  const layers: [number, string, number][] = [
    [b.thick * 2.9, 'rgba(255,130,20,0.22)', 14],
    [b.thick * 2.1, 'rgba(255,160,30,0.5)', 10],
    [b.thick * 1.45, 'rgba(255,190,50,0.9)', 7],
    [b.thick * 0.9, 'rgba(255,220,110,0.98)', 4],
    [b.thick * 0.42, 'rgba(255,252,230,1)', 2],
  ]
  for (const [h, color, amp] of layers) {
    ctx.fillStyle = color
    ctx.beginPath()
    const steps = 36
    for (let i = 0; i <= steps; i++) {
      const x = x0 + (b.len * i) / steps
      const wob = Math.sin(time * 34 + i * 1.35) * amp + Math.sin(time * 57 + i * 2.7) * amp * 0.5
      const taper = i === 0 ? 0.55 : 1
      const y = p.sy - (h / 2) * taper + wob
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    for (let i = steps; i >= 0; i--) {
      const x = x0 + (b.len * i) / steps
      const wob = Math.sin(time * 38 + i * 1.5 + 2) * amp + Math.sin(time * 61 + i * 2.9) * amp * 0.5
      const taper = i === 0 ? 0.55 : 1
      ctx.lineTo(x, p.sy + (h / 2) * taper + wob)
    }
    ctx.closePath()
    ctx.fill()
  }
  // Lightning arcs crawling along the beam.
  ctx.strokeStyle = 'rgba(255,240,180,0.55)'
  ctx.lineWidth = 2
  for (let a = 0; a < 5; a++) {
    ctx.beginPath()
    const baseY = p.sy + Math.sin(time * 23 + a * 2.4) * b.thick * 0.55
    for (let i = 0; i <= 24; i++) {
      const x = x0 + (b.len * i) / 24
      const y = baseY + Math.sin(time * 70 + i * 3.1 + a * 5) * 9
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  // Speed streaks inside the beam.
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  for (let i = 0; i < 26; i++) {
    const t = (i / 26 + time * 1.9) % 1
    const x = b.dir > 0 ? x0 + b.len * t : x1 - b.len * t
    const y = p.sy + Math.sin(i * 12.9) * b.thick * 0.42
    ctx.fillRect(x, y, 26 + (i % 4) * 12, 2)
  }
  ctx.globalCompositeOperation = 'source-over'
  // Dragon head riding the front, muzzle orb at the palms.
  const headX = p.sx + b.dir * Math.min(b.len - 40, 640)
  drawVfx(ctx, 'nen-dragonhead', 0, headX, p.sy, 1.5, b.dir, alpha, true)
  drawVfx(ctx, 'nen-bigorb', 0, p.sx, p.sy, 0.95, b.dir, alpha, true)
  ctx.restore()
}

function drawBeamFx(
  ctx: CanvasRenderingContext2D,
  b: { x: number; z: number; y: number; len: number; dir: number; thick: number; life: number; max: number; color: string; tx: number; tz: number; vertical: boolean; style?: 'laser' | 'column' | 'pillar' | 'judgment' | 'nenbeam'; charged?: boolean },
  cam: number,
  time: number,
): void {
  const alpha = clamp(b.life / b.max, 0, 1)
  ctx.globalAlpha = alpha
  if (b.style === 'nenbeam') {
    drawNenBeam(ctx, b, cam, time, alpha)
    return
  }
  if (b.style === 'laser') {
    drawLaserBeam(ctx, b, cam, alpha)
    return
  }
  if (b.style === 'judgment') {
    drawJudgment(ctx, b, cam, time, alpha)
    return
  }
  if (b.style === 'column' || b.style === 'pillar') {
    drawColumn(ctx, b, cam, time, alpha)
    return
  }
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

function drawBoom(ctx: CanvasRenderingContext2D, b: { x: number; z: number; r: number; life: number; max: number; color: string; style?: 'fire' | 'dome' | 'sun' | 'blast' | 'tornado' | 'seal' }, cam: number): void {
  const p = project(b.x, b.z, 0, cam)
  const k = 1 - b.life / b.max
  if (b.style === 'blast') {
    drawBurst(ctx, p.sx, p.gy - b.r * 0.42, b.r * 2.05, k, 'explosion-large', false)
    drawBurst(ctx, p.sx, p.gy - b.r * 0.2, b.r * 1.35, k, 'sv-explosion', false)
    ctx.save()
    ctx.translate(p.sx, p.gy)
    ctx.globalAlpha = (1 - k) * 0.8
    ctx.fillStyle = '#141210'
    for (let i = 0; i < 7; i++) {
      const ang = i * 0.9 + k
      const rad = b.r * (0.35 + k * 1.15)
      ctx.beginPath()
      ctx.arc(Math.cos(ang) * rad * 0.4, -b.r * (0.2 + k * 0.7) + Math.sin(ang) * 10, rad * 0.55, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
    ctx.save()
    ctx.translate(p.sx, p.gy)
    ctx.scale(1, 0.42)
    ctx.strokeStyle = '#ff2a22'
    ctx.globalAlpha = 1 - k
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.ellipse(0, 0, b.r * (0.3 + k * 1.05), b.r * (0.3 + k * 1.05), 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    ctx.globalAlpha = 1
    return
  }
  if (b.style === 'tornado') {
    // 念帝旋天破：拔地而起的金色念气龙卷，螺旋带层层上卷，高度约大半屏。
    const grow = Math.min(1, k * 3)
    const fade = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1
    const H = b.r * 1.55 * grow
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 26; i++) {
      const t = i / 25
      const yy = p.gy - t * H
      const w = b.r * (0.34 + t * 0.85) * (0.9 + 0.1 * Math.sin(k * 22 + i))
      ctx.globalAlpha = fade * (0.2 - t * 0.09)
      ctx.fillStyle = i % 3 ? '#ffd36a' : '#fff3bf'
      ctx.beginPath()
      ctx.ellipse(p.sx + Math.sin(k * 18 + t * 9) * b.r * 0.08, yy, w, Math.max(4, b.r * 0.075), 0, 0, Math.PI * 2)
      ctx.fill()
    }
    // 螺旋光带
    ctx.lineWidth = 5
    for (let band = 0; band < 3; band++) {
      ctx.strokeStyle = band === 1 ? '#9be7ff' : '#ffe9a8'
      ctx.globalAlpha = fade * 0.75
      ctx.beginPath()
      for (let i = 0; i <= 40; i++) {
        const t = i / 40
        const ang = k * 26 + band * 2.1 + t * 11
        const w = b.r * (0.36 + t * 0.9)
        const xx = p.sx + Math.cos(ang) * w
        const yy = p.gy - t * H + Math.sin(ang) * b.r * 0.07
        if (i === 0) ctx.moveTo(xx, yy)
        else ctx.lineTo(xx, yy)
      }
      ctx.stroke()
    }
    ctx.restore()
    ctx.globalAlpha = 1
    return
  }
  if (b.style === 'seal') {
    // 念印幻流破：地面念印法阵，金（炎龙）青（青龙）双环 + 旋转符文刻度 + 莲瓣。
    const grow = Math.min(1, k * 4)
    const fade = k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1
    const R = b.r * grow
    ctx.save()
    ctx.translate(p.sx, p.gy)
    ctx.scale(1, 0.42)
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = fade * 0.08
    ctx.fillStyle = '#ffd36a'
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill()
    for (const [rr, col, lw] of [[1, '#ffd36a', 5], [0.86, '#9be7ff', 3], [0.62, '#ffe9a8', 4], [0.4, '#ffb7d5', 3]] as const) {
      ctx.globalAlpha = fade * 0.9
      ctx.strokeStyle = col
      ctx.lineWidth = lw
      ctx.beginPath(); ctx.arc(0, 0, R * rr, 0, Math.PI * 2); ctx.stroke()
    }
    // 旋转符文刻度
    ctx.lineWidth = 4
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + k * 2.4
      ctx.strokeStyle = i % 2 ? '#9be7ff' : '#ffd36a'
      ctx.globalAlpha = fade
      ctx.beginPath()
      ctx.moveTo(Math.cos(ang) * R * 0.88, Math.sin(ang) * R * 0.88)
      ctx.lineTo(Math.cos(ang) * R * 0.99, Math.sin(ang) * R * 0.99)
      ctx.stroke()
    }
    // 莲瓣
    ctx.lineWidth = 3
    ctx.strokeStyle = '#ffb7d5'
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 - k * 1.6
      ctx.globalAlpha = fade * 0.85
      ctx.beginPath()
      ctx.ellipse(Math.cos(ang) * R * 0.5, Math.sin(ang) * R * 0.5, R * 0.2, R * 0.09, ang, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.restore()
    ctx.globalAlpha = 1
    return
  }
  if (b.style === 'fire') {
    if (!drawBurst(ctx, p.sx, p.gy - b.r * 0.12, b.r, k, b.r >= 48 ? 'sv-explosion' : 'explosion-medium', false)) {
      drawFireball(ctx, p.sx, p.gy, b.r, k)
    }
    return
  }
  if (b.style === 'dome') {
    drawDome(ctx, p.sx, p.gy, b.r, k)
    drawBurst(ctx, p.sx, p.gy - b.r * 0.2, b.r, k, 'explosion-large', false)
    drawVfx(ctx, 'bolt', Math.floor(k * 4), p.sx, p.gy, Math.max(0.7, b.r / 105), 1, 1 - k * 0.35, true)
    drawHalo(ctx, p.sx, p.gy, b.r, k)
    return
  }
  if (b.style === 'sun') {
    const hole = (b.r * (0.7 + k * 0.45)) / 96
    if (!drawVfx(ctx, 'black-hole', k * 16, p.sx, p.gy - b.r * 0.2, hole, 1, 1 - k * 0.2, false)) drawSun(ctx, p.sx, p.gy, b.r, k)
    drawBurst(ctx, p.sx, p.gy - b.r * 0.16, b.r, k, 'explosion-large', false)
    drawHalo(ctx, p.sx, p.gy, b.r, k)
    return
  }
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

/** 女圣骑士圣光特效绘制：金白圣光 + 十字纹章，additive 叠加不遮角色本体。 */
function drawHolyFx(ctx: CanvasRenderingContext2D, h: HolyFx, cam: number, time: number): void {
  const k = clamp(1 - h.life / h.max, 0, 1)
  const fade = k > 0.72 ? 1 - (k - 0.72) / 0.28 : 1
  ctx.save()
  ctx.globalCompositeOperation = h.kind === 'hammer' || h.kind === 'spear' || h.kind === 'skyspear' ? 'source-over' : 'lighter'
  if (h.kind === 'arc') drawHolyArc(ctx, h, cam, k, fade)
  else if (h.kind === 'seal') drawHolySeal(ctx, h, cam, time, k, fade)
  else if (h.kind === 'hammer') drawHolyHammer(ctx, h, cam, k, fade)
  else if (h.kind === 'spear') drawHolySpear(ctx, h, cam, k, fade)
  else if (h.kind === 'skyspear') drawHolySkySpear(ctx, h, cam, k, fade)
  else if (h.kind === 'buff') drawHolyBuff(ctx, h, cam, k, fade)
  else drawHolyCrossBurst(ctx, h, cam, k, fade)
  ctx.restore()
  ctx.globalAlpha = 1
}

function holyCrossMark(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, alpha: number): void {
  ctx.globalAlpha = alpha
  ctx.fillStyle = '#fffdf2'
  ctx.fillRect(x - s * 0.14, y - s * 0.82, s * 0.28, s * 1.64)
  ctx.fillRect(x - s * 0.62, y - s * 0.42, s * 1.24, s * 0.28)
  ctx.fillStyle = '#ffd36a'
  ctx.fillRect(x - s * 0.07, y - s * 0.7, s * 0.14, s * 1.4)
  ctx.fillRect(x - s * 0.5, y - s * 0.35, s, s * 0.14)
}

/** 大十字挥舞光弧：三段不同扫向，金外晕+白芯+拖尾残弧。 */
function drawHolyArc(ctx: CanvasRenderingContext2D, h: HolyFx, cam: number, k: number, fade: number): void {
  const p = project(h.x, h.z, h.y + 56, cam)
  const R = h.r * p.depth
  const ease = 1 - Math.pow(1 - k, 2.2)
  // step0 横扫（上后→下前）/ step1 反手上挑（下前→上前）/ step2 过头下劈
  const [a0, a1] = h.step === 1 ? [0.95, -1.75] : h.step === 2 ? [-2.75, 0.95] : [-2.05, 0.8]
  ctx.translate(p.sx, p.sy)
  ctx.scale(h.dir, 1)
  ctx.lineCap = 'round'
  const sweep = (from: number, to: number, width: number, color: string, alpha: number, rad: number) => {
    ctx.globalAlpha = alpha * fade
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.arc(0, 0, rad, from, to, to < from)
    ctx.stroke()
  }
  const head = a0 + (a1 - a0) * ease
  const tail = a0 + (a1 - a0) * Math.max(0, ease - 0.55)
  // 拖尾残弧（更淡更宽）
  sweep(tail, head, R * 0.3, '#ffb43a', 0.12, R * 0.92)
  sweep(tail, head, R * 0.19, '#ffd36a', 0.3, R * 0.96)
  sweep(tail, head, R * 0.1, '#fff3bf', 0.6, R)
  sweep(Math.max(tail, head - Math.sign(a1 - a0) * 0.5), head, R * 0.045, '#ffffff', 0.95, R * 1.02)
  // 弧头十字星芒
  const hx = Math.cos(head) * R * 1.02
  const hy = Math.sin(head) * R * 1.02
  holyCrossMark(ctx, hx, hy, R * 0.16, 0.9 * fade)
  // 沿弧圣光碎屑
  ctx.fillStyle = '#ffe9a8'
  for (let i = 0; i < 7; i++) {
    const t = Math.max(0, ease - i * 0.09)
    const ang = a0 + (a1 - a0) * t
    ctx.globalAlpha = fade * (0.85 - i * 0.11)
    const rr = R * (0.82 + (i % 3) * 0.13)
    ctx.fillRect(Math.cos(ang) * rr - 2, Math.sin(ang) * rr - 2, 4, 4)
  }
}

/** 地面十字纹章光纹：双环+十字+旋转刻度，贴地不遮角色。 */
function drawHolySeal(ctx: CanvasRenderingContext2D, h: HolyFx, cam: number, time: number, k: number, fade: number): void {
  const p = project(h.x, h.z, 0, cam)
  const grow = Math.min(1, k * 4.5)
  const R = h.r * p.depth * (0.55 + grow * 0.45)
  ctx.translate(p.sx, p.gy)
  ctx.scale(1, 0.42)
  ctx.globalAlpha = fade * 0.05
  ctx.fillStyle = '#ffd36a'
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill()
  for (const [rr, col, lw] of [[1, '#ffd36a', 3], [0.82, '#fff3bf', 2], [0.58, '#ffb43a', 2]] as const) {
    ctx.globalAlpha = fade * 0.75
    ctx.strokeStyle = col
    ctx.lineWidth = lw
    ctx.beginPath(); ctx.arc(0, 0, R * rr, 0, Math.PI * 2); ctx.stroke()
  }
  // 十字纹章（地面透视下纵向拉长补偿）
  // 地面十字：透视压扁后横臂仍宽于纵臂，避免读成竖立的十字架
  ctx.globalAlpha = fade * 0.5
  ctx.fillStyle = '#fff6d0'
  ctx.fillRect(-R * 0.035, -R * 0.52, R * 0.07, R * 1.04)
  ctx.fillRect(-R * 0.5, -R * 0.2, R, R * 0.1)
  ctx.fillStyle = '#ffd36a'
  ctx.fillRect(-R * 0.018, -R * 0.44, R * 0.036, R * 0.88)
  ctx.fillRect(-R * 0.42, -R * 0.175, R * 0.84, R * 0.05)
  // 旋转符文刻度
  ctx.lineWidth = 3
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + time * 1.8
    ctx.strokeStyle = i % 2 ? '#fff3bf' : '#ffd36a'
    ctx.globalAlpha = fade * 0.9
    ctx.beginPath()
    ctx.moveTo(Math.cos(ang) * R * 0.86, Math.sin(ang) * R * 0.86)
    ctx.lineTo(Math.cos(ang) * R * 0.97, Math.sin(ang) * R * 0.97)
    ctx.stroke()
  }
  // 四角小十字
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4
    const cx = Math.cos(ang) * R * 0.7
    const cy = Math.sin(ang) * R * 0.7
    ctx.globalAlpha = fade * 0.85
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(cx - 2, cy - R * 0.09, 4, R * 0.18)
    ctx.fillRect(cx - R * 0.06, cy - 2, R * 0.12, 4)
  }
}

/** 天降圣光巨锤：预警期加速下落，命中帧砸地+冲击环+地面裂光。 */
function drawHolyHammer(ctx: CanvasRenderingContext2D, h: HolyFx, cam: number, k: number, fade: number): void {
  const p = project(h.x, h.z, 0, cam)
  const R = h.r * p.depth
  const fall = clamp(k / Math.max(0.05, h.hitAt), 0, 1)
  const drop = (1 - fall * fall) * 360 * p.depth
  const landed = k >= h.hitAt
  const squash = landed ? 1 - Math.max(0, 0.12 - (k - h.hitAt) * 0.6) : 1
  // 下落光轨
  if (!landed) {
    const grad = ctx.createLinearGradient(p.sx, p.gy - drop - R * 2.4, p.sx, p.gy - drop)
    grad.addColorStop(0, 'rgba(255,211,106,0)')
    grad.addColorStop(1, 'rgba(255,243,191,0.32)')
    ctx.globalAlpha = fade
    ctx.fillStyle = grad
    ctx.fillRect(p.sx - R * 0.26, p.gy - drop - R * 2.4, R * 0.52, R * 2.4)
  }
  ctx.translate(p.sx, p.gy - drop)
  ctx.scale(h.dir, squash)
  ctx.rotate(landed ? 0.1 : 0.32 * (1 - fall) + 0.1)
  // 落地后锤体迅速消散，只留冲击环，避免金块长时间糊在地上
  const bodyFade = landed ? Math.max(0, 1 - (k - h.hitAt) / Math.max(0.05, 1 - h.hitAt) * 1.6) : 1
  ctx.globalAlpha = fade * bodyFade
  // 锤柄（斜向后上）
  ctx.strokeStyle = '#8a5a1a'
  ctx.lineWidth = R * 0.16
  ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(0, -R * 0.2); ctx.lineTo(-R * 0.85, -R * 1.85); ctx.stroke()
  ctx.strokeStyle = '#ffe9a8'
  ctx.lineWidth = R * 0.05
  ctx.beginPath(); ctx.moveTo(0, -R * 0.2); ctx.lineTo(-R * 0.85, -R * 1.85); ctx.stroke()
  // 锤头：斜切面锤身（上亮下暗）+ 深色十字刻纹，不再是平金块
  const hw = R * 1.28
  const hh = R * 0.66
  const bevel = hh * 0.3
  const headPath = () => {
    ctx.beginPath()
    ctx.moveTo(-hw / 2 + bevel, -hh)
    ctx.lineTo(hw / 2 - bevel, -hh)
    ctx.lineTo(hw / 2, -hh + bevel)
    ctx.lineTo(hw / 2, -bevel * 0.6)
    ctx.lineTo(hw / 2 - bevel, 0)
    ctx.lineTo(-hw / 2 + bevel, 0)
    ctx.lineTo(-hw / 2, -bevel * 0.6)
    ctx.lineTo(-hw / 2, -hh + bevel)
    ctx.closePath()
  }
  ctx.fillStyle = '#e8a83a'
  headPath(); ctx.fill()
  ctx.fillStyle = '#ffd36a'
  ctx.beginPath()
  ctx.moveTo(-hw / 2 + bevel, -hh); ctx.lineTo(hw / 2 - bevel, -hh)
  ctx.lineTo(hw / 2, -hh + bevel); ctx.lineTo(hw / 2, -hh * 0.55)
  ctx.lineTo(-hw / 2, -hh * 0.55); ctx.lineTo(-hw / 2, -hh + bevel)
  ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#b87a24'
  ctx.fillRect(-hw / 2, -hh * 0.2, hw, hh * 0.2)
  // 两侧锤面
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#fff0be'
    ctx.fillRect(sx > 0 ? hw / 2 - hw * 0.13 : -hw / 2, -hh * 0.82, hw * 0.13, hh * 0.64)
  }
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#ffe9a8'
    ctx.beginPath()
    ctx.moveTo(sx * hw * 0.5, -hh * 0.5)
    ctx.lineTo(sx * hw * 0.66, -hh * 0.34)
    ctx.lineTo(sx * hw * 0.5, -hh * 0.18)
    ctx.closePath(); ctx.fill()
  }
  // 深色刻纹十字（白十字在金锤上看不见）
  ctx.globalAlpha = fade * bodyFade
  ctx.fillStyle = '#8a5a1a'
  ctx.fillRect(-R * 0.045, -hh * 0.82, R * 0.09, hh * 0.64)
  ctx.fillRect(-R * 0.2, -hh * 0.62, R * 0.4, R * 0.09)
  ctx.fillStyle = '#49b6e8'
  ctx.beginPath()
  ctx.moveTo(0, -hh * 0.66); ctx.lineTo(R * 0.09, -hh * 0.52); ctx.lineTo(0, -hh * 0.38); ctx.lineTo(-R * 0.09, -hh * 0.52)
  ctx.closePath(); ctx.fill()
  ctx.globalAlpha = fade * bodyFade * 0.9
  ctx.strokeStyle = '#8a5a1a'
  ctx.lineWidth = 3
  headPath(); ctx.stroke()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  // 砸地冲击环 + 裂光
  if (landed) {
    const ik = clamp((k - h.hitAt) / Math.max(0.05, 1 - h.hitAt), 0, 1)
    ctx.save()
    ctx.translate(p.sx, p.gy)
    ctx.scale(1, 0.42)
    ctx.globalAlpha = fade * (1 - ik) * 0.95
    ctx.strokeStyle = '#fff3bf'
    ctx.lineWidth = 6
    ctx.beginPath(); ctx.arc(0, 0, R * (0.5 + ik * 1.5), 0, Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = '#ffd36a'
    ctx.lineWidth = 3
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.4
      ctx.beginPath()
      ctx.moveTo(Math.cos(ang) * R * 0.3, Math.sin(ang) * R * 0.3)
      ctx.lineTo(Math.cos(ang) * R * (0.8 + ik * 0.9), Math.sin(ang) * R * (0.8 + ik * 0.9))
      ctx.stroke()
    }
    ctx.restore()
  }
}

/** 胜利之矛：光矛实体贯穿 + 拖尾光带 + 矛翼。 */
function drawHolySpear(ctx: CanvasRenderingContext2D, h: HolyFx, cam: number, k: number, fade: number): void {
  const p = project(h.x, h.z, h.y, cam)
  const ease = Math.min(1, k * 1.25)
  const headX = p.sx + h.dir * h.r * p.depth * ease
  const len = 150 * p.depth
  const tailX = headX - h.dir * len
  // 拖尾光带
  const grad = ctx.createLinearGradient(tailX, p.sy, headX, p.sy)
  grad.addColorStop(0, 'rgba(255,180,58,0)')
  grad.addColorStop(0.7, 'rgba(255,211,106,0.45)')
  grad.addColorStop(1, 'rgba(255,255,255,0.9)')
  ctx.globalAlpha = fade
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.moveTo(tailX, p.sy)
  ctx.lineTo(headX - h.dir * len * 0.35, p.sy - 13 * p.depth)
  ctx.lineTo(headX, p.sy)
  ctx.lineTo(headX - h.dir * len * 0.35, p.sy + 13 * p.depth)
  ctx.closePath(); ctx.fill()
  ctx.translate(headX, p.sy)
  ctx.scale(h.dir, 1)
  const u = p.depth
  // 矛杆
  ctx.strokeStyle = '#ffd36a'
  ctx.lineWidth = 5 * u
  ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(-120 * u, 0); ctx.lineTo(6 * u, 0); ctx.stroke()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2 * u
  ctx.beginPath(); ctx.moveTo(-120 * u, 0); ctx.lineTo(6 * u, 0); ctx.stroke()
  // 矛尖菱形 + 矛翼
  ctx.fillStyle = '#fffdf2'
  ctx.beginPath()
  ctx.moveTo(52 * u, 0); ctx.lineTo(6 * u, -13 * u); ctx.lineTo(-14 * u, 0); ctx.lineTo(6 * u, 13 * u)
  ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#ffd36a'
  for (const sy of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(-16 * u, sy * 4 * u)
    ctx.lineTo(-52 * u, sy * 30 * u)
    ctx.lineTo(-38 * u, sy * 5 * u)
    ctx.closePath(); ctx.fill()
  }
  holyCrossMark(ctx, -30 * u, 0, 15 * u, fade)
}

/** 惩戒圣枪：天降巨矛斜插落点，命中后十字光爆。 */
function drawHolySkySpear(ctx: CanvasRenderingContext2D, h: HolyFx, cam: number, k: number, fade: number): void {
  const p = project(h.x, h.z, 0, cam)
  const R = h.r * p.depth
  const fall = clamp(k / Math.max(0.05, h.hitAt), 0, 1)
  const drop = (1 - fall * fall) * 420 * p.depth
  const landed = k >= h.hitAt
  ctx.translate(p.sx + h.dir * drop * 0.35, p.gy - drop)
  ctx.rotate(h.dir * 0.34)
  ctx.globalAlpha = fade
  const L = R * 2.6
  // 光轨
  const grad = ctx.createLinearGradient(0, -L * 1.5, 0, 0)
  grad.addColorStop(0, 'rgba(255,211,106,0)')
  grad.addColorStop(1, 'rgba(255,243,191,0.55)')
  ctx.fillStyle = grad
  ctx.fillRect(-R * 0.16, -L * 1.5, R * 0.32, L * 1.5)
  // 矛杆+巨尖
  ctx.strokeStyle = '#ffd36a'
  ctx.lineWidth = R * 0.09
  ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(0, -L); ctx.lineTo(0, -R * 0.3); ctx.stroke()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = R * 0.035
  ctx.beginPath(); ctx.moveTo(0, -L); ctx.lineTo(0, -R * 0.3); ctx.stroke()
  ctx.fillStyle = '#fffdf2'
  ctx.beginPath()
  ctx.moveTo(0, R * 0.12); ctx.lineTo(-R * 0.24, -R * 0.55); ctx.lineTo(0, -R * 0.38); ctx.lineTo(R * 0.24, -R * 0.55)
  ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#ffd36a'
  for (const sx of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(sx * R * 0.06, -R * 0.62)
    ctx.lineTo(sx * R * 0.55, -R * 1.25)
    ctx.lineTo(sx * R * 0.2, -R * 0.6)
    ctx.closePath(); ctx.fill()
  }
  holyCrossMark(ctx, 0, -R * 0.95, R * 0.34, fade)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  if (landed) {
    const ik = clamp((k - h.hitAt) / Math.max(0.05, 1 - h.hitAt), 0, 1)
    ctx.save()
    ctx.translate(p.sx, p.gy)
    ctx.scale(1, 0.42)
    ctx.globalAlpha = fade * (1 - ik)
    ctx.strokeStyle = '#fff3bf'
    ctx.lineWidth = 7
    ctx.beginPath(); ctx.arc(0, 0, R * (0.4 + ik * 1.3), 0, Math.PI * 2); ctx.stroke()
    ctx.restore()
  }
}

/** 命中十字爆闪：十字光柱芯 + 放射光线 + 扩散环。 */
function drawHolyCrossBurst(ctx: CanvasRenderingContext2D, h: HolyFx, cam: number, k: number, fade: number): void {
  const p = project(h.x, h.z, h.y, cam)
  const R = h.r * p.depth * (0.5 + k * 0.9)
  ctx.translate(p.sx, p.sy)
  // 放射光线
  ctx.lineCap = 'round'
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + 0.39
    const inner = R * 0.35
    const outer = R * (i % 2 ? 0.95 : 1.3)
    ctx.globalAlpha = fade * (i % 2 ? 0.4 : 0.65)
    ctx.strokeStyle = i % 2 ? '#ffd36a' : '#fff3bf'
    ctx.lineWidth = i % 2 ? 3 : 5
    ctx.beginPath()
    ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner)
    ctx.lineTo(Math.cos(ang) * outer, Math.sin(ang) * outer)
    ctx.stroke()
  }
  // 十字芯
  holyCrossMark(ctx, 0, 0, R * 0.58, fade * 0.9)
  // 扩散环
  ctx.globalAlpha = fade * 0.8
  ctx.strokeStyle = '#ffe9a8'
  ctx.lineWidth = 3
  ctx.beginPath(); ctx.arc(0, 0, R * 1.05, 0, Math.PI * 2); ctx.stroke()
  ctx.globalAlpha = fade * 0.5
  ctx.fillStyle = '#ffffff'
  ctx.beginPath(); ctx.arc(0, 0, R * 0.22 * (1 - k * 0.5), 0, Math.PI * 2); ctx.fill()
}

/** 四祝福施放特效：勇气上升箭羽 / 守护护盾环 / 智慧书页光 / 天使羽翼，颜色与 HUD 一致。 */
function drawHolyBuff(ctx: CanvasRenderingContext2D, h: HolyFx, cam: number, k: number, fade: number): void {
  const p = project(h.x, h.z, h.y, cam)
  const rise = k * 46 * p.depth
  const colors = ['#ffe08a', '#9ad7ff', '#c8a8ff', '#fff3bf']
  const col = colors[h.step] ?? '#ffe08a'
  ctx.translate(p.sx, p.gy - rise)
  ctx.lineCap = 'round'
  if (h.step === 0) {
    // 勇气：三道上升箭羽（攻击力提升）
    for (let i = 0; i < 3; i++) {
      const y = -6 - i * 24 + k * 10
      const wdt = 46 - i * 7
      ctx.globalAlpha = fade * (0.95 - i * 0.22)
      ctx.strokeStyle = i === 0 ? '#ff9a4a' : col
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.moveTo(-wdt, y); ctx.lineTo(0, y - 16); ctx.lineTo(wdt, y)
      ctx.stroke()
    }
    holyCrossMark(ctx, 0, -96, 20, fade)
  } else if (h.step === 1) {
    // 守护：护盾环绕身体扩散
    for (let i = 0; i < 2; i++) {
      const rr = (30 + k * 34 + i * 14) * p.depth
      ctx.globalAlpha = fade * (0.85 - i * 0.3)
      ctx.strokeStyle = col
      ctx.lineWidth = 4 - i
      ctx.beginPath()
      ctx.ellipse(0, -52 * p.depth, rr, rr * 1.25, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    holyCrossMark(ctx, 0, -58 * p.depth, 17, fade)
  } else if (h.step === 2) {
    // 智慧：书页光片环绕上升
    for (let i = 0; i < 6; i++) {
      const ang = i / 6 * Math.PI * 2 + k * 2.2
      const x = Math.cos(ang) * 40 * p.depth
      const y = -30 - i * 9 - k * 26
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(Math.sin(ang) * 0.6)
      ctx.globalAlpha = fade * 0.9
      ctx.fillStyle = i % 2 ? '#fff6ff' : col
      ctx.fillRect(-8, -11, 16, 22)
      ctx.fillStyle = 'rgba(90,60,160,0.55)'
      ctx.fillRect(-5, -6, 10, 2); ctx.fillRect(-5, 0, 10, 2); ctx.fillRect(-5, 6, 7, 2)
      ctx.restore()
    }
    holyCrossMark(ctx, 0, -104, 18, fade)
  } else {
    // 天使：双翼展开 + 光环
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const spread = 0.35 + k * 0.65
        ctx.globalAlpha = fade * (0.9 - i * 0.2)
        ctx.fillStyle = i % 2 ? '#cfe8ff' : '#ffffff'
        ctx.beginPath()
        ctx.moveTo(side * 6, -70 + i * 10)
        ctx.lineTo(side * (44 + i * 14) * spread + side * 18, -122 + i * 14)
        ctx.lineTo(side * (38 + i * 12) * spread + side * 12, -84 + i * 14)
        ctx.lineTo(side * 10, -52 + i * 8)
        ctx.closePath(); ctx.fill()
      }
    }
    ctx.globalAlpha = fade
    ctx.strokeStyle = '#ffd36a'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.ellipse(0, -118, 20, 7, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  // 脚下小光纹
  ctx.save()
  ctx.translate(0, rise)
  ctx.scale(1, 0.42)
  ctx.globalAlpha = fade * 0.7
  ctx.strokeStyle = col
  ctx.lineWidth = 3
  ctx.beginPath(); ctx.arc(0, 0, (26 + k * 30) * p.depth, 0, Math.PI * 2); ctx.stroke()
  ctx.restore()
}

function drawCastFx(ctx: CanvasRenderingContext2D, g: Game, cam: number): void {
  const a = g.player
  if (!a || g.phase === 'town') return
  const p = project(a.x, a.z, a.y, cam)
  const act = g.action
  const body = bodyScale() * p.depth
  const feet = p.sy
  const kick = a.facing * g.recoilVis * 48
  const pose = frameKey(g.poseKey(), g.time)
  const grip = handOf(pose)
  const tip = grip
    ? { x: p.sx - kick + a.facing * grip.dx * body, y: feet - grip.dy * body }
    : barrelTip(p.sx - kick, feet, a.facing, body)
  if (g.dashT > 0) {
    ctx.globalAlpha = 0.7
    ctx.fillStyle = '#efe7d6'
    for (let i = 0; i < 4; i++) ctx.fillRect(p.sx - a.facing * (16 + i * 14), feet - 48 - i * 4, 10, 2)
    ctx.globalAlpha = 1
  }
  if (act?.skillId === 'kick' && act.t > 0.08 && act.t < 0.26) {
    const slashN = vfxCount('slash')
    const slashFrame = Math.min(Math.max(slashN - 1, 0), Math.floor(((act.t - 0.08) / 0.18) * slashN))
    const drewSlash = slashN > 0 && drawVfx(ctx, 'slash', slashFrame, p.sx + a.facing * 34, feet - 36, 1.15, a.facing, 0.95, true)
    if (!drewSlash) {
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
  }
  if (g.bbq > 0) drawBbq(ctx, tip.x, tip.y, a.facing, g.bbq, g.buffT > 0)
  const gatling = act?.skillId === 'gatling' && act.kind === 'channel' ? heldMuzzle(ctx, 'gear.gatling', body * 0.94, tip.x, tip.y, a.facing) : null
  const flameGun = act?.skillId === 'flame' && act.kind === 'channel' ? heldMuzzle(ctx, 'gear.flame', body * 0.94, tip.x, tip.y, a.facing) : null
  const grenadeGun = act?.skillId === 'grenade' && act.kind === 'channel' ? heldMuzzle(ctx, 'gear.grenade', body * 0.94, tip.x, tip.y - 10 * body, a.facing) : null
  if (act?.skillId === 'grenade' && act.kind === 'channel' && g.muzzle > 0) {
    const flash = grenadeGun ?? tip
    drawStar(ctx, flash.x, flash.y, a.facing, 1.1)
  }
  const laserGun =
    act?.skillId === 'laser' && (act.kind === 'charge' || act.kind === 'recoil')
      ? heldMuzzle(ctx, 'gear.laser', body * 0.94, tip.x, tip.y, a.facing)
      : null
  if (act?.skillId === 'gatling' && act.kind === 'channel') {
    const flash = gatling ?? tip
    const clip = g.buffT > 0 ? 'muzzle-ion' : 'muzzle-fire'
    const n = vfxCount(clip)
    if (!n || !drawVfx(ctx, clip, Math.floor(g.time * 22), flash.x, flash.y, 1.05, a.facing, 1, true)) {
      drawStar(ctx, flash.x, flash.y, a.facing, 0.9)
    }
  }
  if (act?.skillId === 'flame' && act.kind === 'channel') {
    const nozzle = flameGun ?? tip
    drawFlame(ctx, nozzle.x, nozzle.y, a.facing, g.time, g.buffT > 0)
  }
  if (g.cannonFlash > 0) {
    const real = assets.has('gear.cannon')
    blit(ctx, assets.get(real ? 'gear.cannon' : 'prop.cannon'), tip.x, tip.y, real ? body * 0.94 : 2.35, a.facing < 0)
  }
  const planted =
    act?.skillId === 'orb' && (act.kind === 'charge' || act.kind === 'recoil')
      ? drawExtruder(
          ctx,
          p.sx,
          feet,
          a.facing,
          clamp(act.kind === 'charge' ? act.t / 0.8 : 1, 0, 1),
          g.time,
          act.kind === 'recoil' ? (1 - act.t / Math.max(0.01, act.dur)) * 28 : 0,
          body,
        )
      : null
  if (act?.kind === 'charge') {
    const at = act.skillId === 'laser' && laserGun ? laserGun : act.skillId === 'orb' && planted ? planted : tip
    drawCharge(ctx, at.x, at.y, act.skillId, clamp(act.t / (act.skillId === 'laser' ? 0.86 : 0.8), 0, 1), g.time, a.facing)
  }
}

function heldMuzzle(
  ctx: CanvasRenderingContext2D,
  key: string,
  scale: number,
  x: number,
  y: number,
  facing: number,
): { x: number; y: number } | null {
  if (!assets.has(key)) return null
  const spr = assets.get(key)
  blit(ctx, spr, x, y, scale, facing < 0)
  // V2 weapon grip anchor sits below the barrel centreline.
  return { x: x + facing * (spr.image.width - spr.ax) * scale, y: y - 8 * scale }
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

function drawGroundFx(ctx: CanvasRenderingContext2D, g: Game, cam: number): void {
  const p = g.player
  if (p && g.action?.skillId === 'gatling' && g.action.kind === 'channel') {
    drawLane(ctx, p.x, p.z, p.facing, 420, cam, g.time)
  }
  for (const b of g.bullets) {
    if (b.kind !== 'shell' || b.fuse <= 0) continue
    drawStripe(ctx, b.x, b.z, 22, cam, g.time)
  }
  for (const d of g.decals) {
    const fade = clamp(d.life / d.max, 0, 1)
    if (d.kind === 'shock') drawShock(ctx, d.x, d.z, d.rx * (0.4 + (1 - fade) * 0.8), cam, fade)
    else drawScorch(ctx, d.x, d.z, d.rx, cam, g.time, fade, d.color)
  }
}

function drawLane(ctx: CanvasRenderingContext2D, x: number, z: number, dir: number, len: number, cam: number, time: number): void {
  const bands = 10
  const shift = Math.floor(time * 12) % 2
  for (let i = 0; i < bands; i++) {
    if ((i + shift) % 2 === 0) continue
    const t0 = 36 + (i * len) / bands
    const t1 = 36 + ((i + 1) * len) / bands
    const a = project(x + dir * t0, z - 16, 0, cam)
    const b = project(x + dir * t1, z - 16, 0, cam)
    const c = project(x + dir * t1, z + 16, 0, cam)
    const d = project(x + dir * t0, z + 16, 0, cam)
    ctx.fillStyle = 'rgba(255, 36, 48, 0.42)'
    ctx.beginPath()
    ctx.moveTo(a.sx, a.gy)
    ctx.lineTo(b.sx, b.gy)
    ctx.lineTo(c.sx, c.gy)
    ctx.lineTo(d.sx, d.gy)
    ctx.fill()
  }
  const tip = 36 + len
  const head = project(x + dir * tip, z, 0, cam)
  const left = project(x + dir * (tip - 26), z - 22, 0, cam)
  const right = project(x + dir * (tip - 26), z + 22, 0, cam)
  ctx.fillStyle = 'rgba(255, 64, 64, 0.7)'
  ctx.beginPath()
  ctx.moveTo(head.sx, head.gy)
  ctx.lineTo(left.sx, left.gy)
  ctx.lineTo(right.sx, right.gy)
  ctx.fill()
}

function drawStripe(ctx: CanvasRenderingContext2D, x: number, z: number, rx: number, cam: number, time: number): void {
  const c = project(x, z, 0, cam)
  ctx.save()
  ctx.translate(c.sx, c.gy)
  ctx.scale(1, 0.5)
  ctx.beginPath()
  ctx.ellipse(0, 0, rx, rx, 0, 0, Math.PI * 2)
  ctx.clip()
  ctx.fillStyle = 'rgba(255, 40, 48, 0.28)'
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2)
  const shift = (time * 48) % 10
  ctx.fillStyle = 'rgba(255, 70, 70, 0.85)'
  for (let i = -4; i <= 4; i++) ctx.fillRect(-rx + i * 10 + shift, -rx, 4, rx * 2)
  ctx.restore()
  ctx.save()
  ctx.translate(c.sx, c.gy)
  ctx.scale(1, 0.5)
  ctx.strokeStyle = '#ff4a4a'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.ellipse(0, 0, rx, rx, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

function drawScorch(ctx: CanvasRenderingContext2D, x: number, z: number, rx: number, cam: number, time: number, fade: number, color = '#ff4a1a'): void {
  const blood = color === '#8f0f22'
  const c = project(x, z, 0, cam)
  ctx.save()
  ctx.translate(c.sx, c.gy)
  ctx.scale(1, 0.48)
  ctx.globalAlpha = (blood ? 0.34 : 0.5) * fade
  ctx.fillStyle = blood ? '#4a0812' : '#ff4a1a'
  ctx.beginPath()
  ctx.ellipse(0, 0, rx, rx, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = (blood ? 0.3 : 0.35) * fade
  ctx.fillStyle = blood ? '#c1122f' : '#ffd15a'
  ctx.beginPath()
  ctx.ellipse(0, 0, rx * 0.42, rx * 0.42, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  for (let i = 0; i < 7; i++) {
    const ph = (time * 0.55 + i * 0.13) % 1
    ctx.globalAlpha = (1 - ph) * fade
    ctx.fillStyle = blood ? (i % 2 ? '#ff6a5a' : '#c1122f') : i % 2 ? '#ffb43a' : '#ff4a1a'
    const ang = i * 0.9
    ctx.fillRect(c.sx + Math.cos(ang) * rx * 0.35, c.gy - ph * 26, 3, 3)
  }
  ctx.globalAlpha = 1
}

function drawShock(ctx: CanvasRenderingContext2D, x: number, z: number, rx: number, cam: number, fade: number): void {
  const c = project(x, z, 0, cam)
  ctx.save()
  ctx.translate(c.sx, c.gy)
  ctx.scale(1, 0.45)
  ctx.strokeStyle = '#fff6d0'
  ctx.globalAlpha = fade
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.ellipse(0, 0, Math.max(8, rx), Math.max(8, rx), 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
  ctx.globalAlpha = 1
}

function drawReticle(
  ctx: CanvasRenderingContext2D,
  w: { x: number; z: number; rx: number; t: number; delay: number },
  cam: number,
  time: number,
): void {
  const c = project(w.x, w.z, 0, cam)
  const u = clamp(w.t / Math.max(0.01, w.delay), 0, 1)
  const rad = w.rx * (1.12 - u * 0.22)
  ctx.save()
  ctx.translate(c.sx, c.gy)
  ctx.scale(1, 0.5)
  ctx.strokeStyle = '#ffe14a'
  ctx.lineWidth = 2
  ctx.globalAlpha = 0.9
  ctx.beginPath()
  ctx.arc(0, 0, rad, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, 0, rad * 0.42, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(-rad, 0)
  ctx.lineTo(rad, 0)
  ctx.moveTo(0, -rad)
  ctx.lineTo(0, rad)
  ctx.stroke()
  ctx.rotate(time * 1.6)
  ctx.fillStyle = '#fff6d0'
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2)
    ctx.fillRect(rad * 0.62, -2, rad * 0.28, 4)
  }
  ctx.restore()
  const nose = 36 + (c.gy - 36) * u
  const animatedMissile = assets.has('gear.missile.0')
  const missileKey = animatedMissile ? `gear.missile.${Math.floor(time * 16) % 4}` : assets.has('gear.missile') ? 'gear.missile' : 'prop.missile'
  const missileScale = animatedMissile ? 0.82 : missileKey === 'gear.missile' ? 4.1 : 2.7
  if (animatedMissile) {
    ctx.save()
    for (let i = 0; i < 7; i++) {
      const xx = c.sx - 42 + i * 14
      const yy = nose - 150 - ((time * 260 + i * 37) % 90)
      ctx.globalAlpha = 0.35 + (i % 3) * 0.18
      ctx.fillStyle = i % 2 ? '#7ef0ff' : '#ffffff'
      ctx.fillRect(xx, yy, 3, 22 + (i % 3) * 8)
    }
    ctx.restore()
    drawVfx(ctx, 'bolt', Math.floor(time * 12), c.sx, nose - 128, 0.62, 1, 0.55, true)
  }
  blit(ctx, assets.get(missileKey), c.sx, nose, missileScale, false)
  if (missileKey !== 'gear.missile') {
    const flicker = Math.floor(time * 18) % 2
    ctx.fillStyle = flicker ? '#fff6ea' : '#ff7a22'
    ctx.fillRect(c.sx - 5, nose - 214, 10, 12)
  }
  ctx.globalAlpha = 1
}

function drawLaserBeam(
  ctx: CanvasRenderingContext2D,
  b: { x: number; z: number; y: number; len: number; dir: number; thick: number; color: string; charged?: boolean },
  cam: number,
  alpha: number,
): void {
  const p = project(b.x, b.z, b.y, cam)
  const width = Math.abs(b.len)
  const left = b.dir > 0 ? p.sx : p.sx - width
  const thick = b.charged ? b.thick : Math.max(5, b.thick * 0.4)
  ctx.globalAlpha = alpha * (b.charged ? 0.5 : 0.4)
  ctx.fillStyle = b.charged ? '#c44bff' : '#ffe14a'
  ctx.fillRect(left, p.sy - thick, width, thick * 2)
  ctx.globalAlpha = alpha * 0.85
  ctx.fillStyle = b.charged ? '#7a5bff' : '#7fd4ff'
  ctx.fillRect(left, p.sy - thick * 0.4, width, thick * 0.8)
  ctx.globalAlpha = alpha
  ctx.fillStyle = '#fff'
  ctx.fillRect(left, p.sy - (b.charged ? 3 : 1), width, b.charged ? 6 : 2)
  const pulse = vfxCount('pulse')
  if (pulse) {
    const frame = Math.min(pulse - 1, Math.floor((1 - alpha) * pulse))
    drawVfx(ctx, 'pulse', frame, p.sx, p.sy, b.charged ? 1.45 : 0.95, b.dir, alpha, true)
  }
  // Tiled electric beam segments over the core so the beam reads as energy,
  // not a rectangle.
  if (vfxCount('beam-seg')) {
    const segW = 118
    for (let sx = p.sx + b.dir * 40; Math.abs(sx - p.sx) < width; sx += b.dir * segW) {
      drawVfx(ctx, 'beam-seg', Math.floor((sx - p.sx) / segW) + Math.floor(performance.now() / 90), sx, p.sy, b.charged ? 1.05 : 0.72, b.dir, alpha * 0.95, true)
    }
  }
  ctx.globalAlpha = 1
}

function drawJudgment(
  ctx: CanvasRenderingContext2D,
  b: { x: number; tx: number; tz: number; thick: number },
  cam: number,
  time: number,
  alpha: number,
): void {
  // 光柱中心用 b.x（天启/赞歌的随机落点），旧版误用 tx 导致所有光柱钉在同一处
  const p = project(b.x, b.tz, 0, cam)
  const thick = Math.max(14, b.thick * 0.72)
  const top = 8
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  // 锥形光柱：上窄下宽 + 纵向渐隐，不再是整屏实心白柱
  const pillar = (halfTop: number, halfBot: number, style: string, a: number) => {
    const grad = ctx.createLinearGradient(0, top, 0, p.gy)
    grad.addColorStop(0, 'rgba(255,240,190,0)')
    grad.addColorStop(0.35, style)
    grad.addColorStop(1, style)
    ctx.globalAlpha = alpha * a
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.moveTo(p.sx - halfTop, top)
    ctx.lineTo(p.sx + halfTop, top)
    ctx.lineTo(p.sx + halfBot, p.gy)
    ctx.lineTo(p.sx - halfBot, p.gy)
    ctx.closePath(); ctx.fill()
  }
  pillar(thick * 0.55, thick * 1.25, 'rgba(255,180,58,0.5)', 0.5)
  pillar(thick * 0.34, thick * 0.78, 'rgba(255,224,138,0.75)', 0.65)
  pillar(thick * 0.15, thick * 0.34, 'rgba(255,253,242,0.95)', 0.9)
  ctx.translate(p.sx, p.gy)
  ctx.scale(1, 0.42)
  ctx.strokeStyle = '#ffe08a'
  ctx.lineWidth = 4
  ctx.globalAlpha = alpha * 0.8
  ctx.beginPath()
  ctx.ellipse(0, 0, thick * 1.9, thick * 1.9, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = '#fff6d0'
  ctx.lineWidth = 2
  for (let i = 0; i < 3; i++) {
    const t = (time * 1.8 + i * 0.33) % 1
    ctx.globalAlpha = alpha * (1 - t) * 0.7
    ctx.beginPath()
    ctx.ellipse(0, 0, thick * (1 + t * 1.8), thick * (1 + t * 1.8), 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
  ctx.globalAlpha = 1
}

function drawOrbitalBeams(ctx: CanvasRenderingContext2D, x: number, z: number, cam: number, time: number): void {
  // Five satellite beams orbit the target continuously, DNF awakening style.
  const beams = Array.from({ length: 5 }, (_, i) => {
    const a = time * 2.4 + (i * Math.PI * 2) / 5
    return { bx: x + Math.cos(a) * 72, bz: z + Math.sin(a) * 30, depth: Math.sin(a) }
  }).sort((a, b) => a.depth - b.depth)
  // Rotating ground reticle under the beams.
  const c = project(x, z, 0, cam)
  ctx.save()
  ctx.translate(c.sx, c.gy)
  ctx.scale(1, 0.42)
  ctx.strokeStyle = '#49d7ff'
  ctx.lineWidth = 2
  ctx.globalAlpha = 0.75
  for (let i = 0; i < 5; i++) {
    const a0 = time * 2.4 + (i * Math.PI * 2) / 5
    ctx.beginPath()
    ctx.arc(0, 0, 78, a0, a0 + 0.7)
    ctx.stroke()
  }
  ctx.restore()
  for (const b of beams) {
    const alpha = 0.55 + (b.depth + 1) * 0.22
    drawColumn(ctx, { tx: b.bx, tz: b.bz, thick: 7, style: 'column' }, cam, time + b.bx * 0.01, alpha)
    const foot = project(b.bx, b.bz, 0, cam)
    drawVfx(ctx, 'explosion-medium', Math.floor(time * 14 + b.bx), foot.sx, foot.gy - 4, 0.58, 1, alpha, true)
  }
  ctx.globalAlpha = 1
}

function drawColumn(
  ctx: CanvasRenderingContext2D,
  b: { tx: number; tz: number; thick: number; style?: string },
  cam: number,
  time: number,
  alpha: number,
): void {
  const p = project(b.tx, b.tz, 0, cam)
  const top = project(b.tx, b.tz, b.style === 'pillar' ? 160 : 280, cam)
  const h = Math.max(8, p.gy - top.sy)
  const thick = b.style === 'pillar' ? 8 : b.thick
  ctx.globalAlpha = alpha * 0.32
  ctx.fillStyle = '#ffb43a'
  ctx.fillRect(p.sx - thick * 1.5, top.sy, thick * 3, h)
  ctx.globalAlpha = alpha * 0.55
  ctx.fillStyle = '#49d7ff'
  ctx.fillRect(p.sx - thick, top.sy, thick * 2, h)
  ctx.globalAlpha = alpha
  ctx.fillStyle = '#fff'
  ctx.fillRect(p.sx - thick * 0.28, top.sy, Math.max(2, thick * 0.56), h)
  if (b.style === 'column') {
    ctx.strokeStyle = '#fff6d0'
    ctx.lineWidth = 2
    for (let i = 0; i < 4; i++) {
      const t = (time * 1.5 + i * 0.25) % 1
      ctx.globalAlpha = alpha * (1 - t) * 0.85
      ctx.beginPath()
      ctx.ellipse(p.sx, top.sy + h * t, thick * 1.35, 5, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    const bolts = vfxCount('bolt')
    const arcs = vfxCount('lightning')
    if (bolts || arcs) {
      for (let i = 0; i < 6; i++) {
        const t = (time * 1.15 + i * 0.16) % 1
        const y = top.sy + h * t
        const x = p.sx + Math.sin(time * 7 + i * 1.3) * thick * 0.9
        const spin = time * 1.6 + i * 0.8
        if (bolts) drawVfx(ctx, 'bolt', i, x, y, 0.55 * Math.min(1, thick / 14), 1, alpha, true, spin)
        if (arcs && i % 2 === 0) drawVfx(ctx, 'lightning', Math.floor(time * 12) + i, x, y, 0.55 * Math.min(1, thick / 14), 1, alpha * 0.9, true, spin * 0.35)
      }
      const med = vfxCount('explosion-medium')
      if (med) drawVfx(ctx, 'explosion-medium', Math.floor(time * 12), p.sx, p.gy - 6, 1.5 * Math.min(1, thick / 14), 1, alpha, true)
    } else {
      ctx.strokeStyle = '#ff4ad8'
      ctx.lineWidth = 2
      ctx.globalAlpha = alpha * 0.9
      ctx.beginPath()
      let y = top.sy
      let side = 1
      ctx.moveTo(p.sx, y)
      while (y < p.gy) {
        y += 16
        side *= -1
        ctx.lineTo(p.sx + side * thick, Math.min(p.gy, y))
      }
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
}

function drawFireball(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, k: number): void {
  const rad = r * (0.35 + k * 0.8)
  ctx.save()
  ctx.globalAlpha = (1 - k) * 0.4
  ctx.fillStyle = '#6a655e'
  ctx.beginPath()
  ctx.arc(x - rad * 0.15, y - rad * 0.2, rad * 0.72, 0, Math.PI * 2)
  ctx.arc(x + rad * 0.4, y - rad * 0.45, rad * 0.4, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 1 - k
  ctx.fillStyle = '#ff6a1a'
  ctx.beginPath()
  ctx.arc(x, y - rad * 0.28, rad * 0.58, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#ffd15a'
  ctx.beginPath()
  ctx.arc(x - rad * 0.06, y - rad * 0.34, rad * 0.34, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#fff6d0'
  ctx.beginPath()
  ctx.arc(x, y - rad * 0.38, rad * 0.16, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawDome(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, k: number): void {
  const rad = r * (0.2 + k * 0.95)
  const step = 8
  ctx.save()
  // Quantized horizontal bands keep the quantum dome in the same chunky
  // pixel language as the missile and explosion sprites.
  for (let yy = 0; yy < rad; yy += step) {
    const t = yy / Math.max(1, rad)
    const half = Math.sqrt(Math.max(0, 1 - t * t)) * rad
    const w = Math.max(step, Math.round(half / step) * step)
    ctx.globalAlpha = (0.2 + t * 0.42) * Math.max(0.45, 1 - k * 0.45)
    ctx.fillStyle = t > 0.72 ? '#eaffff' : t > 0.42 ? '#7ef0ff' : '#1aa7ff'
    ctx.fillRect(Math.round(x - w), Math.round(y - yy - step), w * 2, step)
  }
  ctx.globalAlpha = (1 - k) * 0.95
  ctx.fillStyle = '#ffffff'
  const core = Math.max(10, rad * 0.34)
  ctx.fillRect(Math.round(x - core / 2), Math.round(y - core), Math.round(core), Math.round(core))
  ctx.fillStyle = '#ffe14a'
  ctx.fillRect(Math.round(x - 5), Math.round(y - 14), 10, 10)
  ctx.restore()
}

function drawSun(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, k: number): void {
  const rad = r * (0.45 + k * 0.65)
  ctx.save()
  ctx.globalAlpha = 1 - k * 0.25
  ctx.fillStyle = '#c4142a'
  ctx.beginPath()
  ctx.arc(x, y - rad * 0.12, rad, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#ffd15a'
  ctx.beginPath()
  ctx.arc(x, y - rad * 0.12, rad * 0.6, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.arc(x, y - rad * 0.12, rad * 0.26, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawMuzzle(
  ctx: CanvasRenderingContext2D,
  tip: { x: number; y: number },
  facing: number,
  muzzle: number,
  color: string,
  len: number,
  time: number,
  plasma: boolean,
): void {
  const k = clamp(muzzle / 0.08, 0.3, 1)
  if (color === '#ffe7a0') return
  if ((color === '#fff6d0' || color === '#9be7ff') && vfxCount('pulse') > 0) return
  const clip = plasma ? 'muzzle-ion' : 'muzzle-fire'
  const n = vfxCount(clip)
  ctx.save()
  ctx.globalAlpha = k * 0.4
  ctx.fillStyle = '#c8c2b8'
  ctx.beginPath()
  ctx.arc(tip.x - facing * 8, tip.y + 3, 6 + (1 - k) * 6, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = k * 0.25
  ctx.fillStyle = '#8a857e'
  ctx.beginPath()
  ctx.arc(tip.x - facing * 16, tip.y + 5, 5 + (1 - k) * 7, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = k
  ctx.fillStyle = '#fff'
  ctx.fillRect(tip.x, tip.y - 2, facing * Math.max(8, len * 0.5), 3)
  ctx.fillStyle = '#ffe7a0'
  ctx.fillRect(tip.x + facing * 2, tip.y - 1, facing * 4, 2)
  ctx.restore()
  if (n > 0) drawVfx(ctx, clip, Math.floor(time * 18), tip.x, tip.y, 0.8, facing, k, true)
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, facing: number, alpha: number): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.globalAlpha = alpha
  ctx.fillStyle = '#ffe14a'
  ctx.beginPath()
  ctx.moveTo(facing * 18, 0)
  ctx.lineTo(0, -5)
  ctx.lineTo(-facing * 5, 0)
  ctx.lineTo(0, 5)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(0, -14)
  ctx.lineTo(5, 0)
  ctx.lineTo(0, 14)
  ctx.lineTo(-5, 0)
  ctx.fill()
  ctx.fillStyle = '#fff'
  ctx.fillRect(-2, -2, 4, 4)
  ctx.restore()
}

function drawFlame(ctx: CanvasRenderingContext2D, x: number, y: number, dir: number, time: number, plasma: boolean): void {
  const jet = plasma ? 'flame-jet-ion' : 'flame-jet'
  if (vfxCount(jet) && drawVfx(ctx, jet, time * 12, x, y, 1.05, dir, 1, false)) return
  const len = 268
  const wobble = Math.sin(time * 34) * 3
  const far = x + dir * len
  ctx.save()
  ctx.globalAlpha = 0.28
  ctx.fillStyle = plasma ? '#8ea0b0' : '#6e6962'
  ctx.beginPath()
  ctx.arc(far, y + wobble, 10, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 0.94
  ctx.fillStyle = plasma ? '#1aa7ff' : '#ff6a1a'
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(far, y - 16 + wobble)
  ctx.lineTo(far, y + 16 + wobble)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = plasma ? '#7ef0ff' : '#ffb43a'
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(far - dir * 10, y - 6 + wobble * 0.3)
  ctx.lineTo(far - dir * 10, y + 6 + wobble * 0.3)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x + dir * 170, y - 3)
  ctx.lineTo(x + dir * 170, y + 3)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  const torch = plasma ? 'torch-ion' : 'torch-fire'
  const puff = plasma ? 'flame-plasma' : 'flame'
  const tn = vfxCount(torch)
  const pn = vfxCount(puff)
  if (tn) drawVfx(ctx, torch, Math.floor(time * 20), x, y, 1.15, dir, 1, true)
  for (let i = 0; i < 6; i++) {
    const u = 0.18 + i * 0.14
    const px = x + dir * len * u
    const py = y + Math.sin(time * 26 + i * 1.1) * (1.5 + i * 0.35)
    if (tn) drawVfx(ctx, torch, Math.floor(time * 16 + i), px, py, 0.55 + u * 0.25, dir, 0.9, true)
    if (pn) drawVfx(ctx, puff, Math.floor(time * 14 + i * 2), px, py - 2, 0.3 + u * 0.16, dir, 0.86, true)
  }
}

/** Plant the extruder on the ground in front of the caster. Returns the barrel mouth. */
function drawExtruder(
  ctx: CanvasRenderingContext2D,
  feetX: number,
  groundY: number,
  facing: number,
  ratio: number,
  time: number,
  kick: number,
  bodyScaleValue: number,
): { x: number; y: number } {
  const real = assets.has('gear.extruder')
  const gun = assets.get(real ? 'gear.extruder' : 'prop.extruder')
  const scale = real ? bodyScaleValue * 0.98 : 3.6
  const rear = feetX + facing * (8 - kick)
  // Thick barrel sits at waist height, with a skid under it so the gun reads as planted.
  const barrelY = groundY - (real ? 48 * bodyScaleValue : 40)
  const length = (gun.image.width - gun.ax) * scale
  const belly = barrelY + (gun.image.height - gun.ay) * scale
  ctx.save()
  ctx.translate(rear + facing * length * 0.46, groundY)
  ctx.scale(1, 0.32)
  ctx.fillStyle = 'rgba(0,0,0,0.38)'
  ctx.beginPath()
  ctx.ellipse(0, 0, length * 0.48, 22, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, VIEW_W, Math.max(0, belly))
  ctx.clip()
  blit(ctx, gun, rear, barrelY, scale, facing < 0)
  if (!real && assets.has('gear.core.0')) {
    const n = 11
    const frame = Math.floor(time * (7 + ratio * 12)) % n
    const core = assets.get(`gear.core.${frame}`)
    blit(ctx, core, rear + facing * 35 * scale, barrelY, scale * 0.34, false)
  }
  ctx.restore()
  const drop = groundY - belly
  if (drop > 2) {
    const left = Math.min(rear, rear + facing * length)
    const plateW = Math.abs(length)
    ctx.fillStyle = '#1a2129'
    ctx.fillRect(left, groundY - 8, plateW, 8)
    ctx.fillStyle = '#b7c0cb'
    ctx.fillRect(left, groundY - 8, plateW, 2)
    ctx.fillStyle = '#3a4450'
    for (const t of [0.16, 0.42]) {
      const lx = rear + facing * length * t
      ctx.fillRect(lx - 8, belly, 16, drop - 8)
    }
  }
  const mouth = { x: rear + facing * length, y: real ? barrelY - 8 * scale : barrelY }
  if (vfxCount('black-hole')) return mouth
  ctx.save()
  ctx.translate(mouth.x, mouth.y)
  ctx.strokeStyle = ratio > 0.72 ? '#ffb43a' : '#7ef0ff'
  ctx.lineWidth = 2
  ctx.globalAlpha = 0.55 + ratio * 0.4
  for (let i = 0; i < 2; i++) {
    ctx.beginPath()
    ctx.ellipse(0, 0, 16 + i * 10, 8 + i * 5, time * (i ? -6 : 7), 0, Math.PI * 1.4)
    ctx.stroke()
  }
  ctx.fillStyle = ratio > 0.72 ? '#ffd27a' : '#d8fbff'
  ctx.globalAlpha = 0.85
  ctx.beginPath()
  ctx.arc(0, 0, 4 + ratio * 5, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.globalAlpha = 1
  return mouth
}

function drawCharge(ctx: CanvasRenderingContext2D, x: number, y: number, id: string, ratio: number, time: number, facing = 1): void {
  const laser = id === 'laser'
  const r = 6 + ratio * 18
  ctx.save()
  ctx.translate(x, y)
  ctx.lineWidth = 2
  ctx.globalAlpha = 0.4 + ratio * 0.5
  if (id === 'orb' && vfxCount('black-hole')) {
    drawVfx(ctx, 'black-hole', time * 10, 0, 0, 0.36 + ratio * 0.42, 1, 0.95, false)
    ctx.restore()
    return
  }
  if (laser) {
    // Beam charge: energy rings converge along the barrel into the emitter
    // core while a thin pre-beam leaks forward, growing with the charge.
    const core = vfxCount('charge-core')
    if (core) drawVfx(ctx, 'charge-core', Math.min(3, Math.floor(ratio * 4)), 0, 0, 0.36 + ratio * 0.46, 1, 0.98, true)
    else if (vfxCount('charged')) drawVfx(ctx, 'charged', Math.floor(time * 16), 0, 0, 0.85 + ratio * 0.75, 1, 0.95, true)
    ctx.strokeStyle = '#7ef0ff'
    for (let i = 0; i < 4; i++) {
      const t = (time * 1.6 + i * 0.25) % 1
      const ringX = -facing * (1 - t) * 86
      const ringR = 6 + (1 - t) * 20
      ctx.globalAlpha = (0.25 + ratio * 0.6) * t
      ctx.beginPath()
      ctx.ellipse(ringX, 0, ringR * 0.32, ringR, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    // Inward-streaming particles.
    ctx.fillStyle = '#bdf3ff'
    for (let i = 0; i < 10; i++) {
      const t = (time * 2.2 + i * 0.1) % 1
      const px = -facing * (1 - t) * 110
      const py = Math.sin(i * 2.4) * (1 - t) * 26
      ctx.globalAlpha = (0.3 + ratio * 0.7) * t
      ctx.fillRect(px, py, 3, 3)
    }
    // Leaking pre-beam.
    const flicker = 0.7 + Math.sin(time * 47) * 0.3
    const beamLen = ratio * ratio * 230 * flicker
    if (beamLen > 8) {
      ctx.globalAlpha = 0.35 + ratio * 0.4
      ctx.fillStyle = '#49d7ff'
      ctx.fillRect(0, -2 - ratio * 2, facing * beamLen, 4 + ratio * 4)
      ctx.globalAlpha = 0.85
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, -1, facing * beamLen, 2)
    }
    ctx.globalAlpha = 1
  } else {
    ctx.strokeStyle = '#ffb43a'
    for (let i = 0; i < 3; i++) {
      const a0 = -time * 7 + i
      ctx.beginPath()
      ctx.arc(0, 0, r * (1 - i * 0.22), a0, a0 + 2.2)
      ctx.stroke()
    }
    ctx.fillStyle = '#ff6a1a'
    ctx.globalAlpha = 0.3 + ratio * 0.45
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.arc(0, 0, 2 + ratio * 3, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawBbq(ctx: CanvasRenderingContext2D, x: number, y: number, facing: number, life: number, plasma: boolean): void {
  const alpha = clamp(life / 0.22, 0, 1)
  const clip = plasma ? 'muzzle-ion' : 'muzzle-fire'
  if (vfxCount(clip)) drawVfx(ctx, clip, 1, x + facing * 22, y - 18, 0.85, facing, alpha, true, -0.65 * facing)
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = '#ffe14a'
  ctx.lineWidth = 2
  for (let i = 0; i < 5; i++) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + facing * (16 + i * 12), y - 14 - i * 7)
    ctx.stroke()
  }
  ctx.restore()
}

function drawBurst(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  k: number,
  clip: string,
  additive: boolean,
): boolean {
  const n = vfxCount(clip)
  if (!n) return false
  const fw = clip === 'sv-explosion' || clip === 'explosion-large' ? 160 : 96
  const frame = Math.min(n - 1, Math.floor(k * n))
  const alpha = k < 0.72 ? 1 : (1 - k) / 0.28
  return drawVfx(ctx, clip, frame, x, y, Math.max(0.85, (r * 2.15) / fw), 1, alpha, additive)
}

function drawHalo(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, k: number): void {
  const shock = vfxCount('shock')
  if (shock) {
    const frame = Math.min(shock - 1, Math.floor(k * shock))
    drawVfx(ctx, 'shock', frame, x, y, Math.max(0.7, (r * 2.4) / 160), 1, 0.9, true, 0, 0.42)
  }
  const ring = vfxCount('ring')
  if (ring) drawVfx(ctx, 'ring', Math.floor(k * 4), x, y - r * 0.25, Math.max(0.55, (r * 1.5) / 160), 1, 1 - k * 0.3, true)
}
