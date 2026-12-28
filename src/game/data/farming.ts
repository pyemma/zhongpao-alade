import { DUNGEONS, getDungeon } from './dungeons'
import { getEnemy } from './enemies'
import {
  ANTON_GREED_COST,
  ANTON_GREED_PIECES,
  ANTON_WEAPON_COST,
  ANTON_WEAPONS,
  INFINITY_PIECES,
  INFINITY_SET_ID,
  INFINITY_VOID_PIECES,
  INFINITY_VOID_SET_ID,
  MYTHICS,
  infinityCraftCost,
  mythicCraftCost,
  type CraftCost,
} from './progression'
import { SETS } from './sets'
import { BOSS_RARITY_UPGRADES, MYTHIC_DUNGEON_AFFINITY, RARITY_TABLES, craftItem, dismantleYield } from './items'
import type { Rarity } from '../types'

export type DungeonMode = 'challenge' | 'farming'
export type FarmingRoute = 'gold' | 'materials' | 'elite'
export type CurrencyKey =
  | 'gold' | 'stones' | 'cubes' | 'shards' | 'cores'
  | 'ice' | 'ember' | 'void' | 'magic' | 'tickets'

export type Wallet = Record<CurrencyKey, number>

export const CURRENCY_KEYS: CurrencyKey[] = [
  'gold', 'stones', 'cubes', 'shards', 'cores', 'ice', 'ember', 'void', 'magic', 'tickets',
]

export const CURRENCY_LABEL: Record<CurrencyKey, string> = {
  gold: '金币',
  stones: '强化石',
  cubes: '净化结晶',
  shards: '神话碎片',
  cores: '无限核心',
  ice: '冰晶核心',
  ember: '熔火精华',
  void: '虚空残片',
  magic: '魔能石',
  tickets: '深渊门票',
}

export const CURRENCY_COLOR: Record<CurrencyKey, string> = {
  gold: '#ffd56a',
  stones: '#d8c49a',
  cubes: '#b7a6ff',
  shards: '#ff8a8a',
  cores: '#7dffd4',
  ice: '#9ad7ff',
  ember: '#ffb15a',
  void: '#c99aff',
  magic: '#ff7a3a',
  tickets: '#c99aff',
}

export function emptyWallet(): Wallet {
  return { gold: 0, stones: 0, cubes: 0, shards: 0, cores: 0, ice: 0, ember: 0, void: 0, magic: 0, tickets: 0 }
}

export function addWallet(a: Wallet, b: Partial<Wallet>, scale = 1): Wallet {
  const out = { ...a }
  for (const key of CURRENCY_KEYS) out[key] += (b[key] ?? 0) * scale
  return out
}

export function diffWallet(after: Wallet, before: Wallet): Wallet {
  const out = emptyWallet()
  for (const key of CURRENCY_KEYS) out[key] = after[key] - before[key]
  return out
}

export function walletFromCost(cost: CraftCost): Wallet {
  return {
    ...emptyWallet(),
    gold: cost.gold,
    stones: cost.stones,
    shards: cost.shards,
    cores: cost.cores,
    ice: cost.ice,
    ember: cost.ember,
    void: cost.void,
    magic: cost.magic,
  }
}

export function formatWallet(wallet: Partial<Wallet>, opts: { signed?: boolean; decimals?: number } = {}): string {
  const parts: string[] = []
  for (const key of CURRENCY_KEYS) {
    const value = wallet[key] ?? 0
    if (!value) continue
    const rounded = opts.decimals ? Number(value.toFixed(opts.decimals)) : Math.round(value)
    if (!rounded) continue
    const sign = opts.signed && rounded > 0 ? '+' : ''
    parts.push(`${CURRENCY_LABEL[key]} ${sign}${rounded}`)
  }
  return parts.join(' · ')
}

/** 主动保证一次深渊裂缝的门票消耗。搬砖材料路线期望约 1.35 张/局，约 3.7 局攒一次。 */
export const ABYSS_TICKET_COST = 5
/**
 * 全模式击杀材料保留率。旧口径挑战 100%、挑战裂缝 200%，而搬砖材料路线
 * 只有 14%/8%，导致熔火深渊挑战一局碎片期望 90.75、搬砖材料路线 8.14，
 * 制造周期与搬砖模式都被绕过。现统一按模式/路线保留：
 * - 材料路线最高，是重复刷碎片与特色材料的最高效路线；
 * - 挑战模式定位装备掉落/评级/通关挑战，材料接近但不高于材料路线；
 * - 精英路线怪更多但保留率最低，收益改走结晶/核心/门票；
 * - 裂缝不再翻倍，宝箱与翻牌提供确定性反馈。
 * 实际掉落逐单位保留，期望模型乘同一比例。
 */
export const FARMING_MATERIAL_SCALES: Record<FarmingRoute, number> = {
  gold: 0.08,
  materials: 0.12,
  elite: 0.05,
}
export const CHALLENGE_MATERIAL_SCALE = 0.06
export const FARMING_RIFT_MATERIAL_SCALE = 0.07
export const CHALLENGE_RIFT_MATERIAL_SCALE = 0.045
export function materialScale(mode: DungeonMode, route: FarmingRoute | null, inRift = false): number {
  if (inRift) return mode === 'farming' ? FARMING_RIFT_MATERIAL_SCALE : CHALLENGE_RIFT_MATERIAL_SCALE
  return mode === 'farming' && route ? FARMING_MATERIAL_SCALES[route] : CHALLENGE_MATERIAL_SCALE
}
/** 兼容旧调用名；新代码应传 mode，避免挑战模式误用搬砖比例。 */
export function farmingMaterialScale(route: FarmingRoute | null): number {
  return route ? FARMING_MATERIAL_SCALES[route] : CHALLENGE_MATERIAL_SCALE
}
export const FARMING_RIFT_CHANCE = [0.15, 0.25, 0.35]
export const CHALLENGE_RIFT_CHANCE = [0.3, 0.45, 0.6]

