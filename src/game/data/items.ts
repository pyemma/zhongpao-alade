import { uid } from '../consts'
import type { AffixLine, EquipSlot, Item, Rarity, SpecialId, StatBlock, StatKey } from '../types'
import { emptyStats } from '../types'
import { AFFIXES } from './affixes'
import { SETS, allPieces, type SetPiece } from './sets'
import { ANTON_GREED_PIECES, ANTON_GREED_SET_ID, ANTON_WEAPONS, INFINITY_PIECES, INFINITY_SET_ID, INFINITY_VOID_PIECES, INFINITY_VOID_SET_ID, MYTHICS, type AntonWeaponDef, type MythicDef } from './progression'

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

export const CLASS_LABEL: Record<string, string> = { launcher: '枪炮师', berserker: '狂战士', priest: '女圣骑士', nen: '女气功师' }
const WEAPON_NOUN: Record<string, string[]> = {
  launcher: ['手炮', '加农炮', '粒子炮', '重炮'],
  berserker: ['巨剑', '太刀', '钝器', '血刃'],
  priest: ['十字架', '圣光十字架', '祝福十字架', '天启十字架'],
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

// DNF 式属性分工：普通词条池只有基础属性（主属性/攻击/暴击/速度/生命/防御），
// 技能攻击力、冷却缩减不在池内——它们是「特殊属性」，只来自套装阶梯、
// 神话/无限/安图恩特效，以及史诗以上小概率的稀有词条（见 rollAffixes 末尾）。
interface PoolRow { stat: StatKey; min: number; max: number; slots?: EquipSlot[]; minRarity?: Rarity; pool?: boolean }
const RARITY_ORDER: Rarity[] = ['common', 'advanced', 'rare', 'unique', 'epic', 'mythic', 'infinite']
const STAT_POOL: PoolRow[] = [
  { stat: 'str', min: 8, max: 20 },
  { stat: 'intel', min: 8, max: 20 },
  { stat: 'patk', min: 10, max: 28 },
  { stat: 'critRate', min: 0.012, max: 0.034 },
  { stat: 'critDmg', min: 0.05, max: 0.14 },
  { stat: 'atkSpeed', min: 0.025, max: 0.07 },
  { stat: 'moveSpeed', min: 0.025, max: 0.06 },
  { stat: 'hp', min: 36, max: 110 },
  { stat: 'mp', min: 18, max: 55 },
  { stat: 'defense', min: 4, max: 12 },
  // 装备四池（黄白爆+属强，2026-12-23 中改）：同类加算稀释、异类乘算。
  // 部位分工学 DNF：白字在武器/首饰/辅助，黄字在项链/辅助/上衣，属强在首饰/辅助；
  // 防具主体不堆增伤池。数值按品级缩放（pool 行不吃等级 mul），单条白字 3–8% 封顶。
  { stat: 'addDmg', min: 0.025, max: 0.05, slots: ['weapon', 'ring', 'bracelet', 'sub'], minRarity: 'advanced', pool: true },
  { stat: 'dmgUp', min: 0.02, max: 0.04, slots: ['necklace', 'sub', 'top'], minRarity: 'rare', pool: true },
  { stat: 'elem', min: 6, max: 13, slots: ['bracelet', 'necklace', 'sub'], minRarity: 'rare', pool: true },
]

const GROW = new Set<StatKey>(['str', 'intel', 'patk', 'hp', 'mp', 'defense'])

/** 品级概率表与 Boss 升品概率：实际掉落与 farming.ts 分解期望模型共用。 */
export const RARITY_TABLES: number[][] = [
  [0.59, 0.28, 0.1, 0.018, 0.012],
  [0.38, 0.32, 0.18, 0.08, 0.04],
  [0.18, 0.28, 0.31, 0.16, 0.07],
]
export const BOSS_RARITY_UPGRADES = {
  epic: (luck: number) => (luck >= 2 ? 0.3 : luck === 1 ? 0.16 : 0.07),
  mythic: (luck: number) => (luck >= 2 ? 0.05 : luck === 1 ? 0.02 : 0.008),
  infinite: (luck: number) => (luck >= 2 ? 0.025 : luck === 1 ? 0.008 : 0.003),
}

export function rollRarity(rng: () => number, luck: number): Rarity {
  // 史诗品级是史诗防具套的唯一掉落门槛：旧表普通 0.2%/困难 2% 使套件几乎不见天日
  // （普通一局期望 0.07 件）。上调普通/困难、深渊微降配合套件转化率上调，
  // 校准后一局期望套件：普通≈0.15、困难≈0.5、深渊≈1.0。
  const t = RARITY_TABLES[Math.max(0, Math.min(2, luck))]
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

/**
 * DNF 式栏位分工（基础属性）：
 * - 武器：物理/魔法攻击力 + 力量/智力 + 暴击率/暴击伤害，核心输出全在武器上。
 * - 防具（头肩/上衣/下装/腰带/鞋）：主属性 + 生命/防御（鞋带移动速度），
 *   不带技能伤害/冷却类增益。
 * - 首饰：手镯主属性+攻击、项链主属性+魔力/生命、戒指暴击；辅助装备攻击向。
 * 技能攻击力/冷却缩减/全伤害% 是特殊属性，只出现在套装阶梯、神话/无限/
 * 安图恩特效与稀有词条上。旧存档装备的 base/affixes 已固化在存档里，
 * 不受新公式影响；新掉落/制造按新体系，战斗力对比走同一 itemStats。
 */
function baseFor(slot: EquipSlot, rarity: Rarity, level: number, classId?: string): Partial<StatBlock> {
  const m = RARITY_MUL[rarity]
  const L = 0.7 + level * 0.055
  // 主属性（力量/智力）等级缩放：Lv10=1.0 不变、Lv25=1.3、Lv30=1.4。
  // 此前主属性只乘品级倍率，高等级新掉落与低等级存货主属性无差别。
  // 仅新掉落/新制造生效；旧存档装备 base 已固化，不受影响。
  const mainMul = 0.8 + level * 0.02
  const magic = classId === 'nen' || classId === 'priest'
  const main: StatKey = magic ? 'intel' : 'str'
  const pct = (v: number) => Math.round(v * m * 1000) / 1000
  switch (slot) {
    case 'weapon':
      // 女气功走魔法路线：武器给智力而非力量（patk 按 0.75 折算进魔法攻击）。
      return classId === 'priest'
        ? { patk: Math.round(34 * m * L), intel: Math.round(22 * m * mainMul), critRate: pct(0.009), critDmg: pct(0.02) }
        : classId === 'nen'
          ? { patk: Math.round(36 * m * L), intel: Math.round(26 * m * mainMul), critRate: pct(0.009), critDmg: pct(0.02) }
          : { patk: Math.round(40 * m * L), str: Math.round(16 * m * mainMul), critRate: pct(0.009), critDmg: pct(0.02) }
    case 'shoulder':
      return { hp: Math.round(48 * m * L), defense: Math.round(6 * m * L), [main]: Math.round(12 * m * mainMul) }
    case 'top':
      return { hp: Math.round(72 * m * L), defense: Math.round(8 * m * L), [main]: Math.round(11 * m * mainMul) }
    case 'bottom':
      return { hp: Math.round(56 * m * L), defense: Math.round(6 * m * L), [main]: Math.round(9 * m * mainMul) }
    case 'belt':
      return { hp: Math.round(40 * m * L), defense: Math.round(5 * m * L), [main]: Math.round(11 * m * mainMul), mp: Math.round(18 * m * L) }
    case 'shoes':
      return { moveSpeed: Math.round((0.035 + 0.012 * m) * 1000) / 1000, [main]: Math.round(10 * m * mainMul), defense: Math.round(4 * m * L) }
    case 'bracelet':
      return { patk: Math.round(14 * m * L), [main]: Math.round(10 * m * mainMul), critRate: pct(0.008), hp: Math.round(24 * m * L) }
    case 'necklace':
      return { [main]: Math.round(15 * m * mainMul), mp: Math.round(32 * m * L), hp: Math.round(30 * m * L) }
    case 'ring':
      return { critRate: pct(0.014), critDmg: pct(0.05), [main]: Math.round(8 * m * mainMul) }
    case 'sub':
      // 辅助装备（DNF 左槽）：纯攻击向，不带防御；特殊增益只来自贪食套阶梯等特效。
      return magic
        ? { patk: Math.round(16 * m * L), intel: Math.round(18 * m * mainMul), critRate: pct(0.006) }
        : { patk: Math.round(20 * m * L), str: Math.round(14 * m * mainMul), critRate: pct(0.006) }
  }
}

function rollAffixes(rng: () => number, rarity: Rarity, level: number, classId?: string, slot?: EquipSlot): AffixLine[] {
  const count = { common: 1, advanced: 2, rare: 2, unique: 3, epic: 3, mythic: 4, infinite: 5 }[rarity]
  const mul = (0.75 + level * 0.03) * (0.85 + RARITY_MUL[rarity] * 0.18)
  const used = new Set<StatKey>()
  const lines: AffixLine[] = []
  const pool = STAT_POOL.filter((p) =>
    (!p.slots || (slot !== undefined && p.slots.includes(slot))) &&
    (!p.minRarity || RARITY_ORDER.indexOf(rarity) >= RARITY_ORDER.indexOf(p.minRarity)))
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
    // 四池词条只按品级缩放（普通 0.55 → 无限 1.45），不吃等级 mul，
    // 否则 Lv.25 史诗单条白字会冲到 13% 打穿全身预算（白字 ~38%/黄字 ~30%/属强 ~110）。
    value *= row.pool ? { common: 0.55, advanced: 0.7, rare: 0.85, unique: 1, epic: 1.15, mythic: 1.3, infinite: 1.45 }[rarity] : mul
    if (value >= 1) value = Math.round(value)
    else value = Math.round(value * 1000) / 1000
    lines.push({ stat: row.stat, value })
  }
  // 稀有词条（特殊属性）：史诗以上小概率把最后一条词条换成技能攻击力/冷却缩减，
  // 数值克制且不随等级膨胀——这是散件能摸到特殊属性的唯一途径。
  const rareChance = { common: 0, advanced: 0, rare: 0, unique: 0, epic: 0.12, mythic: 0.18, infinite: 0.22 }[rarity]
  if (lines.length && rng() < rareChance) {
    lines[lines.length - 1] = rng() < 0.55
      ? { stat: 'skillAtk', value: Math.round((0.025 + rng() * 0.02) * 1000) / 1000 }
      : { stat: 'cdr', value: Math.round((0.02 + rng() * 0.015) * 1000) / 1000 }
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

/** 分地下城神话倾向：森林霸主/不朽、工厂处刑/风暴、冰雪时滞、熔火星陨/血怒权重×4。 */
export const MYTHIC_DUNGEON_AFFINITY: Record<string, string[]> = {
  forest: ['mythic_overlord', 'mythic_immortal'],
  factory: ['mythic_executioner', 'mythic_tempest'],
  frost: ['mythic_timewarp'],
  ember: ['mythic_meteor', 'mythic_crimson'],
}

export function createRandomItem(opts: {
  level: number
  rarity?: Rarity
  slot?: EquipSlot
  luck?: number
  rng?: () => number
  boss?: boolean
  /** 掉落恒为当前职业：独立装备包下跨职业掉落会被归仓到其他职业背包，玩家感知为「装备丢了」。 */
  classId?: string
  /** 分地下城掉落倾向：不同图神话特效/无限套权重不同。 */
  dungeonId?: string
}): Item {
  const classes = ['launcher', 'berserker', 'priest', 'nen']
  const owner = opts.classId && classes.includes(opts.classId) ? opts.classId : 'launcher'
  const rng = opts.rng ?? Math.random
  let rarity = opts.rarity ?? rollRarity(rng, opts.luck ?? 0)
  if (opts.boss && (rarity === 'common' || rarity === 'advanced')) rarity = 'rare'
  if (opts.boss && rng() < BOSS_RARITY_UPGRADES.epic(opts.luck ?? 0)) rarity = 'epic'
  if (opts.boss && rng() < BOSS_RARITY_UPGRADES.mythic(opts.luck ?? 0)) rarity = 'mythic'
  if (opts.boss && rng() < BOSS_RARITY_UPGRADES.infinite(opts.luck ?? 0)) rarity = 'infinite'
  const slots: EquipSlot[] = ['weapon', 'shoulder', 'top', 'bottom', 'belt', 'shoes', 'bracelet', 'necklace', 'ring', 'sub']
  const slot = opts.slot ?? pick(rng, slots)
  if (rarity === 'mythic') {
    const mythicPool = MYTHICS.filter((m) => m.slot !== 'weapon' || m.classId === owner)
    const fav = MYTHIC_DUNGEON_AFFINITY[opts.dungeonId ?? ''] ?? []
    const weighted: MythicDef[] = []
    for (const m of mythicPool) {
      weighted.push(m)
      if (fav.includes(m.special)) weighted.push(m, m, m)
    }
    const def = pick(rng, weighted.length ? weighted : MYTHICS)
    return craftItem({
      name: def.name, slot: def.slot, rarity, level: opts.level, classId: def.slot === 'weapon' ? owner : undefined,
      base: baseFor(def.slot, rarity, opts.level, owner),
      affixes: rollAffixes(rng, rarity, opts.level, owner, def.slot),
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
      affixes: rollAffixes(rng, rarity, opts.level, owner, def.slot),
      special: rollSpecial(rng, rarity),
      flavor: voidSet ? '毕业装备：单件属性冠绝全品级，虚空在甲胄里低语，集齐七件它才会回答。' : '毕业装备：单件属性冠绝全品级，集齐七件激活「永恒回响」。', icon: def.icon,
    })
  }
  // 掉落职业恒为当前职业（此前 15% 随机他职业：独立装备包上线后，
  // 女圣职刷出的女气功武器/套件被归仓进女气功背包，看起来像装备丢了；
  // 且通用件按他职业生成基础属性/词条偏向，死属性件却留在当前包）。
  const dropClass = owner
  // DNF 式史诗防具套：只在史诗品级掉落（深渊/Boss 史诗率最高，是主要来源），
  // 史诗防具位 85% 出本职业史诗套件（套件恒为当前职业）；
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
    weapon: { launcher: '史诗·裁决重炮', berserker: '史诗·裁决巨剑', priest: '史诗·裁决十字架', nen: '史诗·裁决臂铠' }[dropClass] ?? '史诗·裁决之器', top: '史诗·荣耀战衣', bottom: '史诗·铁壁护腿', shoes: '史诗·疾风之翼',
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
    affixes: rollAffixes(rng, rarity, opts.level, dropClass, slot),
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
    affixes: rollAffixes(rng, 'mythic', level, classId, def.slot),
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
    affixes: rollAffixes(rng, 'infinite', level, classId, piece.slot),
    special: rollSpecial(rng, 'infinite'),
    flavor: voidSet ? '毕业装备：单件属性冠绝全品级，虚空在甲胄里低语，集齐七件它才会回答。' : '毕业装备：单件属性冠绝全品级，集齐七件激活「永恒回响」。', icon: piece.icon,
  })
}

/**
 * 安图恩毕业装生成：品级 infinite（单件属性顶级），基础属性再 ×1.15，
 * 荒古武器带魔能特效，贪食件带套装 id。掉落与魔能石兑换同规格。
 */
function antonBase(slot: EquipSlot, level: number, classId: string): Partial<StatBlock> {
  const base = baseFor(slot, 'infinite', level, classId)
  const out: Partial<StatBlock> = {}
  for (const [k, v] of Object.entries(base) as [StatKey, number][]) {
    out[k] = v >= 1 ? Math.round(v * 1.15) : Math.round(v * 1.15 * 1000) / 1000
  }
  return out
}

export function createAntonWeapon(def: AntonWeaponDef, level: number, rng: () => number = Math.random): Item {
  return craftItem({
    name: def.name, slot: 'weapon', rarity: 'infinite', level, classId: def.classId,
    base: antonBase('weapon', level, def.classId),
    affixes: rollAffixes(rng, 'infinite', level, def.classId, 'weapon'),
    special: 'anton_magic', flavor: def.flavor, icon: def.icon,
  })
}

export function antonWeaponFor(classId: string): AntonWeaponDef {
  return ANTON_WEAPONS.find((w) => w.classId === classId) ?? ANTON_WEAPONS[0]
}

export function createAntonGreed(
  piece: { slot: EquipSlot; name: string; icon: string },
  level: number, classId: string, rng: () => number = Math.random,
): Item {
  return craftItem({
    name: piece.name, slot: piece.slot, rarity: 'infinite', level, setId: ANTON_GREED_SET_ID,
    base: antonBase(piece.slot, level, classId),
    affixes: rollAffixes(rng, 'infinite', level, classId, piece.slot),
    special: rollSpecial(rng, 'infinite'),
    flavor: '安图恩团本毕业：贪食之力在甲胄里低吼，集齐五件它便开始进食。', icon: piece.icon,
  })
}

export function randomAntonGreed(level: number, classId: string, rng: () => number = Math.random): Item {
  return createAntonGreed(pick(rng, ANTON_GREED_PIECES), level, classId, rng)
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
    // 词条按套装职业偏向（女气功偏智力），与随机掉落一致。套件只留 2 条：
    // 取首条+末条——稀有词条（技能攻击力/冷却）替换的是末条，
    // 直接 slice(0,2) 会把史诗套件的稀有词条永远切掉。
    affixes: (() => {
      const lines = rollAffixes(rng, useRarity, level, piece.classId ?? SETS.find((x) => x.id === piece.setId)?.classId, piece.slot)
      return lines.length > 2 ? [lines[0], lines[lines.length - 1]] : lines
    })(),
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

export interface DismantleYield { gold: number; stones: number; cubes: number; shards: number; cores: number; ice: number; ember: number; void: number; magic: number }

export function dismantleYield(item: Item): DismantleYield {
  // 迁移复制件分解零产出：拆包时四职业各复制一份穿戴，若可分解等于凭空四倍材料。
  if (item.migratedCopy) return { gold: 0, stones: 0, cubes: 0, shards: 0, cores: 0, ice: 0, ember: 0, void: 0, magic: 0 }
  const r = { common: 1, advanced: 2, rare: 4, unique: 7, epic: 12, mythic: 30, infinite: 40 }[item.rarity]
  const anton = item.special === 'anton_magic' || item.setId === ANTON_GREED_SET_ID
  return {
    // 安图恩件单独结算：金币/强化石克制，避免「魔能石兑换→分解」套利。
    // 分解是搬砖材料来源之一，但不能成为绕过制造周期的高速线：旧表一局
    // 全分解约 153 强化石/20 碎片/14 结晶。现压到低品级主要给金币与少量
    // 强化石，高品级才给碎片/核心/结晶；Lv.25 史诗金币 300、神话 750、
    // 无限 1000，均远低于制造成本。强化返还 2*r*enhance 低于 +1 成本 180。
    gold: anton ? (item.special === 'anton_magic' ? 4000 : 1600) + 120 * item.enhance
      : Math.round(r * item.level + 2 * item.enhance * r),
    stones: anton ? 8 + item.enhance
      : { common: 0, advanced: 1, rare: 1, unique: 2, epic: 3, mythic: 5, infinite: 6 }[item.rarity] + item.enhance,
    cubes: item.rarity === 'mythic' || item.rarity === 'infinite' ? 2 : item.rarity === 'epic' ? 1 : 0,
    // 制造材料：史诗套件 1 碎片、神话 2 碎片、无限 2 碎片，低品级不产出。
    // 无限装备分解不返还核心，避免重复件把无限套周期压到区间以下。
    // 通用史诗只给强化石/结晶/金币，避免挑战靠掉装数量在碎片上反超材料路线。
    // 安图恩装备虽为 infinite 品级，只返还魔能石（见下），不产神话碎片/无限核心，
    // 否则通关保底贪食件分解即可白嫖无限套制造材料。
    shards: anton ? 0
      : item.rarity === 'infinite' ? 2
        : item.rarity === 'mythic' ? 2
          : item.rarity === 'epic' && SETS.find((s) => s.id === item.setId)?.epic ? 1 : 0,
    cores: 0,
    // 特色材料：按特效/套装分解产出对应材料，返还远低于新制造成本
    //（神话特色 10/虚空 15、无限永恒冰火各 8、虚空套虚空 25）。
    ice: item.special === 'mythic_executioner' || item.special === 'mythic_tempest' ? 1 : item.setId === INFINITY_SET_ID ? 1 : 0,
    ember: item.special === 'mythic_overlord' || item.special === 'mythic_immortal' ? 1 : item.setId === INFINITY_SET_ID ? 1 : 0,
    void: item.setId === INFINITY_VOID_SET_ID ? 2
      : item.special === 'mythic_meteor' || item.special === 'mythic_timewarp' || item.special === 'mythic_crimson' ? 1 : 0,
    // 安图恩装备分解返还魔能石（荒古武器 10、贪食件 4）。
    magic: item.special === 'anton_magic' ? 10 : item.setId === ANTON_GREED_SET_ID ? 4 : 0,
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
  if (item.setId && item.setId !== INFINITY_SET_ID && item.setId !== INFINITY_VOID_SET_ID && item.setId !== ANTON_GREED_SET_ID) return `set-${item.setId.replace(/_/g, '-')}-${item.slot}`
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
