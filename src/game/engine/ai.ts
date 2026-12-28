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
  /** 磁力拉扯：把玩家朝 (x,z) 拉一小步，钳在房间内，不无限控。 */
  pullPlayer: (x: number, z: number, speed: number, dt: number) => void
}

const NEW_ELITE_AI = new Set([
  'canopy_spearman', 'magnet_beacon', 'jet_hammer', 'avalanche_bear',
  'mirror_mage', 'lava_serpent', 'obsidian_executioner',
])

export function updateEnemyAI(e: Actor, ctx: AiCtx, dt: number): void {
  if (e.dead || e.hitstun > 0 || e.broken > 0) return
  const flying = e.ai === 'ember_bat' || e.ai === 'frost_wraith' || e.ai === 'magnet_beacon' || e.ai === 'drone'
  if (e.y > 8 && !e.boss && !flying && e.mode !== 'leap' && e.mode !== 'dive' && e.mode !== 'slam') return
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
    case 'vine_binder': vineBinder(e, ctx, dt, dx, dz, dist); break
    case 'spore_hound': sporeHound(e, ctx, dt, dx, dz, dist); break
    case 'canopy_spearman': canopySpearman(e, ctx, dt, dx, dz, dist); break
    case 'saw_runner': sawRunner(e, ctx, dt, dx, dz, dist); break
    case 'magnet_beacon': magnetBeacon(e, ctx, dt, dx, dz, dist); break
    case 'jet_hammer': jetHammer(e, ctx, dt, dx, dz, dist); break
    case 'frost_wraith': frostWraith(e, ctx, dt, dx, dz, dist); break
    case 'avalanche_bear': avalancheBear(e, ctx, dt, dx, dz, dist); break
    case 'mirror_mage': mirrorMage(e, ctx, dt, dx, dz, dist); break
    case 'ember_bat': emberBat(e, ctx, dt, dx, dz, dist); break
    case 'lava_serpent': lavaSerpent(e, ctx, dt, dx, dz, dist); break
    case 'obsidian_executioner': obsidianExecutioner(e, ctx, dt, dx, dz, dist); break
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
  if (e.defId.startsWith('frost_') || e.defId === 'boss_frost' || e.defId === 'avalanche_bear' || e.defId === 'mirror_mage') return '#7dd7ff'
  if (e.defId.startsWith('ember_') || e.defId === 'boss_ember' || e.defId === 'lava_serpent' || e.defId === 'obsidian_executioner') return '#ff7a2a'
  if (e.defId === 'vine_binder' || e.defId === 'spore_hound' || e.defId === 'canopy_spearman') return '#8dff57'
  if (e.defId === 'magnet_beacon') return '#b78cff'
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
  if (NEW_ELITE_AI.has(e.ai)) return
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
  ownerId?: number,
): void {
  const w: Omit<Warning, 't' | 'fired'> = {
    ...spec,
    ownerId,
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

// ===== 怪物种类 v1：12 种新攻击模式 =====
// 通则：大伤害都有地面预警（颜色随阵营），精英霸体、普通前摇可打断；
// 持续区/召唤/拉扯都有数量与时长上限，预警带 ownerId，死亡即清理。

function zone(
  e: Actor, ctx: AiCtx, x: number, z: number, rx: number, rz: number,
  delay: number, yMax: number, dmgMul: number, color: string,
): void {
  telegraph(
    ctx,
    { x: clamp(x, 70, ROOM_W - 70), z: clamp(z, 58, 258), rx, rz, delay, followPlayer: false, followId: 0, color: warnColor(e, color) },
    yMax,
    Math.round(e.atk * dmgMul),
    e.x,
    e.id,
  )
}

function startWindup(e: Actor, t: number, cd: number, ctx: AiCtx): void {
  e.mode = 'windup'
  e.attackT = t
  e.cd = cd * cdMul(ctx)
  e.swung = false
  hold(e)
}

function tickWindup(e: Actor, dt: number): boolean {
  e.attackT -= dt
  hold(e)
  e.telegraph = Math.max(0, e.attackT)
  return e.attackT <= 0
}

function keepRange(e: Actor, ctx: AiCtx, dx: number, dz: number, dist: number, near: number, far: number): void {
  if (dist < near) chase(e, -dx, -dz, dist, e.speed)
  else if (dist > far) chase(e, dx, dz, dist, e.speed)
  else hold(e)
  void ctx
}

/** 藤蔓缚手：十字藤蔓依次爆发，先中心后四臂，逼玩家离开十字线。 */
function vineBinder(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  if (e.mode === 'windup') {
    if (tickWindup(e, dt)) {
      e.mode = 'recover'
      e.attackT = 0.5
      const p = ctx.player
      zone(e, ctx, p.x, p.z, 72, 48, 0.55, 46, 0.95, '#8dff57')
      zone(e, ctx, p.x - 118, p.z, 62, 42, 0.82, 46, 0.8, '#8dff57')
      zone(e, ctx, p.x + 118, p.z, 62, 42, 0.82, 46, 0.8, '#8dff57')
      zone(e, ctx, p.x, p.z - 56, 62, 34, 1.08, 46, 0.8, '#8dff57')
      zone(e, ctx, p.x, p.z + 56, 62, 34, 1.08, 46, 0.8, '#8dff57')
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
  keepRange(e, ctx, dx, dz, dist, 170, 350)
  if (e.cd <= 0 && dist < 480) startWindup(e, 0.55, 2.7, ctx)
}

/** 孢子猎犬：扑咬落点 + 身后延迟孢子爆区，回头路被封。 */
function sporeHound(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  if (e.mode === 'windup') {
    if (tickWindup(e, dt)) {
      const landX = clamp(ctx.player.x, 140, ROOM_W - 140)
      e.mode = 'leap'
      e.attackT = 0.48
      e.vy = 840
      e.vx = (landX - e.x) / 0.48
      e.vz = (ctx.player.z - e.z) / 0.48
      zone(e, ctx, landX, ctx.player.z, 60, 40, 0.48, 58, 1.05, '#b6ff8a')
      zone(e, ctx, landX - e.facing * 104, ctx.player.z, 74, 48, 1.12, 44, 0.8, '#9dff57')
    }
    return
  }
  if (e.mode === 'leap') {
    e.attackT -= dt
    if (e.attackT <= 0 && e.y <= 2) {
      e.mode = 'recover'
      e.attackT = 0.38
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
  if (e.cd <= 0 && dist > 80 && dist < 380 && ctx.player.y < 50) {
    startWindup(e, 0.38, 2.0, ctx)
    return
  }
  if (dist > e.radius + 26) chase(e, dx, dz, dist, e.speed)
  else hold(e)
}

/** 树冠投矛手（精英）：纵深跳位换线 + 三向投矛，落点钉线预警。 */
function canopySpearman(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  e.superArmor = true
  if (e.mode === 'windup') {
    if (tickWindup(e, dt)) {
      e.mode = 'recover'
      e.attackT = 0.55
      e.vy = 720
      e.vz = (e.z < ctx.player.z ? 1 : -1) * 190
      e.vx = -e.facing * 90
      for (const jitter of [-72, 0, 72]) ctx.shoot(e, 350, jitter)
      zone(e, ctx, ctx.player.x, ctx.player.z - 58, 150, 15, 0.78, 70, 0.8, '#8dff57')
      zone(e, ctx, ctx.player.x, ctx.player.z + 58, 150, 15, 0.78, 70, 0.8, '#8dff57')
    }
    return
  }
  if (e.mode === 'recover') {
    e.attackT -= dt
    if (e.y <= 1) hold(e)
    if (e.attackT <= 0) e.mode = 'chase'
    return
  }
  e.cd -= dt
  keepRange(e, ctx, dx, dz, dist, 190, 380)
  if (e.cd <= 0 && dist < 540) startWindup(e, 0.5, 3.0, ctx)
}

/** 切割轮机：横向锯轮冲锋，中途纵深反弹一次，轨迹是折线。 */
function sawRunner(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  e.contactCd -= dt
  if (e.mode === 'windup') {
    if (tickWindup(e, dt)) {
      e.mode = 'charge'
      e.attackT = 0.64
      e.pattern = 0
      e.swung = false
      e.vx = e.facing * 530
      e.vz = Math.sign(dz || 1) * 165
      zone(e, ctx, e.x + e.facing * 170, e.z + Math.sign(dz || 1) * 52, 170, 30, 0.34, 52, 0.7, '#ffb15a')
    }
    return
  }
  if (e.mode === 'charge') {
    e.attackT -= dt
    e.vx = e.facing * 530
    if (e.pattern === 0 && e.attackT <= 0.32) {
      e.pattern = 1
      e.vz = -e.vz
    }
    if (!e.swung && dist < e.radius + 24 && Math.abs(dz) < 34 && ctx.player.y < 64) {
      e.swung = true
      ctx.hurtPlayer(Math.round(e.atk * 1.05), e.x)
    }
    if (e.attackT <= 0) {
      e.mode = 'recover'
      e.attackT = 0.5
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
  if (e.cd <= 0 && dist > 70 && dist < 430 && ctx.player.y < 46) {
    startWindup(e, 0.46, 2.3, ctx)
    return
  }
  if (dist > e.radius + 30) chase(e, dx, dz, dist, e.speed)
  else hold(e)
}

/** 磁暴信标（精英）：周期磁脉冲短拉扯 + 两道电弧落点，拉扯有上限可走出。 */
function magnetBeacon(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  e.superArmor = true
  if (e.mode === 'windup') {
    if (tickWindup(e, dt)) {
      e.mode = 'pulse'
      e.attackT = 0.55
      zone(e, ctx, e.x, e.z, 228, 118, 0.12, 64, 0.7, '#b78cff')
      zone(e, ctx, ctx.player.x, ctx.player.z, 66, 44, 0.42, 90, 0.85, '#b78cff')
      zone(e, ctx, ctx.player.x + (e.id % 2 ? 96 : -96), ctx.player.z + (e.id % 3 - 1) * 44, 66, 44, 0.68, 90, 0.85, '#b78cff')
    }
    return
  }
  if (e.mode === 'pulse') {
    e.attackT -= dt
    hold(e)
    e.telegraph = 0.3
    if (dist > 92 && dist < 430 && ctx.player.y < 70) ctx.pullPlayer(e.x, e.z, 148, dt)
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
  keepRange(e, ctx, dx, dz, dist, 210, 390)
  if (e.cd <= 0 && dist < 520) startWindup(e, 0.62, 3.5, ctx)
}

/** 喷气锤兵（精英）：喷气跃砸落点圈 + 落地环形冲击波。 */
function jetHammer(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  e.superArmor = true
  if (e.mode === 'windup') {
    if (tickWindup(e, dt)) {
      const landX = clamp(ctx.player.x, 150, ROOM_W - 150)
      const landZ = clamp(ctx.player.z, 70, 246)
      e.mode = 'slam'
      e.attackT = 0.66
      e.vy = 980
      e.vx = (landX - e.x) / 0.66
      e.vz = (landZ - e.z) / 0.66
      zone(e, ctx, landX, landZ, 118, 72, 0.66, 54, 1.35, '#ffb15a')
    }
    return
  }
  if (e.mode === 'slam') {
    e.attackT -= dt
    if (e.attackT <= 0 && e.y <= 2) {
      e.mode = 'recover'
      e.attackT = 0.7
      hold(e)
      zone(e, ctx, e.x, e.z, 198, 108, 0.4, 36, 0.8, '#ff8a3a')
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
  if (e.cd <= 0 && dist > 90 && dist < 520 && ctx.player.y < 60) {
    startWindup(e, 0.56, 3.2, ctx)
    return
  }
  if (dist > e.radius + 34) chase(e, dx, dz, dist, e.speed)
  else hold(e)
}

/** 霜雾幽灵：侧向相位漂移，交替扇形寒息与延迟冰刺阵。 */
function frostWraith(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  if (e.mode === 'windup') {
    if (tickWindup(e, dt)) {
      e.mode = 'recover'
      e.attackT = 0.55
      e.pattern = (e.pattern + 1) % 2
      const p = ctx.player
      if (e.pattern === 0) {
        for (let i = -1; i <= 1; i++) {
          zone(e, ctx, p.x + i * 34, p.z + i * 52, 92, 36, 0.6 + Math.abs(i) * 0.16, 72, 0.85, '#7dd7ff')
        }
      } else {
        const spots: [number, number][] = [[-86, -42], [0, 0], [86, 42], [0, -64]]
        spots.forEach(([ox, oz], i) => zone(e, ctx, p.x + ox, p.z + oz, 48, 34, 0.8 + i * 0.2, 46, 0.72, '#7dd7ff'))
      }
      e.z = clamp(e.z + (e.id % 2 ? 66 : -66), 70, 246)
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
  e.patternAge += dt
  const strafe = Math.sin(e.patternAge * 2.6 + e.id * 1.7) > 0 ? 1 : -1
  if (dist < 165) chase(e, -dx, -dz + strafe * 90, dist, e.speed)
  else if (dist > 335) chase(e, dx, dz, dist, e.speed)
  else {
    e.vx = 0
    e.vz = strafe * e.speed * 0.72
    if (e.z < 76) e.vz = Math.abs(e.vz)
    if (e.z > 240) e.vz = -Math.abs(e.vz)
  }
  if (e.cd <= 0 && dist < 500) startWindup(e, 0.52, 2.9, ctx)
}

/** 雪崩巨熊（精英）：滚雪球冲锋，撞停后雪球分裂三处落点。 */
function avalancheBear(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  e.superArmor = true
  if (e.mode === 'windup') {
    if (tickWindup(e, dt)) {
      e.mode = 'charge'
      e.attackT = 0.74
      e.swung = false
      e.vx = e.facing * 440
      e.vz = clamp(dz, -70, 70)
      zone(e, ctx, e.x + e.facing * 190, e.z + clamp(dz, -60, 60) * 0.5, 190, 44, 0.4, 58, 0.75, '#7dd7ff')
    }
    return
  }
  if (e.mode === 'charge') {
    e.attackT -= dt
    e.vx = e.facing * 440
    if (!e.swung && dist < e.radius + 26 && Math.abs(dz) < 42 && ctx.player.y < 70) {
      e.swung = true
      ctx.hurtPlayer(Math.round(e.atk * 1.25), e.x)
    }
    if (e.attackT <= 0) {
      e.mode = 'recover'
      e.attackT = 0.75
      hold(e)
      const fx = e.x + e.facing * 92
      zone(e, ctx, fx, e.z - 58, 66, 42, 0.45, 48, 0.9, '#7dd7ff')
      zone(e, ctx, fx + e.facing * 56, e.z, 66, 42, 0.66, 48, 0.9, '#7dd7ff')
      zone(e, ctx, fx, e.z + 58, 66, 42, 0.87, 48, 0.9, '#7dd7ff')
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
  if (e.cd <= 0 && dist > 90 && dist < 500 && ctx.player.y < 52) {
    startWindup(e, 0.62, 3.3, ctx)
    return
  }
  if (dist > e.radius + 36) chase(e, dx, dz, dist, e.speed)
  else hold(e)
}

/** 冰镜术士（精英）：与玩家镜像换位，随后十字冰光依次扫过。 */
function mirrorMage(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  e.superArmor = true
  if (e.mode === 'windup') {
    if (tickWindup(e, dt)) {
      e.mode = 'recover'
      e.attackT = 0.65
      const p = ctx.player
      e.x = clamp(2 * p.x - e.x, 130, ROOM_W - 130)
      e.z = clamp(p.z + (e.z < p.z ? 72 : -72), 70, 246)
      e.facing = p.x > e.x ? 1 : -1
      zone(e, ctx, p.x, p.z, 30, 168, 0.8, 86, 1.12, '#7dd7ff')
      zone(e, ctx, p.x, p.z, 190, 22, 1.04, 86, 0.92, '#7dd7ff')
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
  keepRange(e, ctx, dx, dz, dist, 195, 375)
  if (e.cd <= 0 && dist < 540) startWindup(e, 0.56, 3.3, ctx)
}

/** 灰烬蝠：弧线俯冲，轨迹留下三处延迟余烬落点。 */
function emberBat(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  if (e.mode === 'windup') {
    if (tickWindup(e, dt)) {
      e.mode = 'dive'
      e.attackT = 0.56
      e.swung = false
      e.vx = clamp(dx / 0.56, -560, 560)
      e.vz = clamp(dz / 0.56, -260, 260)
      e.vy = -240
      zone(e, ctx, e.x, e.z, 54, 36, 0.72, 42, 0.65, '#ff7a2a')
      zone(e, ctx, (e.x + ctx.player.x) / 2, (e.z + ctx.player.z) / 2, 54, 36, 1.0, 42, 0.65, '#ff7a2a')
      zone(e, ctx, ctx.player.x, ctx.player.z, 60, 40, 1.28, 42, 0.72, '#ff7a2a')
    }
    return
  }
  if (e.mode === 'dive') {
    e.attackT -= dt
    if (!e.swung && dist < e.radius + 24 && Math.abs(dz) < 38 && ctx.player.y < 96) {
      e.swung = true
      ctx.hurtPlayer(Math.round(e.atk * 1.0), e.x)
    }
    if (e.attackT <= 0) {
      e.mode = 'recover'
      e.attackT = 0.55
      e.vy = 420
      e.vx = -e.facing * 150
    }
    return
  }
  if (e.mode === 'recover') {
    e.attackT -= dt
    if (e.attackT <= 0) e.mode = 'chase'
    return
  }
  e.cd -= dt
  e.patternAge += dt
  const strafe = Math.sin(e.patternAge * 3.1 + e.id) > 0 ? 1 : -1
  if (dist < 150) chase(e, -dx, -dz + strafe * 80, dist, e.speed)
  else if (dist > 330) chase(e, dx, dz, dist, e.speed)
  else {
    e.vx = 0
    e.vz = strafe * e.speed * 0.8
    if (e.z < 76) e.vz = Math.abs(e.vz)
    if (e.z > 240) e.vz = -Math.abs(e.vz)
  }
  if (e.cd <= 0 && dist > 80 && dist < 460) startWindup(e, 0.42, 2.5, ctx)
}

/** 熔岩蛇（精英）：潜地追踪破土，火焰波沿朝向依次推进。 */
function lavaSerpent(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  e.superArmor = true
  if (e.mode === 'windup') {
    if (tickWindup(e, dt)) {
      e.mode = 'burrow'
      e.attackT = 1.0
      zone(e, ctx, ctx.player.x, ctx.player.z, 104, 66, 1.06, 52, 1.3, '#ff7a2a')
    }
    return
  }
  if (e.mode === 'burrow') {
    e.attackT -= dt
    e.telegraph = 0.35
    chase(e, dx, dz, dist, 168)
    if (e.attackT <= 0) {
      e.mode = 'recover'
      e.attackT = 0.75
      hold(e)
      zone(e, ctx, e.x + e.facing * 128, e.z, 92, 52, 0.34, 48, 0.88, '#ff7a2a')
      zone(e, ctx, e.x + e.facing * 252, e.z, 92, 52, 0.6, 48, 0.88, '#ff7a2a')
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
  if (e.cd <= 0 && dist > 80 && dist < 560) {
    startWindup(e, 0.52, 3.7, ctx)
    return
  }
  if (dist > e.radius + 34) chase(e, dx, dz, dist, e.speed)
  else hold(e)
}

/** 黑曜石处刑者（精英）：纵线巨斧劈砍，地裂向两侧依次爆发。 */
function obsidianExecutioner(e: Actor, ctx: AiCtx, dt: number, dx: number, dz: number, dist: number): void {
  e.superArmor = true
  if (e.mode === 'windup') {
    if (tickWindup(e, dt)) {
      e.mode = 'recover'
      e.attackT = 0.8
      const p = ctx.player
      zone(e, ctx, p.x, p.z, 32, 172, 0.76, 88, 1.45, '#ff7a2a')
      zone(e, ctx, p.x - 112, p.z, 58, 72, 1.02, 50, 0.86, '#ff7a2a')
      zone(e, ctx, p.x + 112, p.z, 58, 72, 1.02, 50, 0.86, '#ff7a2a')
      zone(e, ctx, p.x - 224, p.z, 58, 72, 1.28, 50, 0.86, '#ff7a2a')
      zone(e, ctx, p.x + 224, p.z, 58, 72, 1.28, 50, 0.86, '#ff7a2a')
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
  if (e.cd <= 0 && dist < 520) {
    startWindup(e, 0.66, 3.1, ctx)
    return
  }
  if (dist > e.radius + 36) chase(e, dx, dz, dist, e.speed)
  else hold(e)
}
