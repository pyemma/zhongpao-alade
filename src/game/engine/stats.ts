import { clamp } from '../consts'
import { getClass } from '../data/classes'
import { SYNERGY_PER_LV, milestoneDmg, skillDamageMul } from '../data/progression'
import { BLOOD, HOLY, NEN, SKILLS, TUNE } from '../data/skills'
import { itemStats } from '../data/items'
import { SET_NUM } from '../data/sets'
import type { Element, EquipSlot, Item, SpecialId, StatBlock } from '../types'

export interface Mods {
  gatlingMul: number
  heavySkill: number
  shockBonus: number
  quantumCd: number
  quantumRadius: number
  burnMul: number
  flameFreeMove: boolean
  burnSpread: boolean
  bloodMul: number
  bloodDrain: number
  frenzyDur: number
  dualBasicMul: number
  healMul: number
  guardMul: number
  holyMul: number
  judgmentPillar: boolean
  tigerMul: number
  tigerReach: number
  tigerFinisherBlast: boolean
  orbitMul: number
  orbitRadius: number
  nenHeavyMul: number
  bladeCrit: number
  infinity: boolean
  infinityVoid: boolean
  infinityCount: number
  infinityVoidCount: number
  /** 永恒套全部伤害倍率（5 件 1.15 / 7 件 1.3）。 */
  infinityDmg: number
  /** 虚空套全部伤害倍率（5 件 1.08 / 7 件 1.15）。 */
  voidDmg: number
  affixes: Set<SpecialId>
  /** DNF 式史诗防具套件数与阶梯（每职业一套 5 件）。 */
  epicNen: number
  epicLauncher: number
  epicPriest: number
  epicBerserker: number
  /** 史诗套 5 件全部伤害倍率（1.1），与无限套倍率叠乘但强度在其下。 */
  epicDmg: number
  /** 安图恩贪食套件数与全部伤害倍率（3 件 1.12 / 5 件 1.22）。 */
  antonCount: number
  antonDmg: number
  /**
   * 等级里程碑全部伤害倍率（Lv20 1.05 / Lv25 1.10 / Lv30 1.15）。
   * 走中央乘区而非 skillAtk：skillAtk 只覆盖非普攻技能，里程碑要覆盖
   * 普攻与念力环绕等全部 coeff 命中；proc 追加伤害按 amount 百分比结算，
   * 已间接继承，不重复乘。
   */
  levelDmg: number
}

export interface Computed {
  stats: StatBlock
  mods: Mods
  sets: Record<string, number>
  power: number
}

export function classStats(classId: string, level: number): StatBlock {
  const def = getClass(classId)
  const L = Math.max(0, level - 1)
  const s = { ...def.base }
  s.hp += def.growth.hp * L
  s.mp += def.growth.mp * L
  s.patk += def.growth.patk * L
  s.str += def.growth.str * L
  s.intel += (def.growth.intel ?? 0) * L
  s.defense += def.growth.defense * L
  // 成长曲线百分比化：线性成长之上再乘复利 1.02^(level-1)（四职业统一），
  // 让升级收益随等级放大而非被装备面板稀释（Lv20 ≈×1.46、Lv25 ≈×1.61、Lv30 ≈×1.78，
  // 仅作用于角色基础属性，装备属性不乘）。
  const compound = Math.pow(1.02, L)
  s.hp *= compound
  s.mp *= compound
  s.patk *= compound
  s.str *= compound
  s.intel *= compound
  s.defense *= compound
  return s
}

export function countSets(equip: Record<EquipSlot, Item | null>): Record<string, number> {
  const m: Record<string, number> = {}
  for (const it of Object.values(equip)) {
    if (it?.setId) m[it.setId] = (m[it.setId] ?? 0) + 1
  }
  return m
}