export const CLEAR_GOLD: Record<string, number> = { forest: 950, factory: 2100, frost: 2600, ember: 2200, anton: 9000 }
export const CLEAR_EXP: Record<string, number> = { forest: 190, factory: 430, frost: 540, ember: 660, anton: 1600 }

export const FARMING_ROUTES: { id: FarmingRoute; name: string; desc: string }[] = [
  { id: 'gold', name: '金币路线', desc: '击杀金币 +55%，通关与翻牌偏金币/强化石' },
  { id: 'materials', name: '材料路线', desc: '击杀材料保留率最高，通关与翻牌偏神话碎片 + 本图特色材料' },
  { id: 'elite', name: '精英路线', desc: '精英密度与词缀率更高、更危险，偏净化结晶/无限核心/门票' },
]

export function routeName(route: FarmingRoute): string {
  return FARMING_ROUTES.find((r) => r.id === route)?.name ?? route
}

/** 与 route.ts 的搬砖刷怪构成同源：3 个战斗房 + Boss 房。 */
export const FARMING_COMPOSITION: Record<FarmingRoute, { total: number; elites: number; normals: number; bosses: number }> = {
  gold: { total: 40, elites: 7, normals: 32, bosses: 1 },
  materials: { total: 40, elites: 7, normals: 32, bosses: 1 },
  elite: { total: 40, elites: 16, normals: 23, bosses: 1 },
}

/** 挑战模式的平均构成（4000 次路线模拟校准值），仅用于期望模型，不改变实际刷怪。 */
const CHALLENGE_COMPOSITION: Record<string, { total: number; elites: number; normals: number; bosses: number }[]> = {
  forest: [
    { total: 33, elites: 9.4, normals: 22.5, bosses: 1 },
    { total: 55.5, elites: 20.2, normals: 34.3, bosses: 1 },
    { total: 55.5, elites: 20.2, normals: 34.3, bosses: 1 },
  ],
  factory: [
    { total: 55.5, elites: 25, normals: 29.5, bosses: 1 },
    { total: 55.5, elites: 25, normals: 29.5, bosses: 1 },
    { total: 55.5, elites: 25, normals: 29.5, bosses: 1 },
  ],
  frost: [
    { total: 55.5, elites: 20.5, normals: 34, bosses: 1 },
    { total: 55.5, elites: 20.5, normals: 34, bosses: 1 },
    { total: 55.5, elites: 20.5, normals: 34, bosses: 1 },
  ],
  ember: [
    { total: 55.5, elites: 27, normals: 27.5, bosses: 1 },
    { total: 55.5, elites: 27, normals: 27.5, bosses: 1 },
    { total: 55.5, elites: 27, normals: 27.5, bosses: 1 },
  ],
}

function challengeComposition(dungeonId: string, luck: number) {
  const rows = CHALLENGE_COMPOSITION[dungeonId] ?? CHALLENGE_COMPOSITION.forest
  return rows[Math.max(0, Math.min(2, luck))]
}

/** 击杀材料掉率：game.ts 与期望模型共用同一组常量。 */
export const MATERIAL_DROP = {
  bossShards: (luck: number) => 4 + luck * 2,
  bossCoreChance: (luck: number) => Math.min(1, 0.35 + luck * 0.25),
  bossCoreExtraChance: (luck: number) => (luck >= 2 ? 0.5 : 0),
  eliteShardChance: (luck: number) => 0.55 + luck * 0.12,
  eliteShardExtraChance: (luck: number) => 0.35 + luck * 0.15,
  eliteCoreChance: (luck: number) => (luck >= 2 ? 0.06 : 0),
  normalShardChance: (luck: number) => 0.06 + luck * 0.03,
  bossThemed: (luck: number) => 3 + luck,
  eliteThemedChance: (luck: number) => 0.5 + luck * 0.1,
  eliteThemedExtraChance: 0.4,
  normalThemedChance: (luck: number) => 0.09 + luck * 0.02,
  bossVoid: 2,
  riftVoidChance: 0.3,
  riftBossVoid: 2,
  ticketBossChance: 0.2,
  ticketEliteChance: 0.02,
  ticketEliteRouteChance: 0.03,
  // 挑战精英数量远多于搬砖，若同概率会靠数量反超精英路线的门票定位。
  ticketChallengeBossChance: 0.1,
  ticketChallengeEliteChance: 0.008,
  ticketKillCap: 2,
}

export function themedKeyForDungeon(dungeonId: string): 'ice' | 'ember' | 'void' {
  return dungeonId === 'frost' ? 'ice' : dungeonId === 'ember' ? 'ember' : 'void'
}

export interface RewardBundle {
  wallet: Wallet
  coreChance: number
}

function bundle(wallet: Partial<Wallet>, coreChance = 0): RewardBundle {
  return { wallet: { ...emptyWallet(), ...wallet }, coreChance }
}

/** 搬砖路线通关包（确定性部分 + 核心概率），实际结算与期望模型共用。 */
export function routeClearBundle(dungeonId: string, luck: number, route: FarmingRoute): RewardBundle {
  const themed = themedKeyForDungeon(dungeonId)
  if (route === 'gold') return bundle({ gold: 700 + luck * 200, stones: 9 })
  if (route === 'materials') return bundle({ shards: 1, stones: 4, [themed]: 1, void: 1 })
  return bundle({ cubes: 2, stones: 4 }, 0.35)
}

export interface FlipCard {
  id: 'gold' | 'materials' | 'elite'
  title: string
  desc: string
  wallet: Wallet
  coreChance: number
}

