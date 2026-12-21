import { clamp } from '../consts'
import { ROOM_W } from '../consts'
import type { Actor, Warning } from '../types'

export interface AiCtx {
  /** 难度欲望 0=普通 1=困难 2=深渊：冷却更短、追击更快、精英/Boss 技能更密。 */
  aggression: number
  player: Actor
  actors: Actor[]
  hurtPlayer: (amount: number, fromX: number) => void
  spawn: (id: string, x: number, z: number) => void
  shoot: (e: Actor, speed: number, zJitter: number) => void
  warn: (w: Omit<Warning, 't' | 'fired'>) => void
  blast: (x: number, z: number, r: number, dmg: number, selfId: number) => void
  adds: () => number
  inZone: (x: number, z: number, rx: number, rz: number) => boolean
  /** Heal the most wounded ally in range. Returns false when nobody needs it. */
  mend: (caster: Actor, amount: number) => boolean
}

export function updateEnemyAI(e: Actor, ctx: AiCtx, dt: number): void {
  if (e.dead || e.hitstun > 0 || e.broken > 0) return
  if (e.y > 8 && !e.boss) return
  const p = ctx.player
  elitePressure(e, ctx, dt)
  const dx = p.x - e.x
  const dz = p.z - e.z
  const dist = Math.hypot(dx, dz) || 1
  if (Math.abs(dx) > 4) e.facing = dx > 0 ? 1 : -1

  switch (e.ai) {
    case 'melee':
      melee(e, ctx, dt, dx, dz, dist)
      break
    case 'ranged':
      ranged(e, ctx, dt, dx, dz, dist)
      break
    case 'suicide':
      suicide(e, ctx, dt, dx, dz, dist)
      break
    case 'charger':
      charger(e, ctx, dt, dx, dz, dist)
      break
    case 'mortar':
      mortar(e, ctx, dt, dx, dz, dist)
      break
    case 'leaper':
      leaper(e, ctx, dt, dx, dz, dist)
      break
    case 'support':
      support(e, ctx, dt, dx, dz, dist)
      break
    case 'sniper':
      sniper(e, ctx, dt, dx, dz, dist)
      break
    case 'mine':
      mine(e, ctx, dt, dx, dz, dist)
      break
    case 'spitter':
      spitter(e, ctx, dt, dx, dz, dist)
      break
    case 'assassin':
      assassin(e, ctx, dt, dx, dz, dist)
      break
    case 'golem':
      golem(e, ctx, dt, dx, dz, dist)
      break
    case 'drone':
      drone(e, ctx, dt, dx, dz, dist)
      break
    case 'flamer':
      flamer(e, ctx, dt, dx, dz, dist)
      break
    case 'aegis':
      aegis(e, ctx, dt, dx, dz, dist)
      break
    case 'boss_goblin':
      bossGoblin(e, ctx, dt, dx, dz, dist)
      break
    case 'boss_mech':
      bossMech(e, ctx, dt, dx, dz, dist)
      break
    default:
      break
  }
}

function chase(e: Actor, dx: number, dz: number, dist: number, speed: number): void {
  e.vx = (dx / dist) * speed
  e.vz = (dz / dist) * speed
}

/** 攻击冷却倍率：普通 1 / 困难 0.88 / 深渊 0.76。 */
function cdMul(ctx: AiCtx): number {
  return 1 - 0.12 * Math.min(2, Math.max(0, ctx.aggression))
}

/** Warning color follows the monster faction: frost ice-blue, ember molten orange. */
function warnColor(e: Actor, fallback: string): string {
  if (e.defId.startsWith('frost_') || e.defId === 'boss_frost') return '#7dd7ff'
  if (e.defId.startsWith('ember_') || e.defId === 'boss_ember') return '#ff7a2a'
  return fallback
}

/**
 * 包抄：约 1/3 的近战怪不直冲玩家正面，而是绕到玩家侧后方再贴身，
 * 避免所有怪排成一条线被一发清掉。只在距离较远时绕，贴身后正常攻击。
 */