export function modsFrom(equip: Record<EquipSlot, Item | null>, sets: Record<string, number>, level = 1): Mods {
  const affixes = new Set<SpecialId>()
  for (const it of Object.values(equip)) {
    if (it?.special) affixes.add(it.special)
  }
  const steel = sets.steel ?? 0
  const quantum = sets.quantum ?? 0
  const molten = sets.molten ?? 0
  const bloodrage = sets.bloodrage ?? 0
  const frenzyheart = sets.frenzyheart ?? 0
  const holyguard = sets.holyguard ?? 0
  const judgment = sets.judgment ?? 0
  const tigerstance = sets.tigerstance ?? 0
  const lightorbit = sets.lightorbit ?? 0
  const epicNen = sets.epic_nen ?? 0
  const epicLauncher = sets.epic_launcher ?? 0
  const epicPriest = sets.epic_priest ?? 0
  const epicBerserker = sets.epic_berserker ?? 0
  const epicFive = epicNen >= 5 || epicLauncher >= 5 || epicPriest >= 5 || epicBerserker >= 5
  return {
    gatlingMul: steel >= 2 ? SET_NUM.steelGatling : 1,
    heavySkill: (steel >= 3 ? SET_NUM.steelHeavy : 0) + (epicLauncher >= 3 ? 0.12 : 0),
    shockBonus: quantum >= 2 ? SET_NUM.quantumShock : 0,
    quantumCd: quantum >= 3 ? SET_NUM.quantumCd : 1,
    quantumRadius: quantum >= 3 ? SET_NUM.quantumRadius : 1,
    burnMul: molten >= 2 ? SET_NUM.moltenBurn : 1,
    flameFreeMove: molten >= 3,
    burnSpread: molten >= 3,
    bloodMul: (bloodrage >= 2 ? SET_NUM.bloodMul : 1) * (epicBerserker >= 3 ? 1.12 : 1),
    bloodDrain: (bloodrage >= 3 ? SET_NUM.bloodDrain : 0) + (epicBerserker >= 3 ? 0.02 : 0),
    frenzyDur: (frenzyheart >= 2 ? SET_NUM.frenzyDur : 1) * (epicBerserker >= 5 ? 1.2 : 1),
    dualBasicMul: frenzyheart >= 3 ? 1.15 : 1,
    healMul: (holyguard >= 2 ? SET_NUM.healMul : 1) * (epicPriest >= 3 ? 1.2 : 1),
    guardMul: (holyguard >= 3 ? 1.5 : 1) * (epicPriest >= 3 ? 1.3 : 1),
    holyMul: judgment >= 2 ? SET_NUM.holyMul : 1,
    judgmentPillar: judgment >= 3,
    tigerMul: tigerstance >= 2 ? SET_NUM.tigerMul : 1,
    tigerReach: tigerstance >= 2 ? 20 : 0,
    tigerFinisherBlast: tigerstance >= 3,
    orbitMul: lightorbit >= 2 ? SET_NUM.orbitMul : 1,
    orbitRadius: lightorbit >= 2 ? 24 : 0,
    nenHeavyMul: lightorbit >= 3 ? SET_NUM.nenHeavyMul : 1,
    bladeCrit: lightorbit >= 3 ? 0.08 : 0,
    infinity: (sets.infinity ?? 0) >= 7,
    infinityVoid: (sets.infinity_void ?? 0) >= 7,
    infinityCount: sets.infinity ?? 0,
    infinityVoidCount: sets.infinity_void ?? 0,
    infinityDmg: (sets.infinity ?? 0) >= 7 ? 1.3 : (sets.infinity ?? 0) >= 5 ? 1.15 : 1,
    voidDmg: (sets.infinity_void ?? 0) >= 7 ? 1.15 : (sets.infinity_void ?? 0) >= 5 ? 1.08 : 1,
    affixes,
    epicNen,
    epicLauncher,
    epicPriest,
    epicBerserker,
    epicDmg: epicFive ? 1.1 : 1,
    antonCount: sets.anton_greed ?? 0,
    antonDmg: (sets.anton_greed ?? 0) >= 5 ? 1.22 : (sets.anton_greed ?? 0) >= 3 ? 1.12 : 1,
    levelDmg: 1 + milestoneDmg(level),
  }
}

/** 属强增益倍率：1 + elem/(220+elem)（22 点≈+9.1%、110 点≈+33.3%，递减曲线）。 */
export function elemMul(elem: number): number {
  return 1 + Math.max(0, elem) / (220 + Math.max(0, elem))
}

/**
 * 属强对一次命中的实际倍率：属性技能（火/光/电）全额；
 * 狂战血气按暗属性全额（DNF 狂战本就是暗属性，出血=暗）；
 * 其他职业的物理技能吃一半点数（枪炮普攻/格林、圣职普攻等），
 * 避免属强对物理职业变死词条、也不让它压过黄字/白字。
 */
export function elemFactor(classId: string, element: Element, elem: number): number {
  if (elem <= 0) return 1
  if (element !== 'phys' || classId === 'berserker') return elemMul(elem)
  return elemMul(elem / 2)
}

