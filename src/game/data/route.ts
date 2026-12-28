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
  /** 搬砖/裂缝完整普通池与精英池（每种怪都可达）。 */
  normal: string[]
  elitePool: string[]
  /** 高威胁普通怪：单房总量受限，避免自爆/冲锋糊脸。 */
  highThreat: string[]
  boss: string
  names: string[]
  bossName: string
}

const FOREST: Kit = {
  fodder: ['goblin_spear', 'goblin_gun', 'goblin_leaper', 'vine_binder', 'spore_hound'],
  ranged: ['goblin_gun', 'goblin_mortar', 'vine_binder', 'poison_bloom', 'canopy_spearman'],
  rush: ['goblin_spear', 'goblin_leaper', 'spore_hound', 'shadow_assassin'],
  elite: ['minotaur', 'rock_golem', 'shadow_assassin', 'poison_bloom', 'canopy_spearman'],
  support: ['goblin_shaman'],
  normal: ['goblin_spear', 'goblin_gun', 'goblin_leaper', 'goblin_mortar', 'vine_binder', 'spore_hound'],
  elitePool: ['minotaur', 'rock_golem', 'shadow_assassin', 'poison_bloom', 'goblin_shaman', 'canopy_spearman'],
  highThreat: ['goblin_leaper', 'spore_hound'],
  boss: 'boss_goblin',
  names: ['藤蔓外缘', '崩塌回廊', '兽骨祭场', '雾沼岔路', '断桥哨所', '朽木坑道', '骨火空地', '低语树洞'],
  bossName: '酋长大厅',
}

const FACTORY: Kit = {
  fodder: ['suicide', 'sentry', 'mine_pod', 'saw_runner'],
  ranged: ['sentry', 'sentry_sniper', 'arc_drone', 'magnet_beacon'],
  rush: ['suicide', 'mine_pod', 'saw_runner', 'arc_drone', 'jet_hammer'],
  elite: ['mech_guard', 'furnace_flamer', 'aegis_mech', 'sentry_sniper', 'arc_drone', 'magnet_beacon', 'jet_hammer'],
  support: ['repair_rig', 'magnet_beacon'],
  normal: ['suicide', 'sentry', 'mine_pod', 'saw_runner'],
  elitePool: ['mech_guard', 'furnace_flamer', 'aegis_mech', 'sentry_sniper', 'arc_drone', 'repair_rig', 'magnet_beacon', 'jet_hammer'],
  highThreat: ['suicide', 'mine_pod', 'saw_runner'],
  boss: 'boss_mech',
  names: ['组装通道', '熔炉回廊', '护卫机库', '冷却管井', '弹舱斜坡', '废料坡道', '加压廊', '检修夹层'],
  bossName: '领主核心',
}

const FROST: Kit = {
  fodder: ['frost_spear', 'frost_archer', 'frost_wolf', 'frost_wraith'],
  ranged: ['frost_archer', 'frost_wraith', 'frost_shaman', 'mirror_mage'],
  rush: ['frost_wolf', 'frost_spear', 'frost_wraith', 'frost_assassin', 'avalanche_bear'],
  elite: ['frost_golem', 'frost_assassin', 'frost_shaman', 'avalanche_bear', 'mirror_mage'],
  support: ['frost_shaman', 'mirror_mage'],
  normal: ['frost_spear', 'frost_archer', 'frost_wolf', 'frost_wraith'],
  elitePool: ['frost_golem', 'frost_assassin', 'frost_shaman', 'avalanche_bear', 'mirror_mage'],
  highThreat: ['frost_wolf', 'frost_wraith'],
  boss: 'boss_frost',
  names: ['冰封回廊', '霜语大厅', '极寒庭院', '冰晶甬道', '女王前厅', '冻土祭坛', '寒风露台', '冰棺之间'],
  bossName: '女王王座',
}