function flankChase(e: Actor, ctx: AiCtx, dx: number, dz: number, dist: number, speed: number): void {
  if (e.id % 3 !== 0 || dist < 150) {
    chase(e, dx, dz, dist, speed)
    return
  }
  const p = ctx.player
  const side = e.id % 2 === 0 ? 1 : -1
  const tx = p.x - p.facing * 86
  const tz = clamp(p.z + side * 74, 66, 248)
  const fdx = tx - e.x
  const fdz = tz - e.z
  const fd = Math.hypot(fdx, fdz) || 1
  if (fd < 42) chase(e, dx, dz, dist, speed)
  else chase(e, fdx, fdz, fd, speed * 1.06)
}

/**
 * 精英周期技能 + 残血狂暴（Boss 狂暴在各自 pattern 里加速）：
 * - 精英每约 4.6s（难度越高越密）在玩家脚下放一个有预警的范围圈；
 * - 精英/Boss 血量低于 35%/30% 狂暴：移速 +22%（只触发一次）。
 */
function elitePressure(e: Actor, ctx: AiCtx, dt: number): void {
  const ratio = e.maxHp > 0 ? e.hp / e.maxHp : 1
  if (!e.enraged && ((e.elite && !e.boss && ratio < 0.35) || (e.boss && ratio < 0.3))) {
    e.enraged = true
    e.speed = Math.round(e.speed * 1.22)
    e.telegraph = Math.max(e.telegraph, 0.5)
    // Boss 狂暴新招：召唤援军（上限控制，避免无限刷）。
    if (e.boss && ctx.adds() < 4) {
      const minion = e.defId === 'boss_frost' ? 'frost_wolf' : e.defId === 'boss_ember' ? 'ember_imp' : e.defId === 'boss_mech' ? 'suicide' : 'goblin_leaper'
      ctx.spawn(minion, e.x - 160, clamp(e.z - 60, 70, 240))
      ctx.spawn(minion, e.x - 160, clamp(e.z + 60, 70, 240))
    }
  }
  if (!e.elite) return
  e.eliteT = (e.eliteT ?? 2.6 + (e.id % 5) * 0.5) - dt
  if (e.eliteT > 0) return
  const p = ctx.player
  if (e.boss) {
    // Boss 周期技能：狂暴后更密，交替范围圈与扇形弹幕。
    e.eliteT = (e.enraged ? 3.4 : 5.2) - 0.4 * Math.min(2, ctx.aggression)
    e.patternAge += 1
    if (e.patternAge % 2 === 0) {
      for (let i = -2; i <= 2; i++) ctx.shoot(e, 300, i * 46)
    } else {
      telegraph(ctx, { x: p.x, z: p.z, rx: 110, rz: 68, delay: 0.8, followPlayer: false, followId: 0, color: warnColor(e, '#ff5a3c') }, 46, Math.round(e.atk * 1.25), e.x)
    }
    return
  }
  e.eliteT = (4.6 - 0.5 * Math.min(2, ctx.aggression)) * (e.enraged ? 0.72 : 1)
  e.patternAge += 1
  // 精英交替招式：范围圈 / 扇形弹幕（困难以上或狂暴时）。
  if ((ctx.aggression >= 1 || e.enraged) && e.patternAge % 2 === 0) {
    for (let i = -1; i <= 1; i++) ctx.shoot(e, 320, i * 52)
    return
  }
  telegraph(
    ctx,
    { x: p.x, z: p.z, rx: 92, rz: 58, delay: 0.85, followPlayer: false, followId: 0, color: warnColor(e, '#ff9a3c') },
    46,
    Math.round(e.atk * 1.15),
    e.x,
  )
}

function hold(e: Actor): void {
  e.vx = 0
  e.vz = 0
}