export function powerOf(s: StatBlock): number {
  // 权重按 DNF 式属性分工校准：基础属性（攻击/主属性）权重下调，
  // 特殊属性（技能攻击力/冷却缩减）稀缺后权重上调，旧装备与新装备同公式对比。
  return Math.round(
    s.patk * 1.9 +
      s.str * 1.05 +
      s.intel * 1.05 +
      s.hp * 0.09 +
      s.mp * 0.05 +
      s.defense * 3 +
      s.critRate * 750 +
      s.critDmg * 360 +
      // 四池权重：黄字无条件乘主伤害最贵，白字独立结算次之，
      // 属强按 110 点≈+33% 折算（物理技能半效，权重再打折）。
      s.dmgUp * 700 +
      s.addDmg * 620 +
      s.elem * 3.2 +
      s.skillAtk * 850 +
      s.atkSpeed * 280 +
      s.moveSpeed * 180 +
      s.cdr * 500,
  )
}

export function computeStats(classId: string, level: number, equip: Record<EquipSlot, Item | null>): Computed {
  const s = classStats(classId, level)
  for (const it of Object.values(equip)) {
    if (!it) continue
    const add = itemStats(it)
    ;(Object.keys(s) as (keyof StatBlock)[]).forEach((k) => {
      s[k] += add[k]
    })
  }
  const sets0 = countSets(equip)
  const specials = new Set(Object.values(equip).map((it) => it?.special).filter(Boolean))
  // 无限毕业套装阶梯：3/5/7 件逐步给足属性，凑套过程有反馈；7 件再激活规则特效（game.ts）。
  const infN = sets0.infinity ?? 0
  if (infN >= 3) {
    const allMul = infN >= 7 ? 1.22 : infN >= 5 ? 1.14 : 1.08
    ;(['str', 'intel', 'patk', 'hp', 'mp', 'defense'] as const).forEach((k) => { s[k] *= allMul })
    s.skillAtk += infN >= 7 ? 0.38 : infN >= 5 ? 0.22 : 0.12
    // 永恒套四池定位：属强 + 黄字。
    s.elem += infN >= 7 ? 28 : infN >= 5 ? 18 : 10
    s.dmgUp += infN >= 7 ? 0.06 : infN >= 5 ? 0.03 : 0
  }
  const voidN = sets0.infinity_void ?? 0
  if (voidN >= 3) {
    s.cdr += voidN >= 7 ? 0.25 : voidN >= 5 ? 0.18 : 0.1
    s.skillAtk += voidN >= 7 ? 0.28 : voidN >= 5 ? 0.18 : 0.1
    // 虚空套四池定位：白字（与永恒的属强/黄字错开，混搭均衡）。
    s.addDmg += voidN >= 7 ? 0.08 : voidN >= 5 ? 0.05 : 0.03
    if (voidN >= 5) s.moveSpeed += 0.08
  }
  // 史诗防具套 2 件：主属性 +30、技能攻击力 +5%（按穿戴套装所属职业给力/智）。
  const epicTwo: [string, 'str' | 'intel'][] = [['epic_nen', 'intel'], ['epic_launcher', 'str'], ['epic_priest', 'intel'], ['epic_berserker', 'str']]
  for (const [id, main] of epicTwo) {
    if ((sets0[id] ?? 0) >= 2) { s[main] += 30; s.skillAtk += 0.05; s.dmgUp += 0.03 }
    if ((sets0[id] ?? 0) >= 5) s.addDmg += 0.04
  }
  if ((sets0.epic_launcher ?? 0) >= 3) s.cdr += 0.1
  // 安图恩贪食套阶梯：3/5 件力智百分比 + 技能攻击力（全部伤害倍率在 mods.antonDmg）。
  const greedN = sets0.anton_greed ?? 0
  if (greedN >= 3) {
    const mainMul = greedN >= 5 ? 1.2 : 1.12
    s.str *= mainMul
    s.intel *= mainMul
    s.skillAtk += greedN >= 5 ? 0.25 : 0.15
    // 贪食四池定位：白字（吞噬附加的常驻小额版，与 5 件触发追加区分）。
    s.addDmg += greedN >= 5 ? 0.08 : 0.04
  }
  // 荒古遗尘武器·魔能：技能攻击力 +35%（魔能释放的再 +20% 在 game.ts 动态结算）。
  if (specials.has('anton_magic')) { s.skillAtk += 0.35; s.addDmg += 0.06 }
  if (specials.has('mythic_meteor')) { s.skillAtk += 0.15; s.elem += 20 }
  if (specials.has('mythic_timewarp')) s.cdr += 0.12
  if (specials.has('mythic_immortal')) s.hp *= 1.15
  if (specials.has('mythic_tempest')) { s.atkSpeed += 0.18; s.moveSpeed += 0.15; s.cdr += 0.1 }
  s.hp = Math.max(80, Math.round(s.hp))
  s.mp = Math.max(40, Math.round(s.mp))
  s.patk = Math.round(s.patk)
  s.str = Math.round(s.str)
  s.intel = Math.round(s.intel)
  s.defense = Math.round(s.defense)
  s.critRate = clamp(s.critRate, 0, 0.75)
  s.cdr = clamp(s.cdr, 0, 0.4)
  s.atkSpeed = clamp(s.atkSpeed, -0.25, 0.55)
  s.moveSpeed = clamp(s.moveSpeed, -0.25, 0.5)
  s.skillAtk = Math.max(0, s.skillAtk)
  // 四池全身预算封顶（防极端堆叠打穿怪血校准）：白字 40%/黄字 32%/属强 120 点。
  // 爆伤不封顶：旧存档 critDmg 已固化，封顶等于贬值旧毕业装。
  s.addDmg = clamp(s.addDmg, 0, 0.4)
  s.dmgUp = clamp(s.dmgUp, 0, 0.32)
  s.elem = clamp(Math.round(s.elem), 0, 120)
  const sets = countSets(equip)
  const mods = modsFrom(equip, sets, level)
  const setPower = Math.round(((mods.infinityDmg - 1) + (mods.voidDmg - 1) + (mods.epicDmg - 1) + (mods.antonDmg - 1) + (mods.levelDmg - 1)) * 900 + (mods.infinity ? 160 : 0) + (mods.infinityVoid ? 160 : 0) + (mods.epicDmg > 1 ? 80 : 0) + (mods.antonCount >= 5 ? 160 : 0) + (specials.has('anton_magic') ? 200 : 0))
  return { stats: s, mods, sets, power: (classId === 'nen' ? powerOf(s) + Math.round((magicPower(s) - attackPower(s)) * 1.9) : powerOf(s)) + setPower }
}

