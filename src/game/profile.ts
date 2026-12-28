import { BAG_MAX, SAVE_KEY } from './consts'
import { CLASSES, getClass } from './data/classes'
import { SETS } from './data/sets'
import { createAntonGreed, createAntonWeapon, createEpicSetItem, createInfinityItem, createMythicItem, craftItem, dismantleYield, type DismantleYield } from './data/items'
import type { SetPiece } from './data/sets'
import { computeStats, type Computed } from './engine/stats'
import { ANTON_GREED_COST, ANTON_WEAPON_COST, LEVEL_MILESTONES, infinityCraftCost, milestonePoints, mythicCraftCost, POINTS_PER_LEVEL, SKILL_LV_MAX, type AntonWeaponDef, type CraftCost, type MythicDef } from './data/progression'
import { PASSIVE_LV_MAX } from './data/passives'
import {
  ABYSS_TICKET_COST,
  EXCHANGE_OFFERS,
  applyExchange,
  canExchange,
  EPIC_CRAFT_COST,
  formatWallet,
  resolveTarget,
  type ExchangeOffer,
  type TargetDef,
  type Wallet,
} from './data/farming'
import type { EquipSlot, Item, Rarity } from './types'
import { SLOT_ORDER } from './types'

export interface Settings {
  volume: number
  muted: boolean
  musicVolume: number
  musicMuted: boolean
  wasd: boolean
  autoPickup: boolean
  shake: boolean
}

export interface SaveData {
  version: 1
  classId: string
  level: number
  exp: number
  gold: number
  stones: number
  cubes: number
  /** 当前职业装备（旧版字段，保留兼容导出/回滚；新版以 gear 为准） */
  equip: Record<EquipSlot, Item | null>
  bag: Item[]
  /** 每职业独立装备包：classId -> { equip, bag }。旧存档无此字段，载入时迁移拆分。 */
  gear?: Record<string, GearPack>
  settings: Settings
  clears: Record<string, number>
  bestRank: Record<string, string>
  skillLevels?: Record<string, Record<string, number>>
  /** 被动加点（classId -> passiveId -> 已投入点数，0=免费1级；旧存档无此字段默认空） */
  passiveLevels?: Record<string, Record<string, number>>
  /** 制造材料（旧存档无此字段，默认 0） */
  mythicShards?: number
  infinityCores?: number
  iceCores?: number
  emberEssence?: number
  voidShards?: number
  /** 安图恩魔能石（旧存档无此字段，默认 0） */
  magicStones?: number
  /** 深渊门票（共享材料；旧存档默认 0） */
  abyssTickets?: number
  /** 已付费但尚未遇到的保证裂缝（提前返回/失败时保留，下一次非安图恩副本兑现） */
  pendingAbyssRift?: boolean
  /** 追踪的目标装备 id（旧存档默认无） */
  trackedTargetId?: string | null
  /** 制造周期拉长时的一次性材料重置标记；无标记的旧存档首次载入清材料。 */
  materialResetV1?: boolean
}

const RANK_ORDER = ['C', 'B', 'A', 'S', 'SS', 'SSS']

/** 一个职业的独立装备包：自己的穿戴栏 + 自己的背包，互不共享。 */
export interface GearPack {
  equip: Record<EquipSlot, Item | null>
  bag: Item[]
}

export const PLAYABLE_CLASSES = CLASSES.filter((c) => c.playable).map((c) => c.id)

const STARTER_WEAPON: Record<string, { name: string; icon: string }> = {
  launcher: { name: '制式·手炮', icon: 'base-weapon' },
  berserker: { name: '制式·巨剑', icon: 'base-weapon-berserker' },
  priest: { name: '制式·大十字架', icon: 'base-weapon-priest' },
  nen: { name: '制式·念气手套', icon: 'base-weapon-nen' },
}

function starterWeapon(classId: string, level: number): Item {
  const st = STARTER_WEAPON[classId] ?? STARTER_WEAPON.launcher
  return craftItem({
    uid: `starter-${classId}`, name: st.name, slot: 'weapon', rarity: 'rare',
    level, classId, icon: st.icon,
    base: classId === 'nen' || classId === 'priest'
      ? { patk: 62, intel: 16, critRate: 0.02 }
      : { patk: 70, str: 10, critRate: 0.02 },
    affixes: [{ stat: 'critRate', value: 0.03 }],
  })
}

function emptyPack(): GearPack {
  return { equip: emptyEquip(), bag: [] }
}

/** 装备归属职业：显式 classId 优先，其次套装所属职业；无标记为通用件。 */
export function itemOwnerClass(item: Item): string | null {
  if (item.classId && PLAYABLE_CLASSES.includes(item.classId)) return item.classId
  const set = item.setId ? SETS.find((x) => x.id === item.setId) : undefined
  return set && PLAYABLE_CLASSES.includes(set.classId) ? set.classId : null
}

const MAGIC_CLASSES = new Set(['nen', 'priest'])

/**
 * 旧存档拆包时给其他职业复制一份穿戴：保留品级/强化/词条/特效，
 * 武器与套装按目标职业适配（换武器名/图标、异职业套装去 setId、力智互换），
 * 标记 migratedCopy，分解零产出防套利。
 */