/** 通关翻牌三选一。搬砖路线会强化对应牌；挑战模式为基础牌面。 */
export function flipCards(dungeonId: string, luck: number, route: FarmingRoute | null): FlipCard[] {
  const themed = themedKeyForDungeon(dungeonId)
  const goldWallet: Partial<Wallet> = { gold: 900 + luck * 250, stones: 7 }
  const materialWallet: Partial<Wallet> = { shards: 2, [themed]: 2, void: 1 }
  const eliteWallet: Partial<Wallet> = { cubes: 2, tickets: 1 }
  // 挑战模式翻牌是基础牌面，核心概率低于搬砖精英路线，避免靠翻牌反超核心定位。
  let eliteCoreChance = route ? 0.35 : 0.25
  if (route === 'gold') {
    goldWallet.gold = (goldWallet.gold ?? 0) + 700
    goldWallet.stones = (goldWallet.stones ?? 0) + 5
  } else if (route === 'materials') {
    materialWallet[themed] = (materialWallet[themed] ?? 0) + 1
  } else if (route === 'elite') {
    eliteWallet.cubes = (eliteWallet.cubes ?? 0) + 1
    eliteCoreChance = 0.5
  }
  const make = (id: FlipCard['id'], title: string, wallet: Partial<Wallet>, coreChance = 0): FlipCard => {
    const full = { ...emptyWallet(), ...wallet }
    const chanceText = coreChance ? ` · ${Math.round(coreChance * 100)}% 无限核心 +1` : ''
    return { id, title, desc: `${formatWallet(full)}${chanceText}`, wallet: full, coreChance }
  }
  return [
    make('gold', '金币强化牌', goldWallet),
    make('materials', '材料牌', materialWallet),
    make('elite', '精英牌', eliteWallet, eliteCoreChance),
  ]
}

export function primaryFlipCard(dungeonId: string, luck: number, route: FarmingRoute | null): FlipCard {
  const cards = flipCards(dungeonId, luck, route)
  if (route === 'gold') return cards[0]
  if (route === 'elite') return cards[2]
  return cards[1]
}

/** 裂缝宝箱：主动门票与随机裂缝共用，数值克制以便摊销后仍符合总节奏。 */
export function riftChest(dungeonId: string, luck: number): RewardBundle {
  void dungeonId
  return bundle(
    { gold: 600 + luck * 200, shards: 2, void: 2 + luck },
    [0.2, 0.32, 0.45][Math.max(0, Math.min(2, luck))],
  )
}

// ---------------------------------------------------------------------------
// 击杀金币：只用怪物基础 HP 的平方根做小幅差异，绝不使用缩放后的 maxHp。
// 旧公式 (14 + maxHp*0.012) 在怪物 HP×10、难度/房间/四池倍率叠加后，
// 单只精英可掉数千金币，一局材料路线 4.5 万+、挑战模式十余万，商人与
// 制造/强化价格全部失真。新公式由 game.ts 实际结算与期望模型共用。
// ---------------------------------------------------------------------------

export interface KillGoldEnemy {
  id: string
  hp: number
  elite?: boolean
  boss?: boolean
}

export interface KillGoldContext {
  dungeonId: string
  luck: number
  mode: DungeonMode
  route: FarmingRoute | null
  inRift?: boolean
}

const KILL_GOLD_BASE_PER_NORMAL: Record<string, number> = {
  forest: 42,
  factory: 58,
  frost: 66,
  ember: 74,
  anton: 92,
}
const KILL_GOLD_ELITE_MUL = 2.6

function killGoldMultipliers(ctx: KillGoldContext): number {
  const diffMul = [0.8, 1, 1.18][Math.max(0, Math.min(2, ctx.luck))]
  // 挑战模式房间与怪物更多、单局更长：单只金币打折，避免成为更优纯金币路线。
  const modeMul = ctx.dungeonId === 'anton' ? 1 : ctx.mode === 'farming' ? 1 : 0.58
  const routeMul = ctx.mode === 'farming'
    ? ctx.route === 'gold' ? 1.55 : ctx.route === 'elite' ? 0.82 : 1
    : 1
  const riftMul = ctx.inRift ? (ctx.mode === 'farming' ? 0.55 : 0.7) : 1
  return diffMul * modeMul * routeMul * riftMul
}

export function killGoldForEnemy(enemy: KillGoldEnemy, ctx: KillGoldContext): number {
  if (enemy.boss || enemy.id === 'anton_orb') return 0
  const base = KILL_GOLD_BASE_PER_NORMAL[ctx.dungeonId] ?? 50
  const referenceHp = enemy.elite ? 2400 : 550
  const variation = Math.max(0.75, Math.min(1.35, Math.sqrt(enemy.hp / referenceHp)))
  const tierMul = enemy.elite ? KILL_GOLD_ELITE_MUL : 1
  return Math.round(base * tierMul * variation * killGoldMultipliers(ctx))
}

/**
 * 期望模型用的平均 variation（4000 次路线模拟校准）：挑战模式精英池含支援怪，
 * 平均基础 HP 低于搬砖精英池；裂缝精英池又是另一组。实际结算逐只走
 * killGoldForEnemy，这里只把同一公式按构成取期望。
 */
const KILL_GOLD_AVG_FACTOR: Record<string, {
  normal: number
  farmingElite: number
  challengeElite: number
  riftNormal: number
  riftElite: number
}> = {
  // 怪物种类 v1 后按新池重算（art-review/monster-variety/goldavg.ts）。
  forest: { normal: 0.956, farmingElite: 0.855, challengeElite: 0.794, riftNormal: 0.956, riftElite: 0.854 },
  factory: { normal: 0.964, farmingElite: 0.834, challengeElite: 0.79, riftNormal: 0.956, riftElite: 0.832 },
  frost: { normal: 1.078, farmingElite: 0.965, challengeElite: 0.889, riftNormal: 1.078, riftElite: 0.96 },
  ember: { normal: 1.001, farmingElite: 1.006, challengeElite: 0.941, riftNormal: 1.001, riftElite: 1.007 },
}