export function attackPower(stats: StatBlock): number {
  return stats.patk + stats.str * 0.35
}

/**
 * 女气功师魔法攻击：武器攻击力按 0.75 折算 + 智力 ×0.95。
 * 力量对她无收益；智力同时提供释放速度与蓄力速度（见下）。
 * 校准：Lv.10 常规装备下与改版前 attackPower 基本持平，堆智力后明显超越。
 */
export function magicPower(stats: StatBlock): number {
  return stats.patk * 0.75 + stats.intel * 0.95
}

/** 智力→释放速度：每 10 点智力 +1%，上限 +35%（与三花每朵 +8% 叠加）。 */
export function nenCastSpeed(stats: StatBlock): number {
  return Math.min(0.35, stats.intel * 0.001)
}

/** 智力→蓄力速度：每 10 点智力 +1.2%，上限 +40%（与气功精通/蓄能核心叠加）。 */
export function nenChargeSpeed(stats: StatBlock): number {
  return Math.min(0.4, stats.intel * 0.0012)
}

/**
 * 女气功混合伤害（百分比 + 固定）：
 * 技能基础伤害 = 系数 × [ 百分比权重 × 魔法攻击 + 固伤权重 × 固伤单位 ]，
 * 固伤单位受智力影响：固伤基准(等级) × [0.5 + 0.5 × (1+智力/400) / (1+同级常规智力/400)]，
 * 即智力达到同级常规水平时固伤单位 ≈ 固伤基准，堆智力继续提升、智力不足则打折，
 * 避免智力同时涨魔法攻击与固伤造成双重爆炸。增伤倍率作用于总和（hurtEnemy）。
 * 配比：原百分比技能以百分比为主，原固伤技能以固定为主，觉醒技固定占比最高。
 */
export const NEN_HYBRID_SHARE: Record<string, number> = {
  nbasic: 0.85,
  ntiger: 0.85,
  nroar: 0.75,
  norbit: 0.3,
  nwave: 0.25,
  nsky: 0.2,
  nlotus: 0.15,
}

