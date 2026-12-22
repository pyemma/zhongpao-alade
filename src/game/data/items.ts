import { uid } from '../consts'
import type { AffixLine, EquipSlot, Item, Rarity, SpecialId, StatBlock, StatKey } from '../types'
import { emptyStats } from '../types'
import { AFFIXES } from './affixes'
import { SETS, allPieces, type SetPiece } from './sets'
import { INFINITY_PIECES, INFINITY_SET_ID, INFINITY_VOID_PIECES, INFINITY_VOID_SET_ID, MYTHICS, type MythicDef } from './progression'

export const RARITY_MUL: Record<Rarity, number> = {
  common: 1,
  advanced: 1.22,
  rare: 1.5,
  unique: 1.85,
  epic: 2.3,
  mythic: 3.1,
  // 无限是毕业品级：单件基础属性全面高于神话（此前 2.7 反而低于神话 3.1）。
  infinite: 3.9,
}

const PREFIX: Record<Rarity, string[]> = {
  common: ['老旧', '磨损', '学徒', '生锈'],
  advanced: ['精钢', '改良', '蓝晶', '制式'],
  rare: ['秘银', '兽骨', '骑士', '幽林'],
  unique: ['天界', '荣耀', '咒印', '星辉'],
  epic: ['毁灭', '永恒', '裁决', '星界', '灭世'],
  mythic: ['神话'],
  infinite: ['无限'],
}

export const CLASS_LABEL: Record<string, string> = { launcher: '枪炮师', berserker: '狂战士', priest: '圣职', nen: '女气功师' }
const WEAPON_NOUN: Record<string, string[]> = {
  launcher: ['手炮', '加农炮', '粒子炮', '重炮'],
  berserker: ['巨剑', '太刀', '钝器', '血刃'],
  priest: ['战锤', '十字架', '图腾', '圣槌'],
  nen: ['手套', '臂铠', '东方棍', '念气手套'],
}
const NOUN: Record<EquipSlot, string[]> = {
  weapon: WEAPON_NOUN.launcher,
  shoulder: ['护肩', '肩甲', '披肩'],
  top: ['风衣', '胸甲', '外套', '战袍'],
  bottom: ['长裤', '护腿', '战裙'],
  belt: ['腰带', '束带', '战带'],
  shoes: ['战靴', '推进靴', '铁靴'],
  bracelet: ['手镯', '护腕', '臂环'],
  necklace: ['项链', '吊坠', '项圈'],
  ring: ['戒指', '指环', '徽戒'],
  sub: ['增幅器', '核心装置', '辅助手套'],
}

const STAT_POOL: { stat: StatKey; min: number; max: number }[] = [
  { stat: 'str', min: 6, max: 16 },
  { stat: 'intel', min: 6, max: 16 },
  { stat: 'patk', min: 8, max: 22 },
  { stat: 'critRate', min: 0.015, max: 0.04 },
  { stat: 'critDmg', min: 0.05, max: 0.14 },
  { stat: 'atkSpeed', min: 0.025, max: 0.07 },
  { stat: 'moveSpeed', min: 0.025, max: 0.06 },
  { stat: 'cdr', min: 0.015, max: 0.04 },
  { stat: 'skillAtk', min: 0.025, max: 0.07 },
  { stat: 'hp', min: 36, max: 110 },
  { stat: 'mp', min: 18, max: 55 },
  { stat: 'defense', min: 4, max: 12 },
]

const GROW = new Set<StatKey>(['str', 'intel', 'patk', 'hp', 'mp', 'defense'])

export function rollRarity(rng: () => number, luck: number): Rarity {
  // 史诗品级是史诗防具套的唯一掉落门槛：旧表普通 0.2%/困难 2% 使套件几乎不见天日
  // （普通一局期望 0.07 件）。上调普通/困难、深渊微降配合套件转化率上调，
  // 校准后一局期望套件：普通≈0.15、困难≈0.5、深渊≈1.0。
  const tables: number[][] = [
    [0.59, 0.28, 0.1, 0.018, 0.012],
    [0.38, 0.32, 0.18, 0.08, 0.04],
    [0.18, 0.28, 0.31, 0.16, 0.07],
  ]
  const t = tables[Math.max(0, Math.min(2, luck))]
  const r = rng()
  let acc = 0
  const order: Rarity[] = ['common', 'advanced', 'rare', 'unique', 'epic']
  for (let i = 0; i < order.length; i++) {
    acc += t[i]
    if (r <= acc) return order[i]
  }
  return 'common'
}

