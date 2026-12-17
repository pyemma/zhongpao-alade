import { clamp } from '../consts'
import { ROOM_W } from '../consts'
import type { Actor, Warning } from '../types'

export interface AiCtx {
  player: Actor
  actors: Actor[]
  hurtPlayer: (amount: number, fromX: number) => void
  spawn: (id: string, x: number, z: number) => void
  shoot: (e: Actor, speed: number, zJitter: number) => void
  warn: (w: Omit<Warning, 't' | 'fired'>) => void
  blast: (x: number, z: number, r: number, dmg: number, selfId: number) => void
  adds: () => number
  inZone: (x: number, z: number, rx: number, rz: number) => boolean
}

export function updateEnemyAI(e: Actor, ctx: AiCtx, dt: number): void {
  if (e.dead || e.hitstun > 0 || e.broken > 0) return
  if (e.y > 8 && !e.boss) return
  const p = ctx.player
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
  if (dist > e.radius + 28) chase(e, dx, dz, dist, e.speed)
  else {
    hold(e)
    if (e.cd <= 0) {
      e.attackT = 0.5
      e.cd = 1.05 + Math.random() * 0.35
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
  const near = 150
  const far = 280
  if (dist < near) chase(e, -dx, -dz, dist, e.speed * 0.85)
  else if (dist > far) chase(e, dx, dz, dist, e.speed)
  else hold(e)
  if (e.cd <= 0 && dist < 460) {
    e.attackT = 0.38
    e.cd = 1.25 + Math.random() * 0.4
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
    e.cd = 1.7
    hold(e)
    return
  }
  if (dist > e.radius + 30) chase(e, dx, dz, dist, e.speed)
  else {
    hold(e)
    if (e.cd <= 0) {
      e.mode = 'windup'
      e.attackT = 0.42
      e.cd = 1.7
    }
  }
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
  nextPattern(e, 4, [1.45, 1.35, 1.45, 1.15])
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
    if (ctx.adds() < 3) {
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
  nextPattern(e, 4, [1.55, 1.7, 1.6, 1.55])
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
    if (ctx.adds() < 2) {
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