function expectedKillGold(
  dungeonId: string,
  luck: number,
  mode: DungeonMode,
  route: FarmingRoute | null,
  counts: { elites: number; normals: number },
  inRift = false,
): number {
  const base = KILL_GOLD_BASE_PER_NORMAL[dungeonId] ?? 50
  const avg = KILL_GOLD_AVG_FACTOR[dungeonId] ?? KILL_GOLD_AVG_FACTOR.forest
  const normalFactor = inRift ? avg.riftNormal : avg.normal
  const eliteFactor = inRift ? avg.riftElite : mode === 'farming' ? avg.farmingElite : avg.challengeElite
  const weighted = counts.normals * normalFactor + counts.elites * KILL_GOLD_ELITE_MUL * eliteFactor
  return base * weighted * killGoldMultipliers({ dungeonId, luck, mode, route, inRift })
}

/** 安图恩击杀金币期望：初始刷怪 + 机制召唤估算，逐只走同一公式。 */
function expectedAntonKillGold(luck: number): number {
  const spawns: [string, number][] = [
    ['anton_creef', 1.5], // 本体 + 玛特伽打字召唤期望
    ['anton_pillar', 3],
    ['anton_turtle', 1],
    ['anton_zombie', 8], // 初始 6 + 擎天补怪期望
    ['anton_imp', 6],
    ['anton_gunner', 4],
  ]
  return spawns.reduce((sum, [id, count]) => {
    const def = getEnemy(id)
    return sum + count * killGoldForEnemy(def, { dungeonId: 'anton', luck, mode: 'challenge', route: null })
  }, 0)
}

function expectedKillMaterials(
  dungeonId: string,
  luck: number,
  counts: { elites: number; normals: number; bosses: number },
  scale: number,
): Wallet {
  const out = emptyWallet()
  const bossCore = MATERIAL_DROP.bossCoreChance(luck) * (1 + MATERIAL_DROP.bossCoreExtraChance(luck))
  const eliteShards = MATERIAL_DROP.eliteShardChance(luck) * (1 + MATERIAL_DROP.eliteShardExtraChance(luck))
  out.shards = counts.bosses * MATERIAL_DROP.bossShards(luck)
    + counts.elites * eliteShards
    + counts.normals * MATERIAL_DROP.normalShardChance(luck)
  out.cores = counts.bosses * bossCore + counts.elites * MATERIAL_DROP.eliteCoreChance(luck)
  if (dungeonId === 'frost' || dungeonId === 'ember') {
    const themed = themedKeyForDungeon(dungeonId)
    out[themed] = counts.bosses * MATERIAL_DROP.bossThemed(luck)
      + counts.elites * MATERIAL_DROP.eliteThemedChance(luck) * (1 + MATERIAL_DROP.eliteThemedExtraChance)
      + counts.normals * MATERIAL_DROP.normalThemedChance(luck)
    out.void += counts.bosses * MATERIAL_DROP.bossVoid
  }
  for (const key of CURRENCY_KEYS) out[key] *= scale
  return out
}

function expectedRiftYield(
  dungeonId: string,
  luck: number,
  mode: DungeonMode,
  route: FarmingRoute | null,
): Wallet {
  const riftLuck = luck + 1
  const scale = materialScale(mode, route, true)
  const kills = expectedKillMaterials(dungeonId, riftLuck, { elites: 10, normals: 8, bosses: 1 }, scale)
  // 裂缝内每只怪概率掉虚空残片、影子 Boss 额外掉落；与 game.ts 同源，
  // 挑战与搬砖都按裂缝保留率结算，不再翻倍。
  kills.void += 19 * MATERIAL_DROP.riftVoidChance * scale
    + MATERIAL_DROP.riftBossVoid * scale
  // 裂缝击杀金币：18 只非 Boss（期望 9.9 精英 + 8.1 普通），影子 Boss 不掉金币。
  kills.gold += expectedKillGold(dungeonId, luck, mode, route, { elites: 9.9, normals: 8.1 }, true)
  const chest = riftChest(dungeonId, luck)
  return addWallet(addWallet(kills, chest.wallet), { cores: chest.coreChance })
}

export type DismantleScope = 'none' | 'low' | 'all'

/** 装备掉落概率：game.ts 实际掉落与分解期望模型共用。 */
export function itemDropChance(mode: DungeonMode, route: FarmingRoute | null, elite: boolean, boss: boolean): number {
  const base = boss ? 1 : elite ? 0.5 : 0.32
  const mul = mode !== 'farming' ? 1
    : route === 'gold' ? 1.12
      : route === 'elite' && elite && !boss ? 1.18
        : 1
  return Math.min(1, base * mul)
}

const RARITY_ORDER: Rarity[] = ['common', 'advanced', 'rare', 'unique', 'epic', 'mythic', 'infinite']

function rarityDistribution(luck: number, boss: boolean): Record<Rarity, number> {
  const table = RARITY_TABLES[Math.max(0, Math.min(2, luck))]
  const dist = Object.fromEntries(RARITY_ORDER.map((r) => [r, 0])) as Record<Rarity, number>
  RARITY_ORDER.slice(0, 5).forEach((r, i) => { dist[r] = table[i] })
  if (boss) {
    dist.rare += dist.common + dist.advanced
    dist.common = 0
    dist.advanced = 0
    for (const [rarity, chance] of [
      ['epic', BOSS_RARITY_UPGRADES.epic(luck)],
      ['mythic', BOSS_RARITY_UPGRADES.mythic(luck)],
      ['infinite', BOSS_RARITY_UPGRADES.infinite(luck)],
    ] as [Rarity, number][]) {
      for (const r of RARITY_ORDER) dist[r] *= 1 - chance
      dist[rarity] += chance
    }
  }
  return dist
}