function pick<T>(rng: () => number, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length) % arr.length]
}

function baseFor(slot: EquipSlot, rarity: Rarity, level: number, classId?: string): Partial<StatBlock> {
  const m = RARITY_MUL[rarity]
  const L = 0.7 + level * 0.055
  switch (slot) {
    case 'weapon':
      // 女气功走魔法路线：武器给智力而非力量（patk 按 0.75 折算进魔法攻击）。
      return classId === 'priest'
        ? { patk: Math.round(26 * m * L), intel: Math.round(14 * m * L) }
        : classId === 'nen'
          ? { patk: Math.round(26 * m * L), intel: Math.round(16 * m * L) }
          : { patk: Math.round(30 * m * L), str: Math.round(8 * m * L) }
    case 'shoulder':
      return classId === 'nen' || classId === 'priest'
        ? { hp: Math.round(48 * m * L), defense: Math.round(6 * m * L), intel: Math.round(7 * m) }
        : { hp: Math.round(48 * m * L), defense: Math.round(6 * m * L), str: Math.round(5 * m) }
    case 'belt':
      return classId === 'nen' || classId === 'priest'
        ? { hp: Math.round(40 * m * L), defense: Math.round(5 * m * L), intel: Math.round(7 * m), mp: Math.round(18 * m * L) }
        : { hp: Math.round(40 * m * L), defense: Math.round(5 * m * L), str: Math.round(6 * m), critRate: Math.round(0.008 * m * 1000) / 1000 }
    case 'sub':
      // 辅助装备（DNF 左槽）：纯攻击向，不带防御。
      return classId === 'nen' || classId === 'priest'
        ? { patk: Math.round(10 * m * L), intel: Math.round(12 * m), skillAtk: Math.round(0.02 * m * 1000) / 1000 }
        : { patk: Math.round(14 * m * L), str: Math.round(8 * m), skillAtk: Math.round(0.02 * m * 1000) / 1000 }
    case 'top':
      return classId === 'nen'
        ? { hp: Math.round(72 * m * L), defense: Math.round(8 * m * L), intel: Math.round(6 * m) }
        : { hp: Math.round(72 * m * L), defense: Math.round(8 * m * L), str: Math.round(4 * m) }
    case 'bottom':
      return { hp: Math.round(56 * m * L), defense: Math.round(6 * m * L) }
    case 'shoes':
      return { moveSpeed: Math.round((0.035 + 0.012 * m) * 1000) / 1000, ...(classId === 'nen' ? { intel: Math.round(7 * m) } : { str: Math.round(5 * m) }), defense: Math.round(4 * m) }
    case 'bracelet':
      return { patk: Math.round(12 * m * L), critRate: Math.round(0.012 * m * 1000) / 1000 }
    case 'necklace':
      return classId === 'nen'
        ? { skillAtk: Math.round(0.028 * m * 1000) / 1000, mp: Math.round(32 * m * L), intel: Math.round(6 * m) }
        : { skillAtk: Math.round(0.028 * m * 1000) / 1000, mp: Math.round(32 * m * L), str: Math.round(4 * m) }
    case 'ring':
      return {
        critRate: Math.round(0.014 * m * 1000) / 1000,
        critDmg: Math.round(0.05 * m * 1000) / 1000,
        cdr: Math.round(0.012 * m * 1000) / 1000,
      }
  }
}

