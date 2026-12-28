import { ROOM_W } from '../consts'
import type { RoomDef, SpawnPoint } from '../types'
import { getEnemy } from './enemies'
import type { FarmingRoute } from './farming'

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

const FROST: Kit = {
  fodder: ['frost_spear', 'frost_archer', 'frost_wolf'],
  ranged: ['frost_archer', 'frost_shaman'],
  rush: ['frost_wolf', 'frost_spear', 'frost_assassin'],
  elite: ['frost_golem', 'frost_assassin', 'frost_shaman'],
  support: ['frost_shaman'],
  boss: 'boss_frost',
  names: ['冰封回廊', '霜语大厅', '极寒庭院', '冰晶甬道', '女王前厅', '冻土祭坛', '寒风露台', '冰棺之间'],
  bossName: '女王王座',
}

const EMBER: Kit = {
  fodder: ['ember_imp', 'ember_gunner', 'ember_drone'],
  ranged: ['ember_gunner', 'ember_drone'],
  rush: ['ember_imp', 'ember_brute'],
  elite: ['ember_brute', 'ember_flamer', 'ember_aegis'],
  support: ['ember_drone'],
  boss: 'boss_ember',
  names: ['熔岩甬道', '地心熔炉', '灰烬回廊', '熔火祭坛', '炎魔巢穴', '焦土斜坡', '熔核之间', '火山气孔'],
  bossName: '炎魔王座',
}

export function kitFor(dungeonId: string): Kit {
  return dungeonId === 'factory' ? FACTORY : dungeonId === 'frost' ? FROST : dungeonId === 'ember' ? EMBER : FOREST
}

/** A fresh room list for one entry. Layout, names, and packs all roll again. */
/**
 * 安图恩攻坚战固定路线（单人团本）：七个机制房顺序推进，不随机。
 * 机制由 game.ts updateAntonMech 按 mech 标识驱动，单人可解但要走位/时机。
 */
export function antonRoute(): RoomDef[] {
  const adds = (ids: string[], n: number): SpawnPoint[] =>
    Array.from({ length: n }, (_, i) => ({ id: ids[i % ids.length], x: 700 + i * 170, z: 84 + (i % 4) * 52 }))
  // 按旧版安图恩攻略（86版）逐房原版机制单人化，机制驱动见 game.ts updateAntonMech：
  // 黑雾=吞噬魔吃属性球破防；震颤=塔伊奥利闪光背对/血球/黑洞；擎天=打碎光阵封印水晶破克瑞夫+克拉特凝视/闪电牢笼；
  // 能量=厄伽勒拆传送柱削血/骗抱/冲锋撞墙；孵化=熔岩虫引撞龟壳；火山=玛特伽打字金土血风；心脏=弱点窗口。
  return [
    { name: '黑雾之源', mech: 'devour', spawns: [{ id: 'anton_devour', x: 1150, z: 150 }, ...adds(['anton_imp', 'anton_gunner'], 2)] },
    { name: '震颤的大地', mech: 'tremor', spawns: [{ id: 'anton_taioli', x: 1250, z: 150 }, ...adds(['anton_imp', 'anton_gunner'], 2)] },
    { name: '擎天之柱', mech: 'gate', spawns: [
      { id: 'anton_creef', x: 1050, z: 130 }, { id: 'anton_krat', x: 1600, z: 170 },
      ...Array.from({ length: 6 }, (_, i) => ({ id: 'anton_zombie', x: 760 + i * 110, z: 90 + (i % 3) * 60 })),
    ] },
    { name: '能量阻截战', mech: 'energy', spawns: [
      { id: 'anton_egale', x: 1350, z: 150 },
      { id: 'anton_pillar', x: 620, z: 90 }, { id: 'anton_pillar', x: 980, z: 210 }, { id: 'anton_pillar', x: 1740, z: 90 },
      ...adds(['anton_gunner'], 2),
    ] },
    { name: '孵化场·熔岩虫', mech: 'hatch', spawns: [
      { id: 'anton_worm', x: 1400, z: 150 }, { id: 'anton_turtle', x: 620, z: 150 },
      ...adds(['anton_imp'], 2),
    ] },
    { name: '黑色火山', mech: 'matega', spawns: [{ id: 'anton_matega', x: 1200, z: 150 }] },
    { name: '安图恩的心脏', mech: 'heart', boss: true, spawns: [{ id: 'anton_heart', x: 1250, z: 150 }, ...adds(['anton_imp'], 2)] },
  ]
}