/** 神话分解特色材料期望：按地下城倾向权重与 MYTHICS 池计算（职业武器过滤影响极小）。 */
function mythicDismantleThemed(dungeonId: string): Partial<Wallet> {
  const fav = MYTHIC_DUNGEON_AFFINITY[dungeonId] ?? []
  let totalWeight = 0
  const out = { ice: 0, ember: 0, void: 0 }
  for (const def of MYTHICS) {
    const weight = fav.includes(def.special) ? 4 : 1
    totalWeight += weight
    const y = dismantleYield(craftItem({ slot: def.slot, rarity: 'mythic', level: 25, special: def.special }))
    out.ice += weight * y.ice
    out.ember += weight * y.ember
    out.void += weight * y.void
  }
  out.ice /= totalWeight
  out.ember /= totalWeight
  out.void /= totalWeight
  return out
}

function dismantlePerItem(dungeonId: string, luck: number, boss: boolean, scope: DismantleScope, level: number): Wallet {
  const out = emptyWallet()
  if (scope === 'none') return out
  const dist = rarityDistribution(luck, boss)
  const mythicThemed = mythicDismantleThemed(dungeonId)
  const voidSetChance = dungeonId === 'frost' || dungeonId === 'ember' ? 0.65 : 0.15
  for (const rarity of RARITY_ORDER) {
    if (scope === 'low' && !['common', 'advanced', 'rare'].includes(rarity)) continue
    const p = dist[rarity]
    if (!p) continue
    const y = dismantleYield(craftItem({ slot: 'weapon', rarity, level }))
    out.gold += p * y.gold
    out.stones += p * y.stones
    out.cubes += p * y.cubes
    out.shards += p * y.shards
    // 史诗掉落中约 42.5% 为史诗防具套件（5/10 防具栏 × 85% 套件转化），
    // 只有套件分解给碎片；通用史诗在 dismantleYield 中碎片为 0。
    if (rarity === 'epic') out.shards += p * 0.425
    out.cores += p * y.cores
    if (rarity === 'mythic') {
      out.ice += p * (mythicThemed.ice ?? 0)
      out.ember += p * (mythicThemed.ember ?? 0)
      out.void += p * (mythicThemed.void ?? 0)
    }
    if (rarity === 'infinite') {
      out.void += p * voidSetChance * 2
      out.ice += p * (1 - voidSetChance)
      out.ember += p * (1 - voidSetChance)
    }
  }
  return out
}

/**
 * 单局装备分解期望。low = 只分解白/蓝/紫（合理搬砖口径，目标预计默认含）；
 * all = 连粉/史诗/神话/无限全分解（模拟另报，校准不能靠排除分解掩盖）。
 * 含击杀掉装、通关装备、裂缝掉装摊销；品级表、Boss 升品、分解表与实际同源。
 */
export function expectedDismantleYield(
  dungeonId: string,
  luck: number,
  mode: DungeonMode,
  route: FarmingRoute | null,
  riftFrequency: number,
  scope: DismantleScope = 'low',
  level = 25,
): Wallet {
  if (scope === 'none') return emptyWallet()
  const counts = dungeonId === 'anton'
    ? { normals: 14, elites: 8, bosses: 7 }
    : mode === 'farming' && route
      ? FARMING_COMPOSITION[route]
      : challengeComposition(dungeonId, luck)
  const nonBoss = dismantlePerItem(dungeonId, luck, false, scope, level)
  const boss = dismantlePerItem(dungeonId, luck, true, scope, level)
  let out = emptyWallet()
  const killItems = counts.normals * itemDropChance(mode, route, false, false)
    + counts.elites * itemDropChance(mode, route, true, false)
  out = addWallet(out, nonBoss, killItems)
  out = addWallet(out, boss, counts.bosses * itemDropChance(mode, route, false, true))
  // 通关装备：2 件 Boss 品级 + 第 3 件（luck>=1 为 Boss 品级，否则 45% 普通品级）。
  out = addWallet(out, boss, luck >= 1 ? 3 : 2)
  if (luck < 1) out = addWallet(out, nonBoss, 0.45)
  if (riftFrequency > 0 && dungeonId !== 'anton') {
    const riftNonBoss = dismantlePerItem(dungeonId, luck + 1, false, scope, level)
    const riftBoss = dismantlePerItem(dungeonId, luck + 1, true, scope, level)
    const riftKillItems = 8.1 * itemDropChance(mode, route, false, false)
      + 9.9 * itemDropChance(mode, route, true, false)
    out = addWallet(out, riftNonBoss, riftKillItems * riftFrequency)
    out = addWallet(out, riftBoss, itemDropChance(mode, route, false, true) * riftFrequency)
  }
  return out
}

export interface RunPlan {
  dungeonId: string
  dungeonName: string
  diffId: string
  diffName: string
  luck: number
  mode: DungeonMode
  route: FarmingRoute | null
  /** 期望口径下通关翻牌选哪张；目标推荐会把翻牌选择一并优化并明示。 */
  flipId: FlipCard['id'] | null
  flipTitle: string | null
  yield: Wallet
  riftFrequency: number
  /** 毛门票产出（未扣保证裂缝消耗）；yield.tickets 为净变化。 */
  grossTickets: number
  dismantleScope: DismantleScope
  dismantleYield: Wallet
}

/**
 * 单局期望产出。口径：通关一局、翻牌选 flipId（默认路线主牌）、门票攒够
 * 主动开裂缝，随机裂缝按概率摊销；默认含低品级装备分解（low），模拟可切
 * all 全分解或 none 不分解。含击杀、裂缝、通关包、翻牌与分解，通关评级
 * 按 A（×1.12）估算。挑战与搬砖共用同一材料保留率/分解模型。
 */