function rollAffixes(rng: () => number, rarity: Rarity, level: number, classId?: string): AffixLine[] {
  const count = { common: 1, advanced: 2, rare: 2, unique: 3, epic: 3, mythic: 4, infinite: 5 }[rarity]
  const mul = (0.75 + level * 0.03) * (0.85 + RARITY_MUL[rarity] * 0.18)
  const used = new Set<StatKey>()
  const lines: AffixLine[] = []
  const pool = [...STAT_POOL]
  for (let i = 0; i < count; i++) {
    const choices = pool.filter((p) => !used.has(p.stat))
    if (!choices.length) break
    // 词条按装备职业偏向主属性（死属性权重压低但不绝迹）：
    // 女气功偏智力；枪炮/狂战偏力量（智力对他们零收益）；圣职力/智均有用不偏向。
    let row = pick(rng, choices)
    if (classId === 'nen' || classId === 'launcher' || classId === 'berserker') {
      const main = classId === 'nen' ? 'intel' : 'str'
      const dead = classId === 'nen' ? 'str' : 'intel'
      const weighted: typeof choices = []
      for (const c of choices) {
        const w = c.stat === main ? 4 : c.stat === dead ? 1 : 2
        for (let k = 0; k < w; k++) weighted.push(c)
      }
      row = pick(rng, weighted)
    }
    used.add(row.stat)
    const t = rng()
    let value = row.min + (row.max - row.min) * t
    value *= mul
    if (value >= 1) value = Math.round(value)
    else value = Math.round(value * 1000) / 1000
    lines.push({ stat: row.stat, value })
  }
  return lines
}

function rollSpecial(rng: () => number, rarity: Rarity): SpecialId | undefined {
  const chance = { common: 0, advanced: 0.05, rare: 0.28, unique: 0.8, epic: 1, mythic: 1, infinite: 1 }[rarity]
  if (rng() > chance) return undefined
  return pick(rng, AFFIXES).id
}

export interface CraftOpts {
  name?: string
  slot: EquipSlot
  rarity: Rarity
  level: number
  enhance?: number
  setId?: string
  classId?: string
  base?: Partial<StatBlock>
  affixes?: AffixLine[]
  special?: SpecialId
  flavor?: string
  icon?: string
  uid?: string
}

export function craftItem(opts: CraftOpts): Item {
  return {
    uid: opts.uid ?? uid(),
    name: opts.name ?? '未名装备',
    slot: opts.slot,
    rarity: opts.rarity,
    level: opts.level,
    enhance: opts.enhance ?? 0,
    setId: opts.setId,
    classId: opts.classId,
    base: opts.base ?? {},
    affixes: opts.affixes ?? [],
    special: opts.special,
    flavor: opts.flavor,
    icon: opts.icon,
  }
}

