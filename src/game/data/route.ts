import { ROOM_W } from '../consts'
import type { RoomDef, SpawnPoint } from '../types'

type Rng = () => number
type Kind = 'swarm' | 'line' | 'elite' | 'ambush' | 'battery'

interface Kit {
  fodder: string[]
  ranged: string[]
  rush: string[]
  elite: string[]
  support: string[]
  boss: string
  names: string[]
  bossName: string
}

const FOREST: Kit = {
  fodder: ['goblin_spear', 'goblin_gun', 'goblin_leaper'],
  ranged: ['goblin_gun', 'goblin_mortar', 'poison_bloom'],
  rush: ['goblin_spear', 'goblin_leaper', 'shadow_assassin'],
  elite: ['minotaur', 'rock_golem', 'shadow_assassin'],
  support: ['goblin_shaman'],
  boss: 'boss_goblin',
  names: ['藤蔓外缘', '崩塌回廊', '兽骨祭场', '雾沼岔路', '断桥哨所', '朽木坑道', '骨火空地', '低语树洞'],
  bossName: '酋长大厅',
}

const FACTORY: Kit = {
  fodder: ['suicide', 'sentry', 'mine_pod'],
  ranged: ['sentry', 'sentry_sniper', 'arc_drone'],
  rush: ['suicide', 'mine_pod', 'arc_drone'],
  elite: ['mech_guard', 'furnace_flamer', 'aegis_mech'],
  support: ['repair_rig'],
  boss: 'boss_mech',
  names: ['组装通道', '熔炉回廊', '护卫机库', '冷却管井', '弹舱斜坡', '废料坡道', '加压廊', '检修夹层'],
  bossName: '领主核心',
}

/** A fresh room list for one entry. Layout, names, and packs all roll again. */
export function rollRoute(dungeonId: string, diffId: string): RoomDef[] {
  const rng = Math.random
  const kit = dungeonId === 'factory' ? FACTORY : FOREST
  const hard = diffId !== 'normal'
  const fights = hard ? 4 : 3
  const names = shuffle(rng, kit.names)
  const kinds = shuffle(rng, ['swarm', 'line', 'elite', 'ambush', 'battery'] as Kind[])
  const rooms: RoomDef[] = []
  for (let i = 0; i < fights; i++) {
    const kind = kinds[i % kinds.length]
    rooms.push({
      name: names[i % names.length],
      spawns: pack(kit, kind, hard, i, rng),
    })
  }
  rooms.push({
    name: kit.bossName,
    boss: true,
    spawns: bossPack(kit, hard, rng),
  })
  return rooms
}

function pack(kit: Kit, kind: Kind, hard: boolean, index: number, rng: Rng): SpawnPoint[] {
  const extra = hard ? 1 : 0
  let ids: string[] = []
  if (kind === 'swarm') ids = take(rng, mix(kit.fodder, kit.rush), 4 + extra)
  else if (kind === 'line') ids = [...take(rng, kit.ranged, 2 + extra), pick(rng, kit.rush)]
  else if (kind === 'elite') {
    ids = [pick(rng, kit.elite), ...take(rng, kit.fodder, 2 + (hard ? 1 : 0))]
    if (hard || rng() < 0.4) ids.push(pick(rng, kit.support))
  } else if (kind === 'ambush') ids = [...take(rng, kit.rush, 3 + extra), pick(rng, kit.ranged)]
  else {
    ids = [...take(rng, kit.ranged, 2), pick(rng, kit.fodder)]
    if (index > 0 || hard) ids.push(pick(rng, kit.support))
  }
  return place(ids, rng)
}

function bossPack(kit: Kit, hard: boolean, rng: Rng): SpawnPoint[] {
  const adds = hard ? [...take(rng, kit.fodder, 2), pick(rng, kit.ranged)] : take(rng, kit.fodder, 2)
  const spots = place([kit.boss, ...adds], rng)
  const boss = spots[0]
  boss.x = 1180
  boss.z = 150
  return spots
}

function place(ids: string[], rng: Rng): SpawnPoint[] {
  const xs = shuffle(rng, [600, 780, 980, 1160, 1340, 1500, 1660]).slice(0, ids.length)
  const zs = shuffle(rng, [78, 124, 168, 214, 246])
  return ids.map((id, i) => ({
    id,
    x: clampX(xs[i] + Math.round((rng() - 0.5) * 50)),
    z: zs[i % zs.length],
  }))
}

function clampX(x: number): number {
  return Math.max(520, Math.min(ROOM_W - 220, x))
}

function take(rng: Rng, list: string[], n: number): string[] {
  const out: string[] = []
  for (let i = 0; i < n; i++) out.push(pick(rng, list))
  return out
}

function mix(a: string[], b: string[]): string[] {
  return [...a, ...b]
}

function pick<T>(rng: Rng, list: T[]): T {
  return list[Math.floor(rng() * list.length) % list.length]
}

function shuffle<T>(rng: Rng, list: T[]): T[] {
  const out = list.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = out[i]
    out[i] = out[j]
    out[j] = tmp
  }
  return out
}