function melee(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  if (e.attackT > 0) {
    e.attackT -= dt
    hold(e)
    e.telegraph = e.attackT > 0.12 ? e.attackT : 0
    if (!e.swung && e.attackT <= 0.14) {
      e.swung = true
      const front = dx * e.facing > 0
      if (front && dist < e.radius + 36 && Math.abs(dz) < 34 && ctx.player.y < 78) ctx.hurtPlayer(e.atk, e.x)
    }
    if (e.attackT <= 0) e.swung = false
    return
  }
  e.cd -= dt
  if (dist > e.radius + 28) flankChase(e, ctx, dx, dz, dist, e.speed)
  else {
    hold(e)
    if (e.cd <= 0) {
      e.attackT = 0.5
      e.cd = (1.05 + Math.random() * 0.35) * cdMul(ctx)
      e.swung = false
    }
  }
}

function ranged(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  if (e.attackT > 0) {
    e.attackT -= dt
    hold(e)
    e.telegraph = e.attackT > 0.08 ? e.attackT : 0
    if (!e.swung && e.attackT <= 0.1) {
      e.swung = true
      ctx.shoot(e, e.defId === 'sentry' ? 250 : 300, 18)
    }
    if (e.attackT <= 0) e.swung = false
    return
  }
  e.cd -= dt
  const near = 170
  const far = 300
  if (dist < near) {
    // 远程怪被贴脸时后撤并横向走位拉开纵深，不站桩挨打。
    const side = e.id % 2 === 0 ? 1 : -1
    chase(e, -dx, -dz + side * 120, Math.hypot(dx, dz - side * 120) || 1, e.speed * 0.95)
  } else if (dist > far) chase(e, dx, dz, dist, e.speed)
  else {
    // 保持距离时缓慢横移换位，弹道纵深不断变化。
    const side = Math.sin((e.id * 7 + e.patternAge) * 1.7) > 0 ? 1 : -1
    e.vx = 0
    e.vz = side * e.speed * 0.32
    if (e.z < 78) e.vz = Math.abs(e.vz)
    if (e.z > 238) e.vz = -Math.abs(e.vz)
  }
  if (e.cd <= 0 && dist < 460) {
    e.attackT = 0.38
    e.cd = (1.25 + Math.random() * 0.4) * cdMul(ctx)
    e.swung = false
  }
}

function suicide(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  if (e.fuse) {
    e.attackT -= dt
    hold(e)
    e.telegraph = Math.max(0, e.attackT)
    if (e.attackT <= 0) {
      ctx.blast(e.x, e.z, 74, e.atk, e.id)
      e.fuse = false
    }
    return
  }
  if (dist < 52 && ctx.player.y < 70) {
    e.fuse = true
    e.attackT = 0.68
    e.swung = false
    ctx.warn({
      x: e.x,
      z: e.z,
      rx: 74,
      rz: 48,
      delay: 0.68,
      followPlayer: false,
      followId: e.id,
      color: '#ff5a3c',
      onFire: () => undefined,
    })
    return
  }
  chase(e, dx, dz, dist, e.speed)
}

function charger(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  e.contactCd -= dt
  if (e.mode === 'windup') {
    e.attackT -= dt
    hold(e)
    e.telegraph = Math.max(0, e.attackT)
    e.superArmor = false
    if (e.attackT <= 0) {
      e.mode = 'charge'
      e.attackT = 0.5
      e.superArmor = true
      e.swung = false
    }
    return
  }
  if (e.mode === 'charge') {
    e.attackT -= dt
    e.vx = e.facing * 460
    e.vz = 0
    e.superArmor = true
    if (!e.swung && dist < e.radius + 22 && Math.abs(dz) < 32 && ctx.player.y < 70) {
      e.swung = true
      ctx.hurtPlayer(e.atk, e.x)
    }
    if (e.attackT <= 0) {
      e.mode = 'recover'
      e.attackT = 0.45
      e.superArmor = false
    }
    return
  }
  if (e.mode === 'recover') {
    e.attackT -= dt
    hold(e)
    e.superArmor = false
    if (e.attackT <= 0) e.mode = 'chase'
    return
  }
  e.cd -= dt
  if (dist < 210 && dist > 50 && e.cd <= 0 && ctx.player.y < 40) {
    e.mode = 'windup'
    e.attackT = 0.42
    e.cd = (1.7) * cdMul(ctx)
    hold(e)
    return
  }
  if (dist > e.radius + 30) chase(e, dx, dz, dist, e.speed)
  else {
    hold(e)
    if (e.cd <= 0) {
      e.mode = 'windup'
      e.attackT = 0.42
      e.cd = (1.7) * cdMul(ctx)
    }
  }
}