export function createRandomItem(opts: {
  level: number
  rarity?: Rarity
  slot?: EquipSlot
  luck?: number
  rng?: () => number
  boss?: boolean
  /** Drops bias toward this class (70%); other classes still appear for alts. */
  classId?: string
  /** 分地下城掉落倾向：不同图神话特效/无限套权重不同。 */
  dungeonId?: string
}): Item {
  const classes = ['launcher', 'berserker', 'priest', 'nen']
  const owner = opts.classId && classes.includes(opts.classId) ? opts.classId : 'launcher'
  const rng = opts.rng ?? Math.random
  let rarity = opts.rarity ?? rollRarity(rng, opts.luck ?? 0)
  if (opts.boss && (rarity === 'common' || rarity === 'advanced')) rarity = 'rare'
  if (opts.boss && rng() < ((opts.luck ?? 0) >= 2 ? 0.3 : opts.luck === 1 ? 0.16 : 0.07)) rarity = 'epic'
  if (opts.boss && rng() < ((opts.luck ?? 0) >= 2 ? 0.05 : opts.luck === 1 ? 0.02 : 0.008)) rarity = 'mythic'
  if (opts.boss && rng() < ((opts.luck ?? 0) >= 2 ? 0.025 : opts.luck === 1 ? 0.008 : 0.003)) rarity = 'infinite'
  const slots: EquipSlot[] = ['weapon', 'shoulder', 'top', 'bottom', 'belt', 'shoes', 'bracelet', 'necklace', 'ring', 'sub']
  const slot = opts.slot ?? pick(rng, slots)
  if (rarity === 'mythic') {
    const mythicPool = MYTHICS.filter((m) => m.slot !== 'weapon' || m.classId === owner)
    // 分地下城倾向：森林霸主/不朽、工厂处刑/风暴、冰雪时滞、熔火星陨/血怒权重×4。
    const affinity: Record<string, string[]> = {
      forest: ['mythic_overlord', 'mythic_immortal'],
      factory: ['mythic_executioner', 'mythic_tempest'],
      frost: ['mythic_timewarp'],
      ember: ['mythic_meteor', 'mythic_crimson'],
    }
    const fav = affinity[opts.dungeonId ?? ''] ?? []
    const weighted: MythicDef[] = []
    for (const m of mythicPool) {
      weighted.push(m)
      if (fav.includes(m.special)) weighted.push(m, m, m)
    }
    const def = pick(rng, weighted.length ? weighted : MYTHICS)
    return craftItem({
      name: def.name, slot: def.slot, rarity, level: opts.level, classId: def.slot === 'weapon' ? owner : undefined,
      base: baseFor(def.slot, rarity, opts.level, owner),
      affixes: rollAffixes(rng, rarity, opts.level, owner),
      special: def.special, flavor: def.flavor, icon: def.icon,
    })
  }
  if (rarity === 'infinite') {
    // 冰雪/熔火以无限·虚空为主（65%），森林/工厂以原无限为主（虚空 15%）。
    const voidChance = opts.dungeonId === 'frost' || opts.dungeonId === 'ember' ? 0.65 : 0.15
    const voidSet = rng() < voidChance
    const pieces = voidSet ? INFINITY_VOID_PIECES : INFINITY_PIECES
    // 无限套只有 7 个栏位（无头肩/腰带/辅助）：滚到这三栏时在 7 件里等概率重选，
    // 不能兜底成武器——否则 10 栏均匀下武器会占 40%，其余每件只有 10%。
    const def = pieces.find((p) => p.slot === slot) ?? pick(rng, pieces)
    return craftItem({
      name: def.name, slot: def.slot, rarity, level: opts.level, setId: voidSet ? INFINITY_VOID_SET_ID : INFINITY_SET_ID,
      classId: def.slot === 'weapon' ? owner : undefined,
      base: baseFor(def.slot, rarity, opts.level, owner),
      affixes: rollAffixes(rng, rarity, opts.level, owner),
      special: rollSpecial(rng, rarity),
      flavor: voidSet ? '毕业装备：单件属性冠绝全品级，虚空在甲胄里低语，集齐七件它才会回答。' : '毕业装备：单件属性冠绝全品级，集齐七件激活「永恒回响」。', icon: def.icon,
    })
  }
  const dropClass = rng() < 0.85 ? owner : pick(rng, classes)
  // DNF 式史诗防具套：只在史诗品级掉落（深渊/Boss 史诗率最高，是主要来源），
  // 史诗防具位 85% 出本职业史诗套件（套件恒为当前职业，不再被 15% 他职业偏向稀释）；
  // 普通套装件维持原有概率。
  if (rarity === 'epic' && rng() < 0.85) {
    const epicPieces = allPieces().filter((p) => p.slot === slot && p.rarity === 'epic'
      && SETS.find((x) => x.id === p.setId)?.epic
      && (p.classId ?? SETS.find((x) => x.id === p.setId)?.classId) === owner)
    if (epicPieces.length) return fromPiece(pick(rng, epicPieces), opts.level, rng, rarity)
  }
  if (rarity !== 'common' && rng() < 0.3) {
    const pieces = allPieces().filter((p) => p.slot === slot && !SETS.find((x) => x.id === p.setId)?.epic && (p.classId ?? SETS.find((x) => x.id === p.setId)?.classId) === dropClass)
    if (pieces.length) return fromPiece(pick(rng, pieces), opts.level, rng, rarity)
  }
  const noun = slot === 'weapon' ? pick(rng, WEAPON_NOUN[dropClass]) : pick(rng, NOUN[slot])
  const EPIC_NAME: Record<EquipSlot, string> = {
    weapon: { launcher: '史诗·裁决重炮', berserker: '史诗·裁决巨剑', priest: '史诗·裁决战锤', nen: '史诗·裁决臂铠' }[dropClass] ?? '史诗·裁决之器', top: '史诗·荣耀战衣', bottom: '史诗·铁壁护腿', shoes: '史诗·疾风之翼',
    bracelet: '史诗·血玉手镯', necklace: '史诗·深海之心', ring: '史诗·翡翠君王',
    shoulder: '史诗·苍穹护肩', belt: '史诗·星环腰带', sub: '史诗·增幅核心',
  }
  const name = rarity === 'epic' ? EPIC_NAME[slot] : `${pick(rng, PREFIX[rarity])}·${noun}`
  const icon = slot === 'weapon' && dropClass !== 'launcher'
    ? `${rarity === 'epic' ? 'epic' : 'base'}-weapon-${dropClass}`
    : rarity === 'epic' ? `epic-${slot}` : `base-${slot}`
  return craftItem({
    name,
    slot,
    classId: slot === 'weapon' ? dropClass : undefined,
    rarity,
    level: opts.level,
    base: baseFor(slot, rarity, opts.level, dropClass),
    affixes: rollAffixes(rng, rarity, opts.level, dropClass),
    special: rollSpecial(rng, rarity),
    icon,
  })
}