/** 固伤基准随角色等级成长（二次曲线，后期不掉队）：Lv.10≈193、Lv.20≈392、Lv.30≈647。 */
export function nenFixedRef(level: number): number {
  const L = Math.max(1, level)
  return 50 + 11.5 * L + 0.28 * L * L
}

/** 固伤单位：固伤基准按智力相对同级常规水平（30+5×等级）缩放。 */
export function nenFixedUnit(stats: StatBlock, level: number): number {
  const expectedIntel = 30 + 5 * Math.max(1, level)
  return nenFixedRef(level) * (0.5 + 0.5 * ((1 + stats.intel / 400) / (1 + expectedIntel / 400)))
}

/**
 * 女气功技能混合基础值（未乘系数与增伤倍率）及两部分构成。
 * 未登记的 skillId（如追加伤害）按纯百分比处理，保持旧行为。
 */
export function nenHybridBase(
  stats: StatBlock,
  level: number,
  skillId: string,
): { percent: number; fixed: number; total: number; share: number } {
  const share = NEN_HYBRID_SHARE[skillId] ?? 1
  const percent = share * magicPower(stats)
  const fixed = (1 - share) * nenFixedUnit(stats, level)
  return { percent, fixed, total: percent + fixed, share }
}

/** Priest damage. Intelligence only feeds the priest; launcher still uses attackPower. */
export function priestPower(stats: StatBlock): number {
  // 女圣骑士为智力百分比职业：智力主导，力量少量转化（旧圣职装备不贬值）。
  return stats.patk + stats.intel * 0.45 + stats.str * 0.2
}

/**
 * 技能总系数（全部段数打满时）：与 game.ts 各技能实际传入 hurtEnemy 的 coeff 对应。
 * 蓄力类给出 min/max 两端；ntiger 是普攻倍率型，单独在估算里处理。
 */
export function skillCoeffRange(skillId: string): { min: number; max: number; hits: number } {
  const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0)
  switch (skillId) {
    case 'basic': return { min: sum(TUNE.basic), max: sum(TUNE.basic), hits: TUNE.basic.length }
    case 'gatling': return { min: TUNE.gatling.coeff * TUNE.gatling.shots, max: TUNE.gatling.coeff * TUNE.gatling.shots, hits: TUNE.gatling.shots }
    case 'laser': return { min: TUNE.laser.min, max: TUNE.laser.max, hits: 1 }
    case 'flame': return { min: TUNE.flame.coeff * TUNE.flame.ticks, max: TUNE.flame.coeff * TUNE.flame.ticks, hits: TUNE.flame.ticks }
    case 'orb': return { min: TUNE.orb.min, max: TUNE.orb.max, hits: 1 }
    case 'grenade': return { min: TUNE.grenade.coeff * TUNE.grenade.shots, max: TUNE.grenade.coeff * TUNE.grenade.shots, hits: TUNE.grenade.shots }
    case 'satellite': return { min: TUNE.satellite.coeff * TUNE.satellite.ticks, max: TUNE.satellite.coeff * TUNE.satellite.ticks, hits: TUNE.satellite.ticks }
    case 'hbasic': return { min: sum(HOLY.basic), max: sum(HOLY.basic), hits: HOLY.basic.length }
    case 'haura': return { min: HOLY.apocalypse.coeff * HOLY.apocalypse.ticks, max: HOLY.apocalypse.coeff * HOLY.apocalypse.ticks, hits: HOLY.apocalypse.ticks }
    case 'hjustice': return { min: HOLY.justice.coeff, max: HOLY.justice.coeff, hits: HOLY.justice.hits }
    case 'horb': return { min: HOLY.spear.coeff * 1.35, max: HOLY.spear.coeff * 1.35, hits: 2 }
    case 'bbasic': return { min: sum(BLOOD.basic), max: sum(BLOOD.basic), hits: BLOOD.basic.length }
    case 'bcross': return { min: BLOOD.cross.coeff * BLOOD.cross.ticks, max: BLOOD.cross.coeff * BLOOD.cross.ticks, hits: BLOOD.cross.ticks }
    case 'bcrash': return { min: BLOOD.crash.coeff * 1.32, max: BLOOD.crash.coeff * 1.32, hits: 2 }
    case 'nbasic': return { min: sum(NEN.basic), max: sum(NEN.basic), hits: NEN.basic.length }
    case 'ntiger': return { min: sum(NEN.basic) * NEN.tiger.coeff, max: sum(NEN.basic) * NEN.tiger.coeff, hits: NEN.basic.length }
    case 'nlotus': return { min: NEN.lotus.coeff, max: NEN.lotus.coeff, hits: 9 }
    case 'final': return { min: TUNE.final.coeff, max: TUNE.final.coeff, hits: 12 }
    case 'hjudge': return { min: HOLY.judge.coeff, max: HOLY.judge.coeff, hits: 8 }
    case 'bdoom': return { min: BLOOD.doom.coeff, max: BLOOD.doom.coeff, hits: 9 }
    case 'nsky': return { min: NEN.sky.coeff, max: NEN.sky.coeff, hits: 5 }
    case 'nwave': return { min: NEN.wave.coeff, max: NEN.wave.coeff, hits: 6 }
    default: {
      const c = SKILLS[skillId]?.coeff ?? 0
      return { min: c, max: c, hits: 1 }
    }
  }
}