function cloneForClass(item: Item, fromClass: string, toClass: string): Item {
  const swapMain = MAGIC_CLASSES.has(fromClass) !== MAGIC_CLASSES.has(toClass)
  const swapKey = (k: string) => (swapMain && k === 'str' ? 'intel' : swapMain && k === 'intel' ? 'str' : k)
  const base: Item['base'] = {}
  for (const [k, v] of Object.entries(item.base)) (base as Record<string, number>)[swapKey(k)] = v as number
  const set = item.setId ? SETS.find((x) => x.id === item.setId) : undefined
  const keepSet = !set || set.classId === toClass
  const clone: Item = {
    ...item,
    uid: `${item.uid}-copy-${toClass}`,
    base,
    affixes: item.affixes.map((a) => ({ stat: swapKey(a.stat) as typeof a.stat, value: a.value })),
    setId: keepSet ? item.setId : undefined,
    classId: item.slot === 'weapon' || item.classId ? toClass : undefined,
    migratedCopy: true,
  }
  if (item.slot === 'weapon' && item.classId !== toClass) {
    const noun = { launcher: '重炮', berserker: '巨剑', priest: '大十字架', nen: '臂铠' }[toClass] ?? '武器'
    const prefix = { common: '老旧', advanced: '制式', rare: '秘银', unique: '天界', epic: '史诗', mythic: '神话', infinite: '无限' }[item.rarity]
    clone.name = `${prefix}·${noun}`
    clone.icon = toClass === 'launcher' ? (item.rarity === 'epic' ? 'epic-weapon' : 'base-weapon')
      : `${item.rarity === 'epic' ? 'epic' : 'base'}-weapon-${toClass}`
    clone.flavor = '装备按职业拆分时为该职业适配的武器。'
  }
  return clone
}

function emptyEquip(): Record<EquipSlot, Item | null> {
  return { weapon: null, shoulder: null, top: null, bottom: null, belt: null, shoes: null, bracelet: null, necklace: null, ring: null, sub: null }
}

function defaultSettings(): Settings {
  return { volume: 0.7, muted: false, musicVolume: 0.55, musicMuted: false, wasd: false, autoPickup: false, shake: true }
}

export class Profile {
  rev = 0
  classId = 'launcher'
  level = 10
  exp = 40
  gold = 8600
  stones = 48
  cubes = 8
  mythicShards = 0
  infinityCores = 0
  iceCores = 0
  emberEssence = 0
  voidShards = 0
  magicStones = 0
  abyssTickets = 0
  pendingAbyssRift = false
  trackedTargetId: string | null = null
  materialResetV1 = false
  /** 每职业独立装备包（穿戴+背包）。金币/材料/等级/技能点仍全职业共享。 */
  gear: Record<string, GearPack> = Object.fromEntries(PLAYABLE_CLASSES.map((id) => [id, emptyPack()]))
  /** 当前职业装备包。 */
  pack(classId: string = this.classId): GearPack {
    if (!this.gear[classId]) this.gear[classId] = emptyPack()
    return this.gear[classId]
  }
  /** 当前职业穿戴栏（城镇/面板/战斗力/打造分解都走这里，天然按当前职业隔离）。 */
  get equip(): Record<EquipSlot, Item | null> { return this.pack().equip }
  set equip(v: Record<EquipSlot, Item | null>) { this.pack().equip = v }
  /** 当前职业背包。 */
  get bag(): Item[] { return this.pack().bag }
  set bag(v: Item[]) { this.pack().bag = v }
  settings: Settings = defaultSettings()
  clears: Record<string, number> = {}
  bestRank: Record<string, string> = {}
  /** classId -> skillId -> invested points */
  skillLevels: Record<string, Record<string, number>> = {}
  /** classId -> passiveId -> invested points (0 = free Lv.1) */
  passiveLevels: Record<string, Record<string, number>> = {}
  notice = ''
  private listeners = new Set<() => void>()