const EMBER: Kit = {
  fodder: ['ember_imp', 'ember_gunner', 'ember_bat', 'ember_drone'],
  ranged: ['ember_gunner', 'ember_bat', 'ember_drone', 'lava_serpent'],
  rush: ['ember_imp', 'ember_bat', 'ember_brute', 'lava_serpent', 'obsidian_executioner'],
  elite: ['ember_brute', 'ember_flamer', 'ember_aegis', 'ember_drone', 'lava_serpent', 'obsidian_executioner'],
  support: ['ember_drone'],
  normal: ['ember_imp', 'ember_gunner', 'ember_bat'],
  elitePool: ['ember_brute', 'ember_flamer', 'ember_aegis', 'ember_drone', 'lava_serpent', 'obsidian_executioner'],
  highThreat: ['ember_imp', 'ember_bat'],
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
export function rollFarmingRoute(dungeonId: string, route: FarmingRoute, rng: Rng = Math.random): RoomDef[] {
  const kit = kitFor(dungeonId)
  const names = shuffle(rng, kit.names)
  const elitesPerRoom = route === 'elite' ? 5 : 2
  // 三房轮换游标：普通/精英池各自洗牌后顺序取种，整局覆盖尽量全。
  const normalDeck = shuffle(rng, kit.normal)
  const eliteDeck = shuffle(rng, kit.elitePool)
  let normalCursor = 0
  let eliteCursor = 0
  const nextNormal = () => normalDeck[normalCursor++ % normalDeck.length]
  const nextElite = () => eliteDeck[eliteCursor++ % eliteDeck.length]
  // 异界乱入（精英）：每局 12% 概率，替换第 2 房一个精英名额，总数/精英数不变。
  const intruderElite = rng() < 0.12 ? pick(rng, otherElites(dungeonId)) : null
  const rooms: RoomDef[] = []
  for (let i = 0; i < 3; i++) {
    const normalCount = 12 - elitesPerRoom
    const normals = sampleCapped(normalCount, kit.normal, 3, nextNormal, kit.highThreat, 3)
    // 熔火普通池只有 3 种（小鬼/炮手/灰烬蝠），单种上限 3 时本地最多 9 只：
    // 不足名额由其他副本普通怪乱入补齐（精英路线 7 只时替换 1 只），
    // 总数不变且每房至少 4 种普通怪。
    let notice: string | undefined
    if (normals.length < normalCount || new Set(normals).size < 4) {
      const guest = pick(rng, otherNormals(dungeonId))
      if (normals.length < normalCount) normals.push(guest)
      else {
        const replaceAt = normals.findIndex((id, idx) => normals.indexOf(id) !== idx)
        normals[replaceAt >= 0 ? replaceAt : normals.length - 1] = guest
      }
      notice = `异界乱入：${getEnemy(guest).name} 混进了这间房！`
    }
    const elites = sampleCapped(elitesPerRoom, kit.elitePool, 2, nextElite, kit.support, route === 'elite' ? 2 : 1)
    const spawns = place(shuffle(rng, [...elites, ...normals]), rng, i === 1)
    if (notice) {
      const guestSpawn = spawns.find((sp) => !kit.normal.includes(sp.id) && !getEnemy(sp.id).elite)
      if (guestSpawn) guestSpawn.intruder = true
    }
    if (i === 1 && intruderElite) {
      const at = spawns.findIndex((sp) => getEnemy(sp.id).elite && !getEnemy(sp.id).boss)
      if (at >= 0) {
        spawns[at] = { ...spawns[at], id: intruderElite, intruder: true }
        notice = `异界乱入：精英 ${getEnemy(intruderElite).name} 替换了本房一只精英！`
      }
    }
    rooms.push({
      name: `${names[i % names.length]}·搬砖${notice ? '·异界乱入' : ''}`,
      notice,
      spawns,
    })
  }
  const bossElite = sampleCapped(1, kit.elitePool, 2, nextElite, kit.support, 1)
  const bossNormals = sampleCapped(2, kit.normal, 3, nextNormal, kit.highThreat, 3)
  const bossIds = [kit.boss, ...bossElite, ...bossNormals]
  const bossSpawns = place(bossIds, rng, false)
  bossSpawns[0].x = 1180
  bossSpawns[0].z = 150
  rooms.push({ name: `${kit.bossName}·搬砖`, boss: true, spawns: bossSpawns })
  return rooms
}

const ALL_KITS: Record<string, Kit> = { forest: FOREST, factory: FACTORY, frost: FROST, ember: EMBER }

function otherNormals(dungeonId: string): string[] {
  return Object.entries(ALL_KITS).filter(([id]) => id !== dungeonId).flatMap(([, k]) => k.normal)
}

function otherElites(dungeonId: string): string[] {
  return Object.entries(ALL_KITS).filter(([id]) => id !== dungeonId).flatMap(([, k]) => k.elitePool)
}

/**
 * 带上限的轮换采样：先按轮换游标取尽量多种，再补满；
 * 单种不超过 cap，limited 集合（支援/高威胁）总量不超过 limitedCap。
 */
function sampleCapped(
  count: number,
  pool: string[],
  cap: number,
  next: () => string,
  limited: string[],
  limitedCap: number,
): string[] {
  const out: string[] = []
  const counts = new Map<string, number>()
  const canAdd = (id: string) =>
    (counts.get(id) ?? 0) < cap &&
    (!limited.includes(id) || out.filter((x) => limited.includes(x)).length < limitedCap)
  const add = (id: string) => {
    out.push(id)
    counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  // 第一轮：轮换取种，优先覆盖新种类。
  let guard = 0
  while (out.length < Math.min(count, pool.length) && guard++ < pool.length * 3) {
    const id = next()
    if (!counts.has(id) && canAdd(id)) add(id)
  }
  // 第二轮：按轮换顺序补满（仍守上限）。
  guard = 0
  while (out.length < count && guard++ < count * 40) {
    const id = next()
    if (canAdd(id)) add(id)
  }
  // 兜底：上限互相冲突时放宽 limited（不放宽单种 cap）。
  guard = 0
  while (out.length < count && guard++ < count * 40) {
    const id = pool[guard % pool.length]
    if ((counts.get(id) ?? 0) < cap) add(id)
  }
  return out
}

/** 供分布模拟/裂缝复用的池子导出。 */
export function dungeonPools(dungeonId: string): { normal: string[]; elite: string[]; boss: string } {
  const kit = kitFor(dungeonId)
  return { normal: [...kit.normal], elite: [...kit.elitePool], boss: kit.boss }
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
  // 支援最多 2 只，避免回血链拖局；单种普通上限 3、精英上限 2，
  // 超额替换为同层级其他种类（挑战模式同样不刷满屏同一种）。
  let supports = 0
  const counts = new Map<string, number>()
  const capped = ids.map((id) => {
    let out = id
    if (kit.support.includes(out)) {
      supports++
      if (supports > 2) out = pick(rng, kit.normal)
    }
    const cap = getEnemy(out).elite ? 2 : 3
    if ((counts.get(out) ?? 0) >= cap) {
      const pool = getEnemy(out).elite ? kit.elitePool : kit.normal
      const alt = pool.find((x) => (counts.get(x) ?? 0) < (getEnemy(x).elite ? 2 : 3))
      if (alt) out = alt
    }
    counts.set(out, (counts.get(out) ?? 0) + 1)
    return out
  })
  return place(shuffle(rng, capped), rng, kind === 'ambush')
}

function bossPack(kit: Kit, hard: boolean, rng: Rng): SpawnPoint[] {
  // Boss 房小怪：普通 3 只，困难/深渊 5 只（含支援/远程混搭）。
  const fodder2 = shuffle(rng, kit.normal).slice(0, 2)
  const adds = hard
    ? [...fodder2, pick(rng, kit.ranged), pick(rng, kit.rush), pick(rng, kit.support)]
    : [...fodder2, pick(rng, kit.ranged)]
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