const BASIC_SKILLS = new Set(['basic', 'hbasic', 'bbasic', 'nbasic', 'ntiger'])

/**
 * 技能书伤害估算：复刻 hurtEnemy 的静态公式部分——
 * 面板攻击（圣职 priestPower / 女气功混合基础值 nenHybridBase / 其他 attackPower）× 总系数 × 技能等级与协同倍率
 * × 无限套/霸主神话静态倍率 ×（非普攻）技能攻击力与套装静态倍率。
 * 不含暴击、敌人防御、破招、临时 buff 与被动叠层，UI 需注明。
 * levels 可传升级后的假想等级表，用于显示「下一级」数值。
 */
export function estimateSkillDamage(
  classId: string,
  computed: Computed,
  levels: Record<string, number>,
  skillId: string,
  charLevel = 1,
): { min: number; max: number; hits: number; pctPart?: number; fixPart?: number } {
  const def = SKILLS[skillId]
  const range = skillCoeffRange(skillId)
  if (!def || range.max <= 0) return { min: 0, max: 0, hits: range.hits }
  const s = computed.stats
  const mods = computed.mods
  const basic = BASIC_SKILLS.has(skillId)
  const hybrid = classId === 'nen' ? nenHybridBase(s, charLevel, skillId) : null
  let mul = classId === 'priest' ? priestPower(s) : hybrid ? hybrid.total : attackPower(s)
  mul *= skillDamageMul(classId, getClass(classId).skillIds, levels, skillId === 'ntiger' ? 'nbasic' : skillId)
  // 风之气息→龙虎拳关联：龙虎拳命中以 nbasic 结算，估算与实战都需单独补上。
  if (skillId === 'ntiger') mul *= 1 + (levels.nwind ?? 0) * SYNERGY_PER_LV
  mul *= mods.infinityDmg * mods.voidDmg * mods.epicDmg * mods.antonDmg * mods.levelDmg
  // 装备四池：黄字/属强并入主伤害，白字按期望附加计入（不含白字独立暴击/破招）。
  mul *= (1 + s.dmgUp) * elemFactor(classId, def.element, s.elem) * (1 + s.addDmg)
  if (mods.affixes.has('mythic_overlord')) mul *= 1.25
  if (!basic) {
    mul *= 1 + s.skillAtk + (def.heavy ? mods.heavySkill : 0)
    if (skillId === 'gatling') mul *= mods.gatlingMul
    if (classId === 'berserker') mul *= mods.bloodMul
    if (classId === 'priest' && ['hhammer', 'hcross', 'hjustice', 'horb', 'haura', 'hhonor', 'hjudge'].includes(skillId)) mul *= mods.holyMul
    if (classId === 'nen' && ['nroar', 'nwave', 'nsky', 'nlotus'].includes(skillId)) mul *= mods.nenHeavyMul
  }
  if (skillId === 'ntiger') mul *= mods.tigerMul
  if (skillId === 'norbit') mul *= mods.orbitMul
  const out: { min: number; max: number; hits: number; pctPart?: number; fixPart?: number } = {
    min: Math.round(mul * range.min),
    max: Math.round(mul * range.max),
    hits: range.hits,
  }
  if (hybrid && hybrid.total > 0) {
    out.pctPart = Math.round((out.max * hybrid.percent) / hybrid.total)
    out.fixPart = out.max - out.pctPart
  }
  return out
}
