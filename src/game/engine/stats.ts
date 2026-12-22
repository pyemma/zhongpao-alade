import { clamp } from '../consts'
import { getClass } from '../data/classes'
import { skillDamageMul } from '../data/progression'
import { BLOOD, HOLY, NEN, SKILLS, TUNE } from '../data/skills'
import { itemStats } from '../data/items'
import { SET_NUM } from '../data/sets'
import type { EquipSlot, Item, SpecialId, StatBlock } from '../types'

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
  affixes: Set<SpecialId>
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
  return s
}

export function countSets(equip: Record<EquipSlot, Item | null>): Record<string, number> {
  const m: Record<string, number> = {}
  for (const it of Object.values(equip)) {
    if (it?.setId) m[it.setId] = (m[it.setId] ?? 0) + 1
  }
  return m
}

export function modsFrom(equip: Record<EquipSlot, Item | null>, sets: Record<string, number>): Mods {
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
  return {
    gatlingMul: steel >= 2 ? SET_NUM.steelGatling : 1,
    heavySkill: steel >= 3 ? SET_NUM.steelHeavy : 0,
    shockBonus: quantum >= 2 ? SET_NUM.quantumShock : 0,
    quantumCd: quantum >= 3 ? SET_NUM.quantumCd : 1,
    quantumRadius: quantum >= 3 ? SET_NUM.quantumRadius : 1,
    burnMul: molten >= 2 ? SET_NUM.moltenBurn : 1,
    flameFreeMove: molten >= 3,
    burnSpread: molten >= 3,
    bloodMul: bloodrage >= 2 ? SET_NUM.bloodMul : 1,
    bloodDrain: bloodrage >= 3 ? SET_NUM.bloodDrain : 0,
    frenzyDur: frenzyheart >= 2 ? SET_NUM.frenzyDur : 1,
    dualBasicMul: frenzyheart >= 3 ? 1.15 : 1,
    healMul: holyguard >= 2 ? SET_NUM.healMul : 1,
    guardMul: holyguard >= 3 ? 1.5 : 1,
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
    affixes,
  }
}

export function powerOf(s: StatBlock): number {
  return Math.round(
    s.patk * 2.4 +
      s.str * 1.3 +
      s.intel * 1.3 +
      s.hp * 0.12 +
      s.mp * 0.05 +
      s.defense * 3 +
      s.critRate * 900 +
      s.critDmg * 420 +
      s.skillAtk * 700 +
      s.atkSpeed * 280 +
      s.moveSpeed * 180 +
      s.cdr * 360,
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
  if ((sets0.infinity ?? 0) >= 7) {
    ;(['str', 'intel', 'patk', 'hp', 'mp', 'defense'] as const).forEach((k) => { s[k] *= 1.2 })
    s.skillAtk += 0.35
  }
  if ((sets0.infinity_void ?? 0) >= 7) { s.cdr += 0.25; s.skillAtk += 0.25 }
  if (specials.has('mythic_meteor')) s.skillAtk += 0.15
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
  const sets = countSets(equip)
  return { stats: s, mods: modsFrom(equip, sets), sets, power: powerOf(s) }
}

export function attackPower(stats: StatBlock): number {
  return stats.patk + stats.str * 0.35
}

/** Priest damage. Intelligence only feeds the priest; launcher still uses attackPower. */
export function priestPower(stats: StatBlock, honor = false): number {
  const patk = stats.patk + (honor ? HOLY.honor.patk : 0)
  const str = stats.str + (honor ? HOLY.honor.str : 0)
  const intel = stats.intel + (honor ? HOLY.honor.intel : 0)
  return patk + str * 0.35 + intel * 0.4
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
    case 'satellite': return { min: TUNE.satellite.coeff * TUNE.satellite.ticks, max: TUNE.satellite.coeff * TUNE.satellite.ticks, hits: TUNE.satellite.ticks }
    case 'hbasic': return { min: sum(HOLY.basic), max: sum(HOLY.basic), hits: HOLY.basic.length }
    case 'bbasic': return { min: sum(BLOOD.basic), max: sum(BLOOD.basic), hits: BLOOD.basic.length }
    case 'bcross': return { min: BLOOD.cross.coeff * BLOOD.cross.ticks, max: BLOOD.cross.coeff * BLOOD.cross.ticks, hits: BLOOD.cross.ticks }
    case 'bcrash': return { min: BLOOD.crash.coeff * 1.32, max: BLOOD.crash.coeff * 1.32, hits: 2 }
    case 'nbasic': return { min: sum(NEN.basic), max: sum(NEN.basic), hits: NEN.basic.length }
    case 'ntiger': return { min: sum(NEN.basic) * NEN.tiger.coeff, max: sum(NEN.basic) * NEN.tiger.coeff, hits: NEN.basic.length }
    case 'nlotus': return { min: NEN.lotus.coeff, max: NEN.lotus.coeff, hits: 6 }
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
 * 面板攻击（圣职 priestPower / 其他 attackPower）× 总系数 × 技能等级与协同倍率
 * × 无限套/霸主神话静态倍率 ×（非普攻）技能攻击力与套装静态倍率。
 * 不含暴击、敌人防御、破招、临时 buff 与被动叠层，UI 需注明。
 * levels 可传升级后的假想等级表，用于显示「下一级」数值。
 */
export function estimateSkillDamage(
  classId: string,
  computed: Computed,
  levels: Record<string, number>,
  skillId: string,
): { min: number; max: number; hits: number } {
  const def = SKILLS[skillId]
  const range = skillCoeffRange(skillId)
  if (!def || range.max <= 0) return { min: 0, max: 0, hits: range.hits }
  const s = computed.stats
  const mods = computed.mods
  const basic = BASIC_SKILLS.has(skillId)
  let mul = (classId === 'priest' ? priestPower(s) : attackPower(s))
  mul *= skillDamageMul(classId, getClass(classId).skillIds, levels, skillId === 'ntiger' ? 'nbasic' : skillId)
  if (mods.infinity) mul *= 1.3
  if (mods.affixes.has('mythic_overlord')) mul *= 1.25
  if (!basic) {
    mul *= 1 + s.skillAtk + (def.heavy ? mods.heavySkill : 0)
    if (skillId === 'gatling') mul *= mods.gatlingMul
    if (classId === 'berserker') mul *= mods.bloodMul
    if (classId === 'priest' && ['hstrike', 'hpillar', 'hcross'].includes(skillId)) mul *= mods.holyMul
    if (classId === 'nen' && ['nroar', 'nwave', 'nsky', 'nlotus'].includes(skillId)) mul *= mods.nenHeavyMul
  }
  if (skillId === 'ntiger') mul *= mods.tigerMul
  if (skillId === 'norbit') mul *= mods.orbitMul
  return { min: Math.round(mul * range.min), max: Math.round(mul * range.max), hits: range.hits }
}