  constructor() {
    if (!this.load()) this.newGame()
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  touch(save = true): void {
    this.rev++
    if (save) this.save()
    for (const fn of this.listeners) fn()
  }

  stats(): Computed {
    return computeStats(this.classId, this.level, this.equip)
  }

  setClass(id: string): void {
    const def = getClass(id)
    if (!def.playable || def.id === this.classId) return
    // 装备按职业隔离：切换只换到该职业自己的装备包，不再卸武器/共享穿戴。
    this.classId = def.id
    this.ensureWeapon(def.id)
    this.notice = `已切换为${def.name}（装备包：${def.name}专属）`
    this.touch()
  }

  /** 该职业包没有武器时，先从其背包找本职业武器，没有则发制式武器，避免裸奔。 */
  private ensureWeapon(classId: string): void {
    const pack = this.pack(classId)
    if (pack.equip.weapon) return
    const idx = pack.bag.findIndex((i) => i.slot === 'weapon' && (!i.classId || i.classId === classId))
    if (idx >= 0) pack.equip.weapon = pack.bag.splice(idx, 1)[0]
    else pack.equip.weapon = starterWeapon(classId, this.level)
  }

  expMax(): number {
    // 经验曲线压平：旧 70*level^1.35（Lv20→21 需 3995，20→25 约 15 局熔火困难）
    // 改为 55*level^1.22（Lv20→21 约 2126，20→25 约 8 局）。
    // 旧存档 exp 若超过新上限，下次 gainExp 的 while 循环会正常连升，不溢出。
    return Math.round(55 * Math.pow(this.level, 1.22))
  }

  newGame(): void {
    this.classId = 'launcher'
    this.level = 10
    this.exp = 40
    this.gold = 8600
    this.stones = 48
    this.cubes = 8
    this.mythicShards = 0
    this.infinityCores = 0
    this.iceCores = 0
    this.emberEssence = 0
    this.voidShards = 0
    this.magicStones = 0
    this.abyssTickets = 0
    this.pendingAbyssRift = false
    this.trackedTargetId = null
    // 新档直接带重置标记：保留新手初始强化石/净化结晶，之后获得的材料不清。
    this.materialResetV1 = true
    this.settings = defaultSettings()
    this.clears = {}
    this.bestRank = {}
    this.gear = Object.fromEntries(PLAYABLE_CLASSES.map((id) => [id, emptyPack()]))
    for (const id of PLAYABLE_CLASSES) if (id !== 'launcher') this.pack(id).equip.weapon = starterWeapon(id, 10)
    this.equip.weapon = craftItem({
      uid: 'starter-weapon',
      name: '钢铁洪流·灭世重炮',
      slot: 'weapon',
      rarity: 'epic',
      level: 10,
      enhance: 3,
      setId: 'steel',
      classId: 'launcher',
      flavor: '弹链如瀑，枪口从不冷却。',
      base: { patk: 128, str: 18, critRate: 0.03, critDmg: 0.08 },
      affixes: [
        { stat: 'critRate', value: 0.035 },
        { stat: 'str', value: 14 },
      ],
      special: 'micro_missiles',
    })
    this.equip.top = craftItem({
      uid: 'starter-top',
      name: '制式·风衣',
      slot: 'top',
      rarity: 'advanced',
      level: 10,
      enhance: 1,
      base: { hp: 140, defense: 12, str: 6 },
      affixes: [{ stat: 'hp', value: 40 }],
    })
    this.equip.shoes = craftItem({
      uid: 'starter-shoes',
      name: '改良·战靴',
      slot: 'shoes',
      rarity: 'advanced',
      level: 10,
      base: { moveSpeed: 0.06, str: 6, defense: 6 },
      affixes: [{ stat: 'moveSpeed', value: 0.03 }],
    })
    this.equip.bracelet = craftItem({
      uid: 'starter-bracelet',
      name: '秘银·护腕',
      slot: 'bracelet',
      rarity: 'rare',
      level: 10,
      base: { patk: 22, critRate: 0.02 },
      affixes: [
        { stat: 'critRate', value: 0.02 },
        { stat: 'patk', value: 10 },
      ],
      special: 'crit_cdr',
    })
    this.equip.necklace = craftItem({
      uid: 'starter-neck',
      name: '量子矩阵·坍缩吊坠',
      slot: 'necklace',
      rarity: 'unique',
      level: 10,
      setId: 'quantum',
      flavor: '吊坠里关着一小块不肯安静的星核。',
      base: { patk: 12, mp: 90, str: 18 },
      affixes: [{ stat: 'mp', value: 30 }],
      special: 'dot_amp',
    })
    this.bag = [
      craftItem({
        uid: 'bag-steel-top',
        name: '钢铁洪流·防弹风衣',
        slot: 'top',
        rarity: 'unique',
        level: 10,
        setId: 'steel',
        flavor: '风衣夹层缝着备用弹匣。',
        base: { hp: 180, defense: 20, str: 12 },
        affixes: [{ stat: 'defense', value: 6 }],
        special: 'low_hp_sa',
      }),
      craftItem({
        uid: 'bag-steel-bottom',
        name: '钢铁洪流·弹链长裤',
        slot: 'bottom',
        rarity: 'unique',
        level: 10,
        setId: 'steel',
        flavor: '每一步都带着黄铜的响声。',
        base: { hp: 140, defense: 16, atkSpeed: 0.05 },
        affixes: [{ stat: 'atkSpeed', value: 0.03 }],
        special: 'crit_cdr',
      }),
      craftItem({
        uid: 'bag-epic-ring',
        name: '星界·裁决指环',
        slot: 'ring',
        rarity: 'epic',
        level: 10,
        flavor: '每一次命中都像被星光点名。',
        base: { critRate: 0.045, critDmg: 0.14, str: 14 },
        affixes: [
          { stat: 'critDmg', value: 0.08 },
          { stat: 'critRate', value: 0.025 },
        ],
        special: 'chain_lightning',
      }),
      craftItem({
        uid: 'bag-molten-shoes',
        name: '熔核步行者·助推战靴',
        slot: 'shoes',
        rarity: 'unique',
        level: 10,
        setId: 'molten',
        flavor: '靴跟里嵌着一枚不肯熄灭的炉心。',
        base: { moveSpeed: 0.08, str: 10, defense: 8 },
        affixes: [{ stat: 'moveSpeed', value: 0.02 }],
        special: 'kill_heal',
      }),
      craftItem({
        uid: 'bag-common-gun',
        name: '老旧·手炮',
        slot: 'weapon',
        rarity: 'common',
        level: 8,
        base: { patk: 36, str: 4 },
        affixes: [{ stat: 'patk', value: 6 }],
      }),
      craftItem({
        uid: 'bag-charge',
        name: '幽林·粒子炮',
        slot: 'weapon',
        rarity: 'rare',
        level: 10,
        base: { patk: 70, str: 8 },
        affixes: [
          { stat: 'patk', value: 16 },
          { stat: 'critRate', value: 0.025 },
        ],
        special: 'charge_boost',
      }),
    ]
    this.notice = ''
    this.touch()
  }

  find(id: string): { item: Item; where: 'bag' | EquipSlot } | null {
    for (const slot of SLOT_ORDER) {
      const it = this.equip[slot]
      if (it?.uid === id) return { item: it, where: slot }
    }
    const item = this.bag.find((i) => i.uid === id)
    return item ? { item, where: 'bag' } : null
  }

  equipItem(id: string): void {
    const idx = this.bag.findIndex((i) => i.uid === id)
    if (idx < 0) return
    const item = this.bag[idx]
    const owner = itemOwnerClass(item)
    if (owner && owner !== this.classId) {
      this.notice = `这是${getClass(owner).name}的装备，当前职业无法装备（切到该职业的装备包使用）`
      this.touch()
      return
    }
    const prev = this.equip[item.slot]
    this.equip[item.slot] = item
    if (prev) this.bag[idx] = prev
    else this.bag.splice(idx, 1)
    this.notice = `已装备 ${item.name}`
    this.touch()
  }

  unequip(slot: EquipSlot): void {
    const it = this.equip[slot]
    if (!it) return
    if (this.bag.length >= BAG_MAX) {
      this.notice = '背包已满'
      this.touch()
      return
    }
    this.equip[slot] = null
    this.bag.push(it)
    this.notice = `已卸下 ${it.name}`
    this.touch()
  }

  /**
   * 掉落/拾取入仓：职业专属装备（武器/套装件）进对应职业的装备包，
   * 通用件进当前职业包。掉落已恒为当前职业，此归仓只作兜底
   * （旧存档迁移/异常来源的他职业件仍进对应包，不挤当前背包）。
   */
  addItem(item: Item): boolean {
    const owner = itemOwnerClass(item)
    if (owner && owner !== this.classId) {
      const pack = this.pack(owner)
      if (pack.bag.length < BAG_MAX) {
        pack.bag.push(item)
        this.notice = `${item.name} 已放入${getClass(owner).name}装备包`
        this.touch()
        return true
      }
      // 对应职业包也满了：落回当前包走满包自动分解逻辑，不丢件不卡拾取。
    }
    if (this.bag.length >= BAG_MAX) {
      // Never block pickup: auto-dismantle the least valuable bag item.
      // 价值不只看品级：安图恩件（稀缺掉落）> 神话 > 无限 > 史诗套件 > 其余，
      // 否则满包全是无限时新掉的荒古/贪食会因同品级被自己自动分解掉，
      // 而包里一件普通无限重复件本可让位。
      const rank: Record<Rarity, number> = { common: 1, advanced: 2, rare: 3, unique: 4, epic: 5, mythic: 6, infinite: 7 }
      const value = (i: Item) =>
        i.migratedCopy ? 0
        : i.special === 'anton_magic' || i.setId === 'anton_greed' ? 100
        : i.rarity === 'mythic' ? 85
        : i.rarity === 'infinite' ? 80
        : i.setId ? 50 + rank[i.rarity]
        : rank[i.rarity] * 10
      const sorted = [...this.bag].sort((a, b) => value(a) - value(b))
      const victim = sorted[0]
      if (victim && value(victim) < value(item)) {
        const y = this.dismantle(victim.uid)
        const mats = y ? [
          y.shards ? `神话碎片 +${y.shards}` : '',
          y.cores ? `无限核心 +${y.cores}` : '',
          y.ice ? `冰晶核心 +${y.ice}` : '',
          y.ember ? `熔火精华 +${y.ember}` : '',
          y.void ? `虚空残片 +${y.void}` : '',
          y.magic ? `魔能石 +${y.magic}` : '',
        ].filter(Boolean).join('，') : ''
        this.notice = `背包已满，自动分解 ${victim.name}${y ? `（${y.gold} 金币${mats ? `，${mats}` : ''}）` : ''}`
      } else {
        // 满包自动分解必须按正常分解全额产出入账（此前只给少量金币，
        // 史诗/神话/无限的材料被静默吞掉）。
        const y = dismantleYield(item)
        this.gold += y.gold
        this.stones += y.stones
        this.cubes += y.cubes
        this.mythicShards += y.shards
        this.infinityCores += y.cores
        this.iceCores += y.ice
        this.emberEssence += y.ember
        this.voidShards += y.void
        this.magicStones += y.magic
        const mats = [
          y.shards ? `神话碎片 +${y.shards}` : '',
          y.cores ? `无限核心 +${y.cores}` : '',
          y.ice ? `冰晶核心 +${y.ice}` : '',
          y.ember ? `熔火精华 +${y.ember}` : '',
          y.void ? `虚空残片 +${y.void}` : '',
          y.magic ? `魔能石 +${y.magic}` : '',
        ].filter(Boolean).join('，')
        this.notice = `背包已满，${item.name} 自动分解为 ${y.gold} 金币${mats ? `，${mats}` : ''}`
        this.touch()
        return true
      }
    }
    this.bag.push(item)
    this.touch()
    return true
  }

  /** One-click cleanup: dismantle everything below unique that is not equipped. */
  dismantleLow(): number {
    const rank: Record<Rarity, number> = { common: 1, advanced: 2, rare: 3, unique: 4, epic: 5, mythic: 6, infinite: 7 }
    const targets = this.bag.filter((i) => rank[i.rarity] <= 3).map((i) => i.uid)
    for (const id of targets) this.dismantle(id)
    if (targets.length) this.notice = `已分解 ${targets.length} 件低品级装备`
    this.touch()
    return targets.length
  }

  /** One-click cleanup: dismantle every unique (pink) item in the bag. */
  dismantlePink(): number {
    const targets = this.bag.filter((i) => i.rarity === 'unique').map((i) => i.uid)
    for (const id of targets) this.dismantle(id)
    if (targets.length) this.notice = `已分解 ${targets.length} 件粉装`
    this.touch()
    return targets.length
  }

  /** One-click cleanup: dismantle every item in the bag (equipped items untouched). */
  dismantleAll(): number {
    const targets = this.bag.map((i) => i.uid)
    for (const id of targets) this.dismantle(id)
    if (targets.length) this.notice = `已分解背包全部 ${targets.length} 件装备`
    this.touch()
    return targets.length
  }

  dismantle(id: string): DismantleYield | null {
    const idx = this.bag.findIndex((i) => i.uid === id)
    if (idx < 0) return null
    const item = this.bag[idx]
    const yield_ = dismantleYield(item)
    this.bag.splice(idx, 1)
    this.gold += yield_.gold
    this.stones += yield_.stones
    this.cubes += yield_.cubes
    this.mythicShards += yield_.shards
    this.infinityCores += yield_.cores
    this.iceCores += yield_.ice
    this.emberEssence += yield_.ember
    this.voidShards += yield_.void
    this.magicStones += yield_.magic
    const mats = [
      yield_.shards ? `神话碎片 +${yield_.shards}` : '',
      yield_.cores ? `无限核心 +${yield_.cores}` : '',
      yield_.ice ? `冰晶核心 +${yield_.ice}` : '',
      yield_.ember ? `熔火精华 +${yield_.ember}` : '',
      yield_.void ? `虚空残片 +${yield_.void}` : '',
      yield_.magic ? `魔能石 +${yield_.magic}` : '',
    ].filter(Boolean).join('，')
    this.notice = item.migratedCopy
      ? `已分解迁移复制装备 ${item.name}（复制件分解不产出材料）`
      : `分解获得 ${yield_.gold} 金币${mats ? `，${mats}` : ''}`
    this.touch()
    return yield_
  }

  /** 全部共享货币快照：结算差分、目标进度、兑换校验共用。 */
  wallet(): Wallet {
    return {
      gold: this.gold,
      stones: this.stones,
      cubes: this.cubes,
      shards: this.mythicShards,
      cores: this.infinityCores,
      ice: this.iceCores,
      ember: this.emberEssence,
      void: this.voidShards,
      magic: this.magicStones,
      tickets: this.abyssTickets,
    }
  }

  private setWallet(wallet: Wallet): void {
    this.gold = Math.max(0, Math.floor(wallet.gold))
    this.stones = Math.max(0, Math.floor(wallet.stones))
    this.cubes = Math.max(0, Math.floor(wallet.cubes))
    this.mythicShards = Math.max(0, Math.floor(wallet.shards))
    this.infinityCores = Math.max(0, Math.floor(wallet.cores))
    this.iceCores = Math.max(0, Math.floor(wallet.ice))
    this.emberEssence = Math.max(0, Math.floor(wallet.ember))
    this.voidShards = Math.max(0, Math.floor(wallet.void))
    this.magicStones = Math.max(0, Math.floor(wallet.magic))
    this.abyssTickets = Math.max(0, Math.floor(wallet.tickets))
  }

  /** 通用入账（翻牌/路线通关包/裂缝宝箱）：只接受非负增量。 */
  addWallet(delta: Partial<Wallet>): void {
    const wallet = this.wallet()
    let changed = false
    for (const key of Object.keys(wallet) as (keyof Wallet)[]) {
      const value = Math.max(0, Math.floor(delta[key] ?? 0))
      if (value > 0) {
        wallet[key] += value
        changed = true
      }
    }
    if (!changed) return
    this.setWallet(wallet)
    this.touch()
  }

  /** 地下城击杀掉落的制造材料直接入账。 */
  addMaterials(
    shards: number,
    cores: number,
    extra?: { ice?: number; ember?: number; void?: number; magic?: number; tickets?: number },
  ): void {
    this.addWallet({
      shards,
      cores,
      ice: extra?.ice ?? 0,
      ember: extra?.ember ?? 0,
      void: extra?.void ?? 0,
      magic: extra?.magic ?? 0,
      tickets: extra?.tickets ?? 0,
    })
  }

  /**
   * 保证裂缝扣费：优先兑现已付费的 pending，其次原子扣除门票。
   * 返回本次实际扣除的门票数；余额不足返回 -1 且不扣任何东西。
   */
  spendForGuaranteedRift(): number {
    if (this.pendingAbyssRift) {
      this.pendingAbyssRift = false
      this.touch()
      return 0
    }
    if (this.abyssTickets < ABYSS_TICKET_COST) return -1
    this.abyssTickets -= ABYSS_TICKET_COST
    this.touch()
    return ABYSS_TICKET_COST
  }

  /** 保证裂缝尚未遇到就提前返回/失败：把已付费保证保留到下一次非安图恩副本。 */
  restorePendingRift(): void {
    if (this.pendingAbyssRift) return
    this.pendingAbyssRift = true
    this.notice = '保证深渊裂缝尚未遇到，已保留到下一次非安图恩副本'
    this.touch()
  }

  setTrackedTarget(id: string | null): void {
    this.trackedTargetId = id && resolveTarget(id) ? id : null
    const target = resolveTarget(this.trackedTargetId)
    this.notice = target ? `已追踪目标：${target.name}` : '已取消目标追踪'
    this.touch()
  }

  trackedTarget(): TargetDef | null {
    return resolveTarget(this.trackedTargetId)
  }

  /** 目标是否已拥有：职业专属只查对应装备包，通用件查全部装备包并返回所在职业。 */
  ownedTarget(target: TargetDef): string | null {
    const classIds = target.classId ? [target.classId] : PLAYABLE_CLASSES
    for (const classId of classIds) {
      const pack = this.pack(classId)
      const items = [...Object.values(pack.equip).filter((i): i is Item => !!i), ...pack.bag]
      if (items.some((item) => item.name === target.name)) return classId
    }
    return null
  }

  exchange(offerId: string, times = 1): boolean {
    const offer: ExchangeOffer | undefined = EXCHANGE_OFFERS.find((o) => o.id === offerId)
    if (!offer || !canExchange(this.wallet(), offer, times)) {
      this.notice = '兑换材料不足'
      this.touch(false)
      return false
    }
    const next = applyExchange(this.wallet(), offer, times)
    if (!next) {
      this.notice = '兑换材料不足'
      this.touch(false)
      return false
    }
    this.setWallet(next)
    const cost = Object.fromEntries(Object.entries(offer.cost).map(([k, v]) => [k, (v ?? 0) * times]))
    const gain = Object.fromEntries(Object.entries(offer.gain).map(([k, v]) => [k, (v ?? 0) * times]))
    this.notice = `兑换成功：${formatWallet(cost)} → ${formatWallet(gain)}`
    this.touch()
    return true
  }

  canAfford(c: CraftCost): boolean {
    return this.mythicShards >= c.shards && this.infinityCores >= c.cores && this.stones >= c.stones
      && this.gold >= c.gold && this.iceCores >= c.ice && this.emberEssence >= c.ember && this.voidShards >= c.void && this.magicStones >= c.magic
      && this.bag.length < BAG_MAX
  }

  private payCost(c: CraftCost): void {
    this.mythicShards -= c.shards
    this.infinityCores -= c.cores
    this.stones -= c.stones
    this.gold -= c.gold
    this.iceCores -= c.ice
    this.emberEssence -= c.ember
    this.voidShards -= c.void
    this.magicStones -= c.magic
  }

  canCraftMythic(def?: MythicDef): boolean {
    return def ? this.canAfford(mythicCraftCost(def)) : this.bag.length < BAG_MAX
  }

  canCraftInfinity(piece?: { setId?: string }): boolean {
    return piece ? this.canAfford(infinityCraftCost(piece)) : this.bag.length < BAG_MAX
  }

  craftMythic(def: MythicDef): Item | null {
    if (this.bag.length >= BAG_MAX) { this.notice = '背包已满，无法制造'; this.touch(); return null }
    if (!this.canCraftMythic(def)) { this.notice = '制造材料不足'; this.touch(); return null }
    this.payCost(mythicCraftCost(def))
    const item = createMythicItem(def, this.level, this.classId)
    this.bag.push(item)
    this.notice = `制造成功：${item.name} 已放入背包`
    this.touch()
    return item
  }

  craftInfinity(piece: { slot: EquipSlot; name: string; icon: string; setId?: string }): Item | null {
    if (this.bag.length >= BAG_MAX) { this.notice = '背包已满，无法制造'; this.touch(); return null }
    if (!this.canCraftInfinity(piece)) { this.notice = '制造材料不足'; this.touch(); return null }
    this.payCost(infinityCraftCost(piece))
    const item = createInfinityItem(piece, this.level, this.classId)
    this.bag.push(item)
    this.notice = `制造成功：${item.name} 已放入背包`
    this.touch()
    return item
  }

  /** 史诗套件制造：神话碎片 30 + 强化石 25 + 金币 8000（掉落为主要来源，制造补齐缺件）。 */
  epicCraftCost(): CraftCost {
    return { ...EPIC_CRAFT_COST }
  }
  canCraftEpic(): boolean { return this.canAfford(this.epicCraftCost()) }
  craftEpic(piece: SetPiece): Item | null {
    if (this.bag.length >= BAG_MAX) { this.notice = '背包已满，无法制造'; this.touch(); return null }
    if (!this.canCraftEpic()) { this.notice = '制造材料不足'; this.touch(); return null }
    this.payCost(this.epicCraftCost())
    const item = createEpicSetItem(piece, this.level)
    this.bag.push(item)
    this.notice = `制造成功：${item.name} 已放入背包`
    this.touch()
    return item
  }

  /** 安图恩魔能石兑换：荒古武器 / 贪食件（攒材料进度，DNF 式）。 */
  canCraftAntonWeapon(): boolean { return this.canAfford(ANTON_WEAPON_COST) }
  canCraftAntonGreed(): boolean { return this.canAfford(ANTON_GREED_COST) }
  craftAntonWeapon(def: AntonWeaponDef): Item | null {
    if (this.bag.length >= BAG_MAX) { this.notice = '背包已满，无法制造'; this.touch(); return null }
    if (!this.canCraftAntonWeapon()) { this.notice = this.magicStones < ANTON_WEAPON_COST.magic ? '魔能石不足（安图恩攻坚战产出）' : '金币不足'; this.touch(); return null }
    this.payCost(ANTON_WEAPON_COST)
    const item = createAntonWeapon(def, this.level)
    this.bag.push(item)
    this.notice = `兑换成功：${item.name} 已放入背包`
    this.touch()
    return item
  }
  craftAntonGreed(piece: { slot: EquipSlot; name: string; icon: string }): Item | null {
    if (this.bag.length >= BAG_MAX) { this.notice = '背包已满，无法制造'; this.touch(); return null }
    if (!this.canCraftAntonGreed()) { this.notice = this.magicStones < ANTON_GREED_COST.magic ? '魔能石不足（安图恩攻坚战产出）' : '金币不足'; this.touch(); return null }
    this.payCost(ANTON_GREED_COST)
    const item = createAntonGreed(piece, this.level, this.classId)
    this.bag.push(item)
    this.notice = `兑换成功：${item.name} 已放入背包`
    this.touch()
    return item
  }

  addGold(n: number): void {
    this.gold += Math.round(n)
    this.touch()
  }

  gainExp(n: number): boolean {
    const before = this.level
    this.exp += Math.round(n)
    let up = false
    while (this.exp >= this.expMax()) {
      this.exp -= this.expMax()
      this.level += 1
      up = true
    }
    if (up) {
      const gained = (this.level - before) * POINTS_PER_LEVEL + (milestonePoints(this.level) - milestonePoints(before))
      const crossed = LEVEL_MILESTONES.filter((m) => before < m.level && this.level >= m.level)
      const milestoneNote = crossed
        .map((m) => `达成 Lv.${m.level} 里程碑：技能点 +${m.points}${m.dmg > 0 ? `、全部伤害 +${Math.round(m.dmg * 100)}%` : ''}`)
        .join('；')
      this.notice = `升级到 Lv.${this.level}！获得 ${gained} 点技能点，去技能页加点。${milestoneNote ? ` ${milestoneNote}。` : ''}`
    }
    this.touch()
    return up
  }

  /** Total points earned from levels (+ level milestones); spent points are subtracted per class. */
  skillPointsTotal(): number {
    return Math.max(0, (this.level - 1) * POINTS_PER_LEVEL + milestonePoints(this.level))
  }
  skillPointsSpent(classId = this.classId): number {
    const active = Object.values(this.skillLevels[classId] ?? {}).reduce((a, b) => a + b, 0)
    const passive = Object.values(this.passiveLevels[classId] ?? {}).reduce((a, b) => a + b, 0)
    return active + passive
  }
  skillPointsLeft(classId = this.classId): number {
    return Math.max(0, this.skillPointsTotal() - this.skillPointsSpent(classId))
  }
  skillLevel(skillId: string, classId = this.classId): number {
    return this.skillLevels[classId]?.[skillId] ?? 0
  }
  upgradeSkill(skillId: string): boolean {
    if (this.skillPointsLeft() <= 0) return false
    const cur = this.skillLevel(skillId)
    if (cur >= SKILL_LV_MAX) return false
    ;(this.skillLevels[this.classId] ??= {})[skillId] = cur + 1
    this.touch()
    return true
  }
  /** 被动当前等级：1 级免费自带，加点最高 PASSIVE_LV_MAX 级。 */
  passiveLevel(passiveId: string, classId = this.classId): number {
    return Math.max(1, Math.min(PASSIVE_LV_MAX, 1 + (this.passiveLevels[classId]?.[passiveId] ?? 0)))
  }
  upgradePassive(passiveId: string): boolean {
    if (this.skillPointsLeft() <= 0) return false
    if (this.passiveLevel(passiveId) >= PASSIVE_LV_MAX) return false
    const rec = (this.passiveLevels[this.classId] ??= {})
    rec[passiveId] = (rec[passiveId] ?? 0) + 1
    this.touch()
    return true
  }
  resetSkills(): void {
    this.skillLevels[this.classId] = {}
    this.passiveLevels[this.classId] = {}
    this.notice = '技能点已重置'
    this.touch()
  }

  noteRank(key: string, rank: string): void {
    this.clears[key] = (this.clears[key] ?? 0) + 1
    const prev = this.bestRank[key]
    if (!prev || RANK_ORDER.indexOf(rank) > RANK_ORDER.indexOf(prev)) this.bestRank[key] = rank
    this.touch()
  }

  exportJson(): string {
    return JSON.stringify(this.toJSON(), null, 2)
  }

  toJSON(): SaveData {
    return {
      version: 1,
      classId: this.classId,
      level: this.level,
      exp: this.exp,
      gold: this.gold,
      stones: this.stones,
      cubes: this.cubes,
      equip: this.equip,
      bag: this.bag,
      gear: this.gear,
      settings: this.settings,
      clears: this.clears,
      bestRank: this.bestRank,
      skillLevels: this.skillLevels,
      passiveLevels: this.passiveLevels,
      mythicShards: this.mythicShards,
      infinityCores: this.infinityCores,
      iceCores: this.iceCores,
      emberEssence: this.emberEssence,
      voidShards: this.voidShards,
      magicStones: this.magicStones,
      abyssTickets: this.abyssTickets,
      pendingAbyssRift: this.pendingAbyssRift,
      trackedTargetId: this.trackedTargetId,
      materialResetV1: this.materialResetV1,
    }
  }

  importJson(text: string): boolean {
    try {
      const data = JSON.parse(text) as SaveData
      if (!data || data.version !== 1 || (!data.gear && (!data.equip || !Array.isArray(data.bag)))) return false
      this.apply(data)
      const migrationNotice = this.notice
      this.notice = migrationNotice ? `存档已导入；${migrationNotice}` : '存档已导入'
      this.touch()
      return true
    } catch {
      this.notice = '存档无法读取'
      this.touch(false)
      return false
    }
  }

  /**
   * 装备包载入/迁移：
   * - 新版存档带 gear：逐职业恢复，缺的职业补空包+制式武器。
   * - 旧版共享存档：当前职业保留原穿戴；背包中职业专属件归入对应职业包、
   *   通用件留当前包；其他职业各复制一份当前穿戴（适配职业、分解零产出），
   *   避免切职业裸奔，又不复制背包刷材料。装备一件不丢。
   */
  private applyGear(data: SaveData): void {
    const cleanPack = (raw: Partial<GearPack> | undefined): GearPack => ({
      equip: { ...emptyEquip(), ...(raw?.equip ?? {}) },
      bag: Array.isArray(raw?.bag) ? raw.bag : [],
    })
    if (data.gear && typeof data.gear === 'object') {
      this.gear = Object.fromEntries(PLAYABLE_CLASSES.map((id) => [id, cleanPack(data.gear![id])]))
      for (const id of PLAYABLE_CLASSES) this.ensureWeapon(id)
      return
    }
    const legacyEquip = { ...emptyEquip(), ...(data.equip ?? {}) }
    const legacyBag = Array.isArray(data.bag) ? data.bag : []
    const current = PLAYABLE_CLASSES.includes(this.classId) ? this.classId : 'launcher'
    this.gear = Object.fromEntries(PLAYABLE_CLASSES.map((id) => [id, emptyPack()]))
    this.pack(current).equip = legacyEquip
    for (const item of legacyBag) {
      const owner = itemOwnerClass(item)
      const target = owner && this.pack(owner).bag.length < BAG_MAX ? owner : current
      this.pack(target).bag.push(item)
    }
    for (const id of PLAYABLE_CLASSES) {
      if (id === current) continue
      const pack = this.pack(id)
      for (const slot of SLOT_ORDER) {
        const worn = legacyEquip[slot]
        if (worn) pack.equip[slot] = cloneForClass(worn, current, id)
      }
      this.ensureWeapon(id)
    }
    this.ensureWeapon(current)
    this.notice = '装备已按职业拆分：每职业独立穿戴与背包，背包专属件已归入对应职业，其他职业已复制一份穿戴（金币/材料仍共享）'
  }

  private apply(data: SaveData): void {
    this.notice = ''
    this.classId = data.classId || 'launcher'
    this.level = data.level || 1
    this.exp = data.exp || 0
    this.gold = data.gold || 0
    this.stones = data.stones || 0
    this.cubes = data.cubes || 0
    this.applyGear(data)
    this.settings = { ...defaultSettings(), ...data.settings }
    this.clears = data.clears ?? {}
    this.bestRank = data.bestRank ?? {}
    // 清洗加点记录：负数/NaN/超上限（改档或旧档异常）会刷出技能点或让
    // 剩余点数变 NaN 卡死加点，统一钳到 [0, 上限] 的整数。
    const cleanLevels = (rec: Record<string, Record<string, number>> | undefined, max: number) => {
      const out: Record<string, Record<string, number>> = {}
      for (const [cls, skills] of Object.entries(rec ?? {})) {
        if (!skills || typeof skills !== 'object') continue
        out[cls] = {}
        for (const [id, v] of Object.entries(skills)) {
          if (typeof v === 'number' && Number.isFinite(v)) out[cls][id] = Math.max(0, Math.min(max, Math.floor(v)))
        }
      }
      return out
    }
    this.skillLevels = cleanLevels(data.skillLevels, SKILL_LV_MAX)
    this.passiveLevels = cleanLevels(data.passiveLevels, PASSIVE_LV_MAX - 1)
    const cleanCount = (value: number | undefined) =>
      typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
    this.mythicShards = cleanCount(data.mythicShards)
    this.infinityCores = cleanCount(data.infinityCores)
    this.iceCores = cleanCount(data.iceCores)
    this.emberEssence = cleanCount(data.emberEssence)
    this.voidShards = cleanCount(data.voidShards)
    this.magicStones = cleanCount(data.magicStones)
    this.abyssTickets = cleanCount(data.abyssTickets)
    this.pendingAbyssRift = data.pendingAbyssRift === true
    this.trackedTargetId = typeof data.trackedTargetId === 'string' && resolveTarget(data.trackedTargetId)
      ? data.trackedTargetId
      : null
    // 一次性材料重置：制造周期拉长后，旧存档材料清零重新攒；
    // 金币、等级、装备、技能与目标追踪保留。标记落盘后不再重复清。
    this.materialResetV1 = data.materialResetV1 === true
    if (!this.materialResetV1) {
      this.stones = 0
      this.cubes = 0
      this.mythicShards = 0
      this.infinityCores = 0
      this.iceCores = 0
      this.emberEssence = 0
      this.voidShards = 0
      this.magicStones = 0
      this.abyssTickets = 0
      this.pendingAbyssRift = false
      this.materialResetV1 = true
      const resetNotice = '制造周期已调整，现有材料已重置；金币与装备保留'
      this.notice = this.notice ? `${this.notice}；${resetNotice}` : resetNotice
    }
    // Skill renames: carry invested points to the replacement skill instead of trapping them.
    // 女圣骑士技能精简：旧技能点迁移到对应新技能，其余删除即自动退还点数。
    const priestLevels = this.skillLevels.priest
    if (priestLevels) {
      const carry = (from: string, to: string) => {
        if (priestLevels[from]) priestLevels[to] = Math.max(priestLevels[to] ?? 0, priestLevels[from])
        delete priestLevels[from]
      }
      carry('hstrike', 'hhammer')
      carry('hpillar', 'hjustice')
      carry('hheal', 'hwisdom')
      carry('hswift', 'hangel')
      delete priestLevels.hguard
      delete priestLevels.hmight
    }
    const nenLevels = this.skillLevels.nen
    if (nenLevels?.ndragon) {
      nenLevels.nlotus = Math.max(nenLevels.nlotus ?? 0, nenLevels.ndragon)
      delete nenLevels.ndragon
    }
  }

  save(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.toJSON()))
    } catch {
      /* ignore quota */
    }
  }

  load(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY)
      if (!raw) return false
      const data = JSON.parse(raw) as SaveData
      if (!data || data.version !== 1 || (!data.gear && !data.equip)) return false
      this.apply(data)
      // 迁移（装备拆包/材料重置）立即落盘，避免关页面后重复迁移或重复清材料。
      this.save()
      this.rev++
      return true
    } catch {
      return false
    }
  }
}

export const profile = new Profile()
if (typeof window !== 'undefined') (window as unknown as { __PROFILE__?: Profile }).__PROFILE__ = profile