function mortar(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  e.cd -= dt
  const near = 200
  const far = 360
  if (dist < near) chase(e, -dx, -dz, dist, e.speed)
  else if (dist > far) chase(e, dx, dz, dist, e.speed * 0.8)
  else hold(e)
  if (e.cd > 0 || dist > 520) return
  e.cd = (2.15) * cdMul(ctx)
  e.telegraph = 0.4
  telegraph(
    ctx,
    { x: ctx.player.x, z: ctx.player.z, rx: 76, rz: 48, delay: 0.78, followPlayer: false, followId: 0, color: warnColor(e, '#ffb15a') },
    48,
    e.atk,
    e.x,
  )
}

function leaper(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  if (e.mode === 'windup') {
    e.attackT -= dt
    hold(e)
    e.telegraph = Math.max(0, e.attackT)
    if (e.attackT <= 0) {
      const landX = clamp(e.x + e.facing * Math.min(240, Math.max(90, Math.abs(dx) * 0.85)), 140, ROOM_W - 140)
      e.mode = 'leap'
      e.vy = 860
      e.vx = Math.sign(landX - e.x || e.facing) * Math.min(540, Math.abs(landX - e.x) / 0.46)
      e.vz = (dz / dist) * 70
      telegraph(
        ctx,
        { x: landX, z: ctx.player.z, rx: 58, rz: 38, delay: 0.46, followPlayer: false, followId: 0, color: warnColor(e, '#b6ff8a') },
        56,
        e.atk,
        e.x,
      )
    }
    return
  }
  if (e.mode === 'leap') {
    if (e.y <= 1) {
      e.mode = 'recover'
      e.attackT = 0.32
      hold(e)
    }
    return
  }
  if (e.mode === 'recover') {
    e.attackT -= dt
    hold(e)
    if (e.attackT <= 0) e.mode = 'chase'
    return
  }
  e.cd -= dt
  if (e.cd <= 0 && dist < 340 && dist > 70 && ctx.player.y < 50) {
    e.mode = 'windup'
    e.attackT = 0.36
    e.cd = (1.7) * cdMul(ctx)
    hold(e)
    return
  }
  if (dist > e.radius + 26) chase(e, dx, dz, dist, e.speed)
  else hold(e)
}

function support(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  e.cd -= dt
  if (dist < 140) chase(e, -dx, -dz, dist, e.speed)
  else if (dist > 320) chase(e, dx, dz, dist, e.speed * 0.75)
  else hold(e)
  if (e.cd > 0) return
  const healed = ctx.mend(e, Math.round(e.maxHp * 0.16))
  e.cd = (healed ? 2.3 : 1.7) * cdMul(ctx)
  e.telegraph = 0.25
  if (healed) return
  telegraph(
    ctx,
    { x: ctx.player.x, z: ctx.player.z, rx: 70, rz: 46, delay: 0.7, followPlayer: false, followId: 0, color: warnColor(e, '#d7a0ff') },
    46,
    Math.round(e.atk * 1.4),
    e.x,
  )
}