export function expectedRunYield(
  dungeonId: string,
  diffId: string,
  mode: DungeonMode,
  route: FarmingRoute | null,
  flipId?: FlipCard['id'],
  dismantleScope: DismantleScope = 'low',
  level = 25,
): RunPlan {
  const dungeon = getDungeon(dungeonId)
  const diff = dungeon.difficulties.find((d) => d.id === diffId) ?? dungeon.difficulties[0]
  const luck = diff.luck
  const clearGold = (CLEAR_GOLD[dungeonId] ?? CLEAR_GOLD.forest)
    * (diff.id === 'abyss' ? 1.35 : diff.id === 'hard' ? 1.15 : 1) * 1.12
  if (dungeonId === 'anton') {
    // 安图恩保持原稀缺性：攻坚期望魔能石 1.87/局、灭杀 2.87/局（掉落+通关宝箱）。
    const magic = diff.id === 'abyss' ? 2.87 : 1.87
    const dismantle = expectedDismantleYield(dungeonId, luck, 'challenge', null, 0, dismantleScope, level)
    // 安图恩全分解时直掉荒古/贪食分解返魔能石只在模拟 all 口径另报，
    // 目标预计默认 low 口径不靠分解毕业装加速。
    const baseYield = addWallet({ ...emptyWallet(), gold: expectedAntonKillGold(luck) + clearGold, magic }, dismantle)
    return {
      dungeonId,
      dungeonName: dungeon.name,
      diffId: diff.id,
      diffName: diff.name,
      luck,
      mode: 'challenge',
      route: null,
      flipId: null,
      flipTitle: null,
      yield: baseYield,
      riftFrequency: 0,
      grossTickets: 0,
      dismantleScope,
      dismantleYield: dismantle,
    }
  }

  const farming = mode === 'farming'
  const counts = farming && route ? FARMING_COMPOSITION[route] : challengeComposition(dungeonId, luck)
  let out = expectedKillMaterials(
    dungeonId,
    luck,
    counts,
    materialScale(mode, route),
  )
  out.gold += expectedKillGold(dungeonId, luck, mode, route, counts)
  out.gold += clearGold

  if (farming && route) {
    const clear = routeClearBundle(dungeonId, luck, route)
    out = addWallet(out, clear.wallet)
    out.cores += clear.coreChance
  }

  const cards = flipCards(dungeonId, luck, farming ? route : null)
  const flip = (flipId ? cards.find((c) => c.id === flipId) : undefined)
    ?? primaryFlipCard(dungeonId, luck, farming ? route : null)
  out = addWallet(out, flip.wallet)
  out.cores += flip.coreChance

  // 门票：通关保底 1 张 + 精英/Boss 概率掉落（击杀上限 2 张，期望远低于上限）。
  // 挑战精英数量多，单只门票概率更低，避免靠数量反超精英路线。
  const ticketEliteChance = !farming
    ? MATERIAL_DROP.ticketChallengeEliteChance
    : route === 'elite'
      ? MATERIAL_DROP.ticketEliteRouteChance
      : MATERIAL_DROP.ticketEliteChance
  const ticketBossChance = farming ? MATERIAL_DROP.ticketBossChance : MATERIAL_DROP.ticketChallengeBossChance
  const grossTickets = 1 + counts.elites * ticketEliteChance + counts.bosses * ticketBossChance + flip.wallet.tickets
  out.tickets += grossTickets - flip.wallet.tickets // flip 门票已在上方入账

  // 裂缝摊销：门票攒够主动保证，其余局数保留随机裂缝概率。
  const guaranteedFreq = Math.min(1, grossTickets / ABYSS_TICKET_COST)
  const randomChance = (farming ? FARMING_RIFT_CHANCE : CHALLENGE_RIFT_CHANCE)[Math.max(0, Math.min(2, luck))]
  const riftFrequency = guaranteedFreq + (1 - guaranteedFreq) * randomChance
  out = addWallet(out, expectedRiftYield(dungeonId, luck, mode, route), riftFrequency)
  out.tickets -= guaranteedFreq * ABYSS_TICKET_COST
  const dismantle = expectedDismantleYield(dungeonId, luck, mode, route, riftFrequency, dismantleScope, level)
  out = addWallet(out, dismantle)

  return {
    dungeonId,
    dungeonName: dungeon.name,
    diffId: diff.id,
    diffName: diff.name,
    luck,
    mode,
    route: farming ? route : null,
    flipId: flip.id,
    flipTitle: flip.title,
    yield: out,
    riftFrequency,
    grossTickets,
    dismantleScope,
    dismantleYield: dismantle,
  }
}

// ---------------------------------------------------------------------------
// 材料兑换商人：全部单向折价，无正收益环；魔能石不可兑换/购买。
// ---------------------------------------------------------------------------

export interface ExchangeOffer {
  id: string
  name: string
  cost: Partial<Wallet>
  gain: Partial<Wallet>
  note: string
}

const THEMED: ('ice' | 'ember' | 'void')[] = ['ice', 'ember', 'void']

export const EXCHANGE_OFFERS: ExchangeOffer[] = [
  ...THEMED.flatMap((from) => THEMED.filter((to) => to !== from).map((to) => ({
    id: `themed-${from}-${to}`,
    name: `${CURRENCY_LABEL[from]}换${CURRENCY_LABEL[to]}`,
    cost: { [from]: 3 },
    gain: { [to]: 1 },
    note: '特色材料 3 换 1，折价互换',
  }))),
  { id: 'shards-core', name: '神话碎片换无限核心', cost: { shards: 14 }, gain: { cores: 1 }, note: '14 碎片换 1 核心（折价补缺口，精英路线仍是核心主来源）' },
  { id: 'core-shards', name: '无限核心换神话碎片', cost: { cores: 1 }, gain: { shards: 2 }, note: '1 核心换 2 碎片（折价，往返必亏）' },
  { id: 'gold-stone', name: '购买强化石', cost: { gold: 3000 }, gain: { stones: 1 }, note: '金币单向购买，不可回收' },
  { id: 'gold-cube', name: '购买净化结晶', cost: { gold: 15000 }, gain: { cubes: 1 }, note: '金币单向购买，不可回收' },
]