/** 制造神话装备：与掉落同规格（baseFor + 4 词缀 + 神话特效）。 */
export function createMythicItem(def: MythicDef, level: number, classId: string, rng: () => number = Math.random): Item {
  return craftItem({
    name: def.name, slot: def.slot, rarity: 'mythic', level,
    classId: def.slot === 'weapon' ? (def.classId ?? classId) : undefined,
    base: baseFor(def.slot, 'mythic', level, classId),
    affixes: rollAffixes(rng, 'mythic', level, classId),
    special: def.special, flavor: def.flavor, icon: def.icon,
  })
}

/** 制造无限装备：与掉落同规格（baseFor 毕业倍率 + 5 词缀 + 随机特效）。 */
export function createInfinityItem(
  piece: { slot: EquipSlot; name: string; icon: string; setId?: string },
  level: number, classId: string, rng: () => number = Math.random,
): Item {
  const voidSet = piece.setId === INFINITY_VOID_SET_ID
  return craftItem({
    name: piece.name, slot: piece.slot, rarity: 'infinite', level, setId: voidSet ? INFINITY_VOID_SET_ID : INFINITY_SET_ID,
    classId: piece.slot === 'weapon' ? classId : undefined,
    base: baseFor(piece.slot, 'infinite', level, classId),
    affixes: rollAffixes(rng, 'infinite', level, classId),
    special: rollSpecial(rng, 'infinite'),
    flavor: voidSet ? '毕业装备：单件属性冠绝全品级，虚空在甲胄里低语，集齐七件它才会回答。' : '毕业装备：单件属性冠绝全品级，集齐七件激活「永恒回响」。', icon: piece.icon,
  })
}

/** 制造史诗套件：与掉落同规格。 */
export function createEpicSetItem(piece: SetPiece, level: number, rng: () => number = Math.random): Item {
  return fromPiece(piece, level, rng, 'epic')
}

function fromPiece(piece: SetPiece, level: number, rng: () => number, rarity: Rarity): Item {
  const useRarity: Rarity =
    rarity === 'epic' || piece.rarity === 'epic' ? 'epic' : piece.rarity
  const scaled: Partial<StatBlock> = {}
  for (const [k, v] of Object.entries(piece.base) as [StatKey, number][]) {
    scaled[k] = v >= 1 ? Math.round(v * (0.85 + level * 0.02)) : Math.round(v * 1000) / 1000
  }
  return craftItem({
    name: piece.name,
    slot: piece.slot,
    rarity: useRarity,
    level,
    setId: piece.setId,
    classId: piece.classId ?? SETS.find((x) => x.id === piece.setId)?.classId,
    base: scaled,
    // 词条按套装职业偏向（女气功偏智力），与随机掉落一致。
    affixes: rollAffixes(rng, useRarity, level, piece.classId ?? SETS.find((x) => x.id === piece.setId)?.classId).slice(0, 2),
    special: piece.special,
    flavor: piece.flavor,
    icon: `set-${piece.setId.replace(/_/g, '-')}-${piece.slot}`,
  })
}

export function itemStats(item: Item): StatBlock {
  const mul = 1 + item.enhance * (item.slot === 'weapon' ? 0.08 : 0.045)
  const out = emptyStats()
  for (const [k, v] of Object.entries(item.base) as [StatKey, number][]) {
    out[k] += GROW.has(k) ? v * mul : v
  }
  for (const line of item.affixes) {
    out[line.stat] += GROW.has(line.stat) ? line.value * mul : line.value
  }
  return out
}