function sniper(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  if (e.mode === 'windup') {
    e.attackT -= dt
    hold(e)
    e.telegraph = Math.max(0, e.attackT)
    if (e.attackT <= 0) e.mode = 'chase'
    return
  }
  e.cd -= dt
  if (dist < 170) chase(e, -dx, -dz, dist, e.speed)
  else if (dist > 460) chase(e, dx, dz, dist, e.speed * 0.6)
  else hold(e)
  if (e.cd > 0 || dist > 620 || dist < 80) return
  e.mode = 'windup'
  e.attackT = 0.86
  e.cd = (2.4) * cdMul(ctx)
  const midX = (e.x + ctx.player.x) / 2
  telegraph(
    ctx,
    {
      x: midX,
      z: ctx.player.z,
      rx: Math.abs(ctx.player.x - e.x) / 2 + 36,
      rz: 16,
      delay: 0.82,
      followPlayer: false,
      followId: 0,
      color: '#9ad7ff',
    },
    60,
    Math.round(e.atk * 1.65),
    e.x,
  )
  void dz
}

function mine(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  e.cd -= dt
  if (e.cd <= 0 && dist < 460) {
    e.cd = (1.65) * cdMul(ctx)
    telegraph(
      ctx,
      { x: e.x, z: e.z, rx: 60, rz: 40, delay: 1.05, followPlayer: false, followId: 0, color: '#ff7a4a' },
      50,
      e.atk,
      e.x,
    )
    e.vx = (-dx / dist) * e.speed
    e.vz = (-dz / dist) * e.speed * 0.6
    return
  }
  chase(e, dx, dz, dist, e.speed)
}

function telegraph(
  ctx: AiCtx,
  spec: Omit<Warning, 't' | 'fired' | 'onFire'>,
  yMax: number,
  dmg: number,
  fromX: number,
): void {
  const w: Omit<Warning, 't' | 'fired'> = {
    ...spec,
    onFire: () => {
      if (ctx.player.dead) return
      if (ctx.player.y < yMax && ctx.inZone(w.x, w.z, w.rx, w.rz)) ctx.hurtPlayer(dmg, fromX)
    },
  }
  ctx.warn(w)
}

function nextPattern(e: Actor, count: number, durations: number[]): void {
  if (e.patternT > 0) return
  e.pattern = (e.pattern + 1) % count
  e.patternT = durations[e.pattern]
  e.patternAge = 0
  e.fuse = false
  e.swung = false
  e.superArmor = false
  e.cd = 0
}

function bossGoblin(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  const pace = (e.enraged ? 0.72 : 1) * (1 - 0.06 * Math.min(2, ctx.aggression))
  nextPattern(e, 4, [1.45 * pace, 1.35 * pace, 1.45 * pace, 1.15 * pace])
  e.patternT -= dt
  e.patternAge += dt
  if (e.pattern === 0) {
    hold(e)
    e.telegraph = e.patternAge < 0.7 ? 0.4 : 0
    if (!e.fuse) {
      e.fuse = true
      telegraph(
        ctx,
        { x: ctx.player.x, z: ctx.player.z, rx: 82, rz: 52, delay: 0.72, followPlayer: true, followId: 0, color: '#ff3b3b' },
        44,
        e.atk * 1.25,
        e.x,
      )
    }
    return
  }
  if (e.pattern === 1) {
    hold(e)
    e.cd -= dt
    e.telegraph = 0.15
    if (e.cd <= 0) {
      ctx.shoot(e, 320, 10)
      e.cd = 0.32
    }
    return
  }
  if (e.pattern === 2) {
    if (e.patternAge < 0.38) {
      hold(e)
      e.telegraph = 0.38 - e.patternAge
      e.superArmor = false
      return
    }
    e.superArmor = e.patternAge < 1.05
    e.telegraph = 0
    e.vx = e.facing * 480
    e.vz = 0
    if (dist < e.radius + 20 && Math.abs(dz) < 36 && ctx.player.y < 60 && e.contactCd <= 0) {
      e.contactCd = 0.4
      ctx.hurtPlayer(e.atk, e.x)
    }
    return
  }
  hold(e)
  if (!e.fuse) {
    e.fuse = true
    if (ctx.adds() < 3 + Math.min(2, ctx.aggression) + (e.enraged ? 1 : 0)) {
      ctx.spawn('goblin_spear', clamp(e.x - 80, 200, ROOM_W - 200), e.z - 40)
      ctx.spawn('goblin_gun', clamp(e.x + 70, 200, ROOM_W - 200), e.z + 36)
    } else {
      telegraph(
        ctx,
        { x: ctx.player.x, z: ctx.player.z, rx: 70, rz: 46, delay: 0.55, followPlayer: true, followId: 0, color: '#ff3b3b' },
        44,
        e.atk,
        e.x,
      )
    }
  }
  void dx
  void dz
}