export function canExchange(wallet: Wallet, offer: ExchangeOffer, times = 1): boolean {
  if (!Number.isInteger(times) || times <= 0) return false
  return CURRENCY_KEYS.every((key) => wallet[key] >= (offer.cost[key] ?? 0) * times)
}

export function applyExchange(wallet: Wallet, offer: ExchangeOffer, times = 1): Wallet | null {
  if (!canExchange(wallet, offer, times)) return null
  const out = { ...wallet }
  for (const key of CURRENCY_KEYS) {
    out[key] -= (offer.cost[key] ?? 0) * times
    out[key] += (offer.gain[key] ?? 0) * times
    if (out[key] < 0) return null
  }
  return out
}

// ---------------------------------------------------------------------------
// 目标装备追踪
// ---------------------------------------------------------------------------

export type TargetKind = 'mythic' | 'infinity' | 'epic' | 'anton-weapon' | 'anton-greed'

export interface TargetDef {
  id: string
  kind: TargetKind
  name: string
  icon: string
  slot: string
  classId?: string
  cost: Wallet
  anton: boolean
}

export const EPIC_CRAFT_COST: CraftCost = { shards: 30, cores: 0, stones: 25, gold: 8000, ice: 0, ember: 0, void: 0, magic: 0 }

export function mythicTargetId(name: string): string { return `mythic:${name}` }
export function infinityTargetId(setId: string, slot: string): string { return `infinity:${setId}:${slot}` }
export function epicTargetId(setId: string, slot: string): string { return `epic:${setId}:${slot}` }
export function antonWeaponTargetId(classId: string): string { return `anton-weapon:${classId}` }
export function antonGreedTargetId(slot: string): string { return `anton-greed:${slot}` }

export function resolveTarget(id: string | null | undefined): TargetDef | null {
  if (!id) return null
  const [kind, a, b] = id.split(':')
  if (kind === 'mythic') {
    const def = MYTHICS.find((m) => m.name === a)
    if (!def) return null
    return { id, kind, name: def.name, icon: def.icon, slot: def.slot, classId: def.classId, cost: walletFromCost(mythicCraftCost(def)), anton: false }
  }
  if (kind === 'infinity') {
    const pieces = a === INFINITY_VOID_SET_ID ? INFINITY_VOID_PIECES : INFINITY_PIECES
    const piece = pieces.find((p) => p.slot === b)
    if (!piece) return null
    return {
      id, kind, name: piece.name, icon: piece.icon, slot: piece.slot,
      cost: walletFromCost(infinityCraftCost({ setId: a === INFINITY_VOID_SET_ID ? INFINITY_VOID_SET_ID : INFINITY_SET_ID })),
      anton: false,
    }
  }
  if (kind === 'epic') {
    const set = SETS.find((s) => s.id === a && s.epic)
    const piece = set?.pieces.find((p) => p.slot === b)
    if (!set || !piece) return null
    return {
      id, kind, name: piece.name, icon: `set-${set.id.replace(/_/g, '-')}-${piece.slot}`,
      slot: piece.slot, classId: set.classId, cost: walletFromCost(EPIC_CRAFT_COST), anton: false,
    }
  }
  if (kind === 'anton-weapon') {
    const def = ANTON_WEAPONS.find((w) => w.classId === a)
    if (!def) return null
    return { id, kind, name: def.name, icon: def.icon, slot: 'weapon', classId: def.classId, cost: walletFromCost(ANTON_WEAPON_COST), anton: true }
  }
  if (kind === 'anton-greed') {
    const piece = ANTON_GREED_PIECES.find((p) => p.slot === a)
    if (!piece) return null
    return { id, kind, name: piece.name, icon: piece.icon, slot: piece.slot, cost: walletFromCost(ANTON_GREED_COST), anton: true }
  }
  return null
}

export function targetProgress(cost: Wallet, wallet: Wallet): number {
  let need = 0
  let have = 0
  for (const key of CURRENCY_KEYS) {
    if (cost[key] <= 0) continue
    need += 1
    have += Math.min(1, wallet[key] / cost[key])
  }
  return need ? have / need : 1
}

export function targetMissing(cost: Wallet, wallet: Wallet): Wallet {
  const out = emptyWallet()
  for (const key of CURRENCY_KEYS) out[key] = Math.max(0, cost[key] - wallet[key])
  return out
}

export function canAffordCost(cost: Wallet, wallet: Wallet): boolean {
  return CURRENCY_KEYS.every((key) => wallet[key] >= cost[key])
}

/** 模拟兑换商人：只动用超出目标需求的盈余，绝不把目标材料换走。 */
function simulateExchanges(cost: Wallet, wallet: Wallet): Wallet {
  let out = { ...wallet }
  let changed = true
  let guard = 0
  while (changed && guard++ < 200) {
    changed = false
    for (const offer of EXCHANGE_OFFERS) {
      const gainKey = CURRENCY_KEYS.find((key) => (offer.gain[key] ?? 0) > 0)
      if (!gainKey || out[gainKey] >= cost[gainKey]) continue
      // 成本只能来自盈余（金币购买时保留目标所需金币）。
      const surplusOk = CURRENCY_KEYS.every((key) => {
        const spend = offer.cost[key] ?? 0
        return !spend || out[key] - spend >= cost[key] || key === 'gold' && out[key] - spend >= cost[key]
      })
      if (!surplusOk) continue
      const next = applyExchange(out, offer)
      if (next) {
        out = next
        changed = true
      }
    }
  }
  return out
}

export interface TargetPlan {
  runs: number
  recommendation: RunPlan | null
  note: string
  /** 为什么推荐这条路线/翻牌，与期望模型同源，目标卡直接展示。 */
  reason: string
}