export function enhanceCost(item: Item): { gold: number; stones: number; chance: number } {
  const n = item.enhance
  const chanceTable = [1, 1, 1, 1, 0.9, 0.78, 0.66, 0.54, 0.42, 0.32, 0.22, 0.14]
  return {
    gold: Math.round(180 * (n + 1) ** 1.62),
    stones: n < 4 ? n + 1 : n < 8 ? n * 2 : n * 3,
    chance: chanceTable[n] ?? 0.1,
  }
}

export interface DismantleYield { gold: number; stones: number; cubes: number; shards: number; cores: number; ice: number; ember: number; void: number }

export function dismantleYield(item: Item): DismantleYield {
  const r = { common: 1, advanced: 2, rare: 4, unique: 7, epic: 12, mythic: 30, infinite: 40 }[item.rarity]
  return {
    gold: Math.round(28 * r * item.level + 24 * item.enhance * r),
    stones: r + item.enhance,
    cubes: item.rarity === 'mythic' || item.rarity === 'infinite' ? 6 : item.rarity === 'epic' ? 2 : item.rarity === 'unique' ? 1 : 0,
    // 制造材料：神器少量碎片、史诗 3 碎片、神话 15 碎片、无限 6 核心+10 碎片，低品级不产出。
    shards: item.rarity === 'infinite' ? 10 : item.rarity === 'mythic' ? 15 : item.rarity === 'epic' ? 3 : item.rarity === 'unique' ? 1 : 0,
    cores: item.rarity === 'infinite' ? 6 : 0,
    // 特色材料：按特效/套装分解产出对应材料。
    // 无限·永恒制造需冰晶3+熔火3，分解各返1（此前唯一特色材料零返还）。
    ice: item.special === 'mythic_executioner' || item.special === 'mythic_tempest' ? 2 : item.setId === INFINITY_SET_ID ? 1 : 0,
    ember: item.special === 'mythic_overlord' || item.special === 'mythic_immortal' ? 2 : item.setId === INFINITY_SET_ID ? 1 : 0,
    void: item.setId === INFINITY_VOID_SET_ID ? 4
      : item.special === 'mythic_meteor' || item.special === 'mythic_timewarp' || item.special === 'mythic_crimson' ? 2 : 0,
  }
}

export function rerollCost(): { gold: number; cubes: number } {
  return { gold: 900, cubes: 1 }
}

export function randomSpecial(except?: SpecialId, rng: () => number = Math.random): SpecialId {
  const pool = AFFIXES.map((a) => a.id).filter((id) => id !== except)
  return pool[Math.floor(rng() * pool.length)]
}

export function displayName(item: Item): string {
  return item.enhance > 0 ? `${item.name} +${item.enhance}` : item.name
}

/** Icon for any item, including old saves crafted before icons existed. */
export function iconFor(item: Item): string {
  // Set pieces have per-piece icons; override old saves that stored the set emblem.
  if (item.setId && item.setId !== INFINITY_SET_ID && item.setId !== INFINITY_VOID_SET_ID) return `set-${item.setId.replace(/_/g, '-')}-${item.slot}`
  // Old-save weapons stored the launcher icon regardless of class.
  if (item.slot === 'weapon' && item.classId && item.classId !== 'launcher'
    && (item.icon === 'base-weapon' || item.icon === 'epic-weapon' || !item.icon)) {
    return `${item.icon === 'epic-weapon' || item.rarity === 'epic' ? 'epic' : 'base'}-weapon-${item.classId}`
  }
  if (item.icon) return item.icon
  const mythic = MYTHICS.find((m) => m.name === item.name)
  if (mythic) return mythic.icon
  const inf = [...INFINITY_PIECES, ...INFINITY_VOID_PIECES].find((p) => p.name === item.name)
  if (inf) return inf.icon
  if (item.rarity === 'mythic') return 'mythic-overlord-grip'
  if (item.rarity === 'infinite') return item.setId === INFINITY_VOID_SET_ID ? `infinity-void-${item.slot}` : `infinity-${item.slot}`
  if (item.rarity === 'epic') return `epic-${item.slot}`
  return `base-${item.slot}`
}