function bossMech(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  const pace = (e.enraged ? 0.72 : 1) * (1 - 0.06 * Math.min(2, ctx.aggression))
  nextPattern(e, 4, [1.55 * pace, 1.7 * pace, 1.6 * pace, 1.55 * pace])
  e.patternT -= dt
  e.patternAge += dt
  hold(e)
  if (Math.abs(dx) > 8) e.facing = dx > 0 ? 1 : -1
  if (e.pattern === 0) {
    e.telegraph = e.patternAge < 0.7 ? 0.5 : 0
    e.superArmor = false
    if (!e.fuse) {
      e.fuse = true
      for (const z of [78, 155, 232]) {
        ctx.warn({
          x: 1050,
          z,
          rx: 760,
          rz: 20,
          delay: 0.74,
          followPlayer: false,
          followId: 0,
          color: '#ff4040',
          onFire: () => {
            if (ctx.player.y < 52 && Math.abs(ctx.player.z - z) < 24) ctx.hurtPlayer(e.atk * 1.15, e.x)
          },
        })
      }
    }
    return
  }
  if (e.pattern === 1) {
    e.telegraph = 0.2
    if (!e.fuse) {
      e.fuse = true
      const drop = (delay: number) => {
        telegraph(
          ctx,
          { x: ctx.player.x, z: ctx.player.z, rx: 64, rz: 42, delay, followPlayer: true, followId: 0, color: '#ff5a3c' },
          40,
          e.atk * 1.05,
          e.x,
        )
      }
      drop(0.62)
      drop(1.05)
    }
    return
  }
  if (e.pattern === 2) {
    e.superArmor = true
    e.telegraph = 0
    e.cd -= dt
    if (e.cd <= 0) {
      ctx.shoot(e, 360, 70)
      e.cd = 0.1
    }
    return
  }
  e.superArmor = false
  e.telegraph = e.patternAge < 0.8 ? 0.55 : 0
  if (!e.fuse) {
    e.fuse = true
    if (ctx.adds() < 2 + Math.min(2, ctx.aggression) + (e.enraged ? 1 : 0)) {
      ctx.spawn('suicide', clamp(e.x - 120, 180, ROOM_W - 180), 90)
      ctx.spawn('suicide', clamp(e.x - 40, 180, ROOM_W - 180), 220)
    }
    telegraph(
      ctx,
      { x: ctx.player.x, z: ctx.player.z, rx: 110, rz: 70, delay: 0.86, followPlayer: true, followId: 0, color: '#ff2a2a' },
      48,
      e.atk * 1.4,
      e.x,
    )
  }
  void dist
  void dz
}

/** Poison bloom: keeps its distance and carpets the floor with poison pools. */
function spitter(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  e.cd -= dt
  if (dist < 200) chase(e, -dx, -dz, dist, e.speed)
  else if (dist > 360) chase(e, dx, dz, dist, e.speed)
  else hold(e)
  if (e.cd > 0 || dist > 540) return
  e.cd = (2.6) * cdMul(ctx)
  e.telegraph = 0.5
  for (let i = 0; i < 3; i++) {
    telegraph(
      ctx,
      {
        x: ctx.player.x + (i - 1) * 86,
        z: ctx.player.z + (i % 2 ? 34 : -30),
        rx: 66, rz: 44, delay: 0.72 + i * 0.22, followPlayer: false, followId: 0, color: '#9dff57',
      },
      46,
      e.atk,
      e.x,
    )
  }
}