function candidatePlans(target: TargetDef, level: number, dismantleScope: DismantleScope = 'low'): RunPlan[] {
  if (target.anton) {
    // 以攻坚为基准估算（贪食约 10 局、荒古约 25 局）；灭杀更快但更难。
    return [expectedRunYield('anton', 'hard', 'challenge', null, undefined, dismantleScope, level)]
  }
  const plans: RunPlan[] = []
  for (const dungeon of DUNGEONS) {
    if (dungeon.id === 'anton') continue
    if (dungeon.unlockLevel && level < dungeon.unlockLevel) continue
    // 同时比较挑战与搬砖三路线、翻牌三选一：若挑战实际更快，推荐必须
    // 明示挑战，不能只在搬砖里选最优而隐藏全模式最优策略。
    const diff = dungeon.difficulties[dungeon.difficulties.length - 1]
    for (const flipId of ['gold', 'materials', 'elite'] as FlipCard['id'][]) {
      plans.push(expectedRunYield(dungeon.id, diff.id, 'challenge', null, flipId, dismantleScope, level))
    }
    for (const route of ['gold', 'materials', 'elite'] as FarmingRoute[]) {
      for (const flipId of ['gold', 'materials', 'elite'] as FlipCard['id'][]) {
        plans.push(expectedRunYield(dungeon.id, diff.id, 'farming', route, flipId, dismantleScope, level))
      }
    }
  }
  return plans
}

function recommendationReason(target: TargetDef, plan: RunPlan): string {
  if (target.anton) return '魔能石只能在安图恩攻坚战获得，按攻坚期望估算，灭杀更快'
  const flipText = plan.flipTitle ? `翻${plan.flipTitle}` : ''
  const flipReason = plan.flipId === 'materials'
    ? '补神话碎片与本图特色材料'
    : plan.flipId === 'elite'
      ? '补门票与无限核心（核心可折碎片，门票加快裂缝）'
      : '补金币与强化石'
  if (plan.route === 'materials') {
    return `材料路线击杀材料保留率最高，${flipText}${flipReason}`
  }
  if (plan.route === 'elite') {
    const coreText = target.cost.cores > 0
      ? '精英路线偏无限核心/净化结晶/门票'
      : '精英路线靠门票裂缝与无限核心折碎片补缺口'
    return `${coreText}，${flipText}${flipReason}`
  }
  if (plan.route === 'gold') {
    return `金币路线偏金币/强化石，盈余金币可向商人买强化石补缺口，${flipText}${flipReason}`
  }
  if (plan.mode === 'challenge') {
    return `挑战模式装备掉落与评级收益更高，${flipText}${flipReason}`
  }
  return '按重复刷推荐路线估算，含低品级分解期望'
}

/**
 * 预计局数：用与实际结算同源的期望产出逐局模拟。推荐按「重复刷同一
 * 地下城/难度/模式/路线 + 同一翻牌选择」评估（允许兑换商人用盈余补缺口），
 * 避免推荐第一局最优但后续必须换路线、玩家照着刷却达不到预计局数。
 * 默认含低品级分解（all 为全分解模拟口径）。同局数时先比一局后的目标
 * 进度，再轻微偏好材料路线，避免精英路线靠核心折碎片以微小差距抢推荐。
 */
export function estimateTargetPlan(
  target: TargetDef,
  wallet: Wallet,
  level: number,
  dismantleScope: DismantleScope = 'low',
): TargetPlan {
  const plans = candidatePlans(target, level, dismantleScope)
  const start = simulateExchanges(target.cost, { ...wallet })
  if (canAffordCost(target.cost, start)) {
    const recommendation = plans[0] ?? null
    return {
      runs: 0,
      recommendation,
      note: '材料已齐',
      reason: recommendation ? recommendationReason(target, recommendation) : '',
    }
  }
  let best: { plan: RunPlan; runs: number; effectiveRuns: number; score: number } | null = null
  for (const plan of plans) {
    let sim = { ...start }
    let runs = 200
    let effectiveRuns = 200
    for (let run = 1; run <= 200; run++) {
      const before = sim
      sim = simulateExchanges(target.cost, addWallet(sim, plan.yield))
      if (canAffordCost(target.cost, sim)) {
        runs = run
        // 分数局数：最后一局实际需要的比例，避免金币/强化石等易饱和材料
        // 在平均进度里掩盖碎片/核心瓶颈，导致同局数推荐实际更慢的模式。
        let fraction = 0
        for (const key of CURRENCY_KEYS) {
          const missing = target.cost[key] - before[key]
          if (missing > 0 && plan.yield[key] > 0) fraction = Math.max(fraction, missing / plan.yield[key])
        }
        effectiveRuns = run - 1 + Math.min(1, Math.max(0.05, fraction || 1))
        break
      }
    }
    const afterOne = simulateExchanges(target.cost, addWallet(start, plan.yield))
    const progress = targetProgress(target.cost, afterOne)
    const routePenalty = plan.mode === 'challenge' ? 0.003 : plan.route === 'elite' ? 0.002 : plan.route === 'gold' ? 0.004 : 0
    // 同分时偏好直接产出目标特色材料的地图，避免缺熔火却推荐靠兑换补的工厂。
    const themed = themedKeyForDungeon(plan.dungeonId)
    const themedBonus = target.cost[themed] > wallet[themed] ? 0.0015 : 0
    const score = progress - routePenalty + themedBonus
    if (!best
      || runs < best.runs
      || (runs === best.runs && effectiveRuns < best.effectiveRuns - 0.02)
      || (runs === best.runs && Math.abs(effectiveRuns - best.effectiveRuns) <= 0.02 && score > best.score)) {
      best = { plan, runs, effectiveRuns, score }
    }
  }
  if (!best) return { runs: 200, recommendation: null, note: '暂无可推荐地下城', reason: '' }
  return {
    runs: best.runs,
    recommendation: best.plan,
    note: target.anton
      ? '按安图恩攻坚期望估算，灭杀更快'
      : dismantleScope === 'all'
        ? '按全模式最优路线与全分解期望估算'
        : '按全模式最优路线、翻牌与低品级分解期望估算',
    reason: recommendationReason(target, best.plan),
  }
}