export function rollRoute(dungeonId: string, diffId: string): RoomDef[] {
  if (dungeonId === 'anton') return antonRoute()
  const rng = Math.random
  const kit = kitFor(dungeonId)
  const hard = diffId !== 'normal'
  // 普通 4 房 + Boss，困难/深渊 5 房 + Boss。
  const fights = hard ? 5 : 4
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

/**
 * 搬砖路线：3 个高密度战斗房 + Boss 房，适合重复刷。
 * 构成与 farming.ts FARMING_COMPOSITION 同源：
 * 金币/材料路线每房 2 精英 + 10 普通，精英路线每房 5 精英 + 7 普通；
 * Boss 房 Boss + 1 精英 + 2 普通。全程 40 只。
 */
export function rollFarmingRoute(dungeonId: string, route: FarmingRoute): RoomDef[] {
  const rng = Math.random
  const kit = kitFor(dungeonId)
  const elitePool = [...kit.elite, ...kit.support]
  const normalPool = [...kit.fodder, ...kit.rush, ...kit.ranged].filter((id) => !getEnemy(id).elite)
  const names = shuffle(rng, kit.names)
  const elitesPerRoom = route === 'elite' ? 5 : 2
  const rooms: RoomDef[] = []
  for (let i = 0; i < 3; i++) {
    const ids = [
      ...take(rng, elitePool, elitesPerRoom),
      ...take(rng, normalPool, 12 - elitesPerRoom),
    ]
    rooms.push({
      name: `${names[i % names.length]}·搬砖`,
      spawns: place(shuffle(rng, ids), rng, i === 1),
    })
  }
  const bossIds = [kit.boss, pick(rng, elitePool), ...take(rng, normalPool, 2)]
  const bossSpawns = place(bossIds, rng, false)
  bossSpawns[0].x = 1180
  bossSpawns[0].z = 150
  rooms.push({ name: `${kit.bossName}·搬砖`, boss: true, spawns: bossSpawns })
  return rooms
}

function pack(kit: Kit, kind: Kind, hard: boolean, index: number, rng: Rng): SpawnPoint[] {
  // 普通每房 6-8 只，困难/深渊 8-11 只，后段房间再 +1。
  const target = (hard ? 8 + Math.floor(rng() * 4) : 6 + Math.floor(rng() * 3)) + (index >= 3 ? 1 : 0)
  const ids: string[] = []
  if (kind === 'swarm') ids.push(...take(rng, mix(kit.fodder, kit.rush), 4))
  else if (kind === 'line') ids.push(...take(rng, kit.ranged, 3), pick(rng, kit.rush))
  else if (kind === 'elite') ids.push(pick(rng, kit.elite), ...take(rng, kit.fodder, 3))
  else if (kind === 'ambush') ids.push(...take(rng, kit.rush, 4), pick(rng, kit.ranged))
  else ids.push(...take(rng, kit.ranged, 3), pick(rng, kit.fodder))
  // 随机混搭：精英 / 支援 / 远程 / 突进按概率混入，难度越高精英与支援越常见。
  while (ids.length < target) {
    const r = rng()
    if (r < (hard ? 0.16 : 0.08)) ids.push(pick(rng, kit.elite))
    else if (r < (hard ? 0.3 : 0.18)) ids.push(pick(rng, kit.support))
    else if (r < 0.52) ids.push(pick(rng, kit.ranged))
    else if (r < 0.76) ids.push(pick(rng, kit.rush))
    else ids.push(pick(rng, kit.fodder))
  }
  // 支援最多 2 只，避免回血链拖局。
  let supports = 0
  const capped = ids.map((id) => {
    if (!kit.support.includes(id)) return id
    supports++
    return supports > 2 ? pick(rng, kit.ranged) : id
  })
  return place(shuffle(rng, capped), rng, kind === 'ambush')
}

function bossPack(kit: Kit, hard: boolean, rng: Rng): SpawnPoint[] {
  // Boss 房小怪：普通 3 只，困难/深渊 5 只（含支援/远程混搭）。
  const adds = hard
    ? [...take(rng, kit.fodder, 2), pick(rng, kit.ranged), pick(rng, kit.rush), pick(rng, kit.support)]
    : [...take(rng, kit.fodder, 2), pick(rng, kit.ranged)]
  const spots = place([kit.boss, ...adds], rng, false)
  const boss = spots[0]
  boss.x = 1180
  boss.z = 150
  return spots
}

/**
 * 出生点更分散：正面大范围散布，另有约 1/4 怪物从玩家身后/两侧伏击
 * （玩家出生 x=230，伏击点 x 90-190 或贴上下边 z 极值）。Boss 不伏击。
 */
function place(ids: string[], rng: Rng, ambushRoom: boolean): SpawnPoint[] {
  const zs = [66, 92, 124, 150, 178, 214, 248]
  return ids.map((id, i) => {
    const isBoss = id.startsWith('boss_')
    const ambush = !isBoss && i > 0 && rng() < (ambushRoom ? 0.42 : 0.24)
    if (ambush) {
      const behind = rng() < 0.65
      return {
        id,
        x: behind ? 90 + Math.round(rng() * 100) : 300 + Math.round(rng() * 260),
        z: pick(rng, [66, 78, 232, 248]),
      }
    }
    return {
      id,
      x: clampX(520 + Math.round(rng() * 1240)),
      z: zs[Math.floor(rng() * zs.length)] + Math.round((rng() - 0.5) * 18),
    }
  })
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