/** Shadow assassin: vanishes and reappears behind the player for a backstab. */
function assassin(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  if (e.mode === 'windup') {
    e.attackT -= dt
    hold(e)
    e.telegraph = Math.max(0, e.attackT)
    if (e.attackT <= 0) {
      // Teleport behind the player, facing them.
      const behind = ctx.player.facing > 0 ? -1 : 1
      e.x = clamp(ctx.player.x + behind * 54, 120, ROOM_W - 120)
      e.z = ctx.player.z
      e.facing = behind > 0 ? -1 : 1
      e.mode = 'strike'
      e.attackT = 0.34
      e.swung = false
    }
    return
  }
  if (e.mode === 'strike') {
    e.attackT -= dt
    hold(e)
    e.telegraph = e.attackT > 0.16 ? e.attackT : 0
    if (!e.swung && e.attackT <= 0.18) {
      e.swung = true
      const d = Math.hypot(ctx.player.x - e.x, ctx.player.z - e.z)
      if (d < 92 && ctx.player.y < 70) ctx.hurtPlayer(Math.round(e.atk * 1.35), e.x)
    }
    if (e.attackT <= 0) e.mode = 'chase'
    return
  }
  e.cd -= dt
  if (e.cd <= 0 && dist > 120 && dist < 560) {
    e.mode = 'windup'
    e.attackT = 0.55
    e.cd = (3.1) * cdMul(ctx)
    hold(e)
    return
  }
  if (dist > e.radius + 26) chase(e, dx, dz, dist, e.speed)
  else {
    hold(e)
    if (e.cd <= 0.6) {
      e.mode = 'strike'
      e.attackT = 0.34
      e.swung = false
      e.cd = 1.4
    }
  }
}

/** Rock golem: armored slam with a double shockwave, plus thrown boulders. */
function golem(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  e.superArmor = true
  if (e.mode === 'windup') {
    e.attackT -= dt
    hold(e)
    e.telegraph = Math.max(0, e.attackT)
    if (e.attackT <= 0) {
      e.mode = 'recover'
      e.attackT = 0.7
      telegraph(ctx, { x: e.x, z: e.z, rx: 128, rz: 76, delay: 0.08, followPlayer: false, followId: 0, color: warnColor(e, '#ffb15a') }, 52, Math.round(e.atk * 1.3), e.x)
      telegraph(ctx, { x: e.x, z: e.z, rx: 196, rz: 104, delay: 0.42, followPlayer: false, followId: 0, color: warnColor(e, '#ff8a3a') }, 34, Math.round(e.atk * 0.8), e.x)
    }
    return
  }
  if (e.mode === 'recover') {
    e.attackT -= dt
    hold(e)
    if (e.attackT <= 0) e.mode = 'chase'
    return
  }
  e.cd -= dt
  if (dist < 150 && e.cd <= 0) {
    e.mode = 'windup'
    e.attackT = 0.62
    e.cd = (2.6) * cdMul(ctx)
    hold(e)
    return
  }
  if (dist > 300 && e.cd <= 0) {
    e.cd = (2.9) * cdMul(ctx)
    e.telegraph = 0.45
    telegraph(ctx, { x: ctx.player.x, z: ctx.player.z, rx: 84, rz: 54, delay: 0.9, followPlayer: false, followId: 0, color: warnColor(e, '#c9b18a') }, 44, Math.round(e.atk * 1.15), e.x)
    return
  }
  if (dist > e.radius + 34) chase(e, dx, dz, dist, e.speed)
  else hold(e)
}

/** Arc drone: hovers, strafes, and zaps a lightning line at the player. */
function drone(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  e.cd -= dt
  const strafe = Math.sin(e.patternAge * 2.2 + e.id) > 0 ? 1 : -1
  e.patternAge += dt
  if (dist < 170) chase(e, -dx, -dz + strafe * 60, dist, e.speed)
  else if (dist > 340) chase(e, dx, dz, dist, e.speed)
  else {
    e.vx = 0
    e.vz = strafe * e.speed * 0.55
  }
  if (e.cd > 0 || dist > 520) return
  e.cd = (2.2) * cdMul(ctx)
  e.telegraph = 0.5
  const midX = (e.x + ctx.player.x) / 2
  telegraph(
    ctx,
    { x: midX, z: ctx.player.z, rx: Math.abs(ctx.player.x - e.x) / 2 + 30, rz: 18, delay: 0.66, followPlayer: false, followId: 0, color: warnColor(e, '#7ee7ff') },
    130,
    Math.round(e.atk * 1.25),
    e.x,
  )
}

/** Furnace flamer: walks up and sweeps a sustained flame cone. */
function flamer(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  if (e.mode === 'windup') {
    e.attackT -= dt
    hold(e)
    e.telegraph = Math.max(0, e.attackT)
    e.superArmor = true
    if (e.attackT <= 0) {
      e.mode = 'strike'
      e.attackT = 1.25
      e.contactCd = 0
    }
    return
  }
  if (e.mode === 'strike') {
    e.attackT -= dt
    e.contactCd -= dt
    hold(e)
    e.telegraph = 0.2
    e.superArmor = true
    const front = dx * e.facing > 0
    if (e.contactCd <= 0 && front && Math.abs(dx) < 216 && Math.abs(dz) < 52 && ctx.player.y < 72) {
      e.contactCd = 0.34
      ctx.hurtPlayer(Math.round(e.atk * 0.62), e.x)
    }
    if (e.attackT <= 0) {
      e.mode = 'recover'
      e.attackT = 0.55
      e.superArmor = false
    }
    return
  }
  if (e.mode === 'recover') {
    e.attackT -= dt
    hold(e)
    if (e.attackT <= 0) e.mode = 'chase'
    return
  }
  e.cd -= dt
  if (dist < 190 && e.cd <= 0 && Math.abs(dz) < 70) {
    e.mode = 'windup'
    e.attackT = 0.5
    e.cd = (2.8) * cdMul(ctx)
    hold(e)
    return
  }
  if (dist > 130) chase(e, dx, dz, dist, e.speed)
  else hold(e)
}

/** Aegis mech: frontal shield blocks most damage; shield-bash charge. */
function aegis(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  e.superArmor = true
  if (e.mode === 'windup') {
    e.attackT -= dt
    hold(e)
    e.telegraph = Math.max(0, e.attackT)
    if (e.attackT <= 0) {
      e.mode = 'charge'
      e.attackT = 0.42
      e.swung = false
    }
    return
  }
  if (e.mode === 'charge') {
    e.attackT -= dt
    e.vx = e.facing * 420
    e.vz = 0
    if (!e.swung && dist < e.radius + 26 && Math.abs(dz) < 36 && ctx.player.y < 70) {
      e.swung = true
      ctx.hurtPlayer(Math.round(e.atk * 1.2), e.x)
    }
    if (e.attackT <= 0) {
      e.mode = 'recover'
      e.attackT = 0.6
    }
    return
  }
  if (e.mode === 'recover') {
    e.attackT -= dt
    hold(e)
    if (e.attackT <= 0) e.mode = 'chase'
    return
  }
  e.cd -= dt
  if (dist < 260 && dist > 60 && e.cd <= 0 && Math.abs(dz) < 56) {
    e.mode = 'windup'
    e.attackT = 0.48
    e.cd = (2.7) * cdMul(ctx)
    hold(e)
    return
  }
  if (dist > e.radius + 30) chase(e, dx, dz, dist, e.speed)
  else hold(e)
}
