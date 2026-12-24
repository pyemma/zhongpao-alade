import { BAG_MAX, SAVE_KEY } from './consts'
import { getClass } from './data/classes'
import { createAntonGreed, createAntonWeapon, createEpicSetItem, createInfinityItem, createMythicItem, craftItem, dismantleYield, type DismantleYield } from './data/items'
import type { SetPiece } from './data/sets'
import { computeStats, type Computed } from './engine/stats'
import { ANTON_GREED_COST, ANTON_WEAPON_COST, LEVEL_MILESTONES, infinityCraftCost, milestonePoints, mythicCraftCost, POINTS_PER_LEVEL, SKILL_LV_MAX, type AntonWeaponDef, type CraftCost, type MythicDef } from './data/progression'
import { PASSIVE_LV_MAX } from './data/passives'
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
  equip: Record<EquipSlot, Item | null>
  bag: Item[]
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
}

const RANK_ORDER = ['C', 'B', 'A', 'S', 'SS', 'SSS']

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
  equip: Record<EquipSlot, Item | null> = emptyEquip()
  bag: Item[] = []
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
    const w = this.equip.weapon
    if (w?.classId && w.classId !== def.id && this.bag.length >= BAG_MAX) {
      this.notice = '背包已满，先清理背包再切换职业（当前武器需要卸下放入背包）'
      this.touch()
      return
    }
    this.classId = def.id
    if (w?.classId && w.classId !== def.id) {
      this.equip.weapon = null
      this.bag.push(w)
      this.notice = `${w.name} 已卸下（职业不符）`
    }
    if (!this.equip.weapon) {
      const inBag = this.bag.find((i) => i.slot === 'weapon' && (!i.classId || i.classId === def.id))
      if (inBag) {
        this.bag.splice(this.bag.indexOf(inBag), 1)
        this.equip.weapon = inBag
      } else {
        const starter: Record<string, { name: string; icon: string }> = {
          launcher: { name: '制式·手炮', icon: 'base-weapon' },
          berserker: { name: '制式·巨剑', icon: 'set-bloodrage' },
          priest: { name: '制式·战锤', icon: 'set-holyguard' },
          nen: { name: '制式·念气手套', icon: 'set-tigerstance' },
        }
        const st = starter[def.id] ?? starter.launcher
        this.equip.weapon = craftItem({
          uid: `starter-${def.id}`, name: st.name, slot: 'weapon', rarity: 'rare',
          level: this.level, classId: def.id, icon: st.icon,
          base: { patk: 70, str: 10, intel: 10, critRate: 0.02 }, affixes: [{ stat: 'critRate', value: 0.03 }],
        })
      }
    }
    this.notice = `已切换为${def.name}`
    this.touch()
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
    this.settings = defaultSettings()
    this.clears = {}
    this.bestRank = {}
    this.equip = emptyEquip()
    this.bag = []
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
    if (item.slot === 'weapon' && item.classId && item.classId !== this.classId) {
      this.notice = `这是${item.classId === 'berserker' ? '狂战士' : item.classId === 'priest' ? '圣职' : item.classId === 'nen' ? '女气功师' : '枪炮师'}的武器，当前职业无法装备`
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

  addItem(item: Item): boolean {
    if (this.bag.length >= BAG_MAX) {
      // Never block pickup: auto-dismantle the least valuable bag item.
      // 价值不只看品级：安图恩件（稀缺掉落）> 神话 > 无限 > 史诗套件 > 其余，
      // 否则满包全是无限时新掉的荒古/贪食会因同品级被自己自动分解掉，
      // 而包里一件普通无限重复件本可让位。
      const rank: Record<Rarity, number> = { common: 1, advanced: 2, rare: 3, unique: 4, epic: 5, mythic: 6, infinite: 7 }
      const value = (i: Item) =>
        i.special === 'anton_magic' || i.setId === 'anton_greed' ? 100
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
    this.notice = `分解获得 ${yield_.gold} 金币${mats ? `，${mats}` : ''}`
    this.touch()
    return yield_
  }

  /** 地下城击杀掉落的制造材料直接入账。 */
  addMaterials(shards: number, cores: number, extra?: { ice?: number; ember?: number; void?: number; magic?: number }): void {
    const ice = extra?.ice ?? 0
    const ember = extra?.ember ?? 0
    const void_ = extra?.void ?? 0
    const magic = extra?.magic ?? 0
    if (shards <= 0 && cores <= 0 && ice <= 0 && ember <= 0 && void_ <= 0 && magic <= 0) return
    this.mythicShards += shards
    this.infinityCores += cores
    this.iceCores += ice
    this.emberEssence += ember
    this.voidShards += void_
    this.magicStones += magic
    this.touch()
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

  /** 史诗套件制造：神话碎片 12 + 强化石 10 + 金币 3000（掉落为主要来源，制造补齐缺件）。 */
  epicCraftCost(): CraftCost {
    return { shards: 12, cores: 0, stones: 10, gold: 3000, ice: 0, ember: 0, void: 0, magic: 0 }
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
    }
  }

  importJson(text: string): boolean {
    try {
      const data = JSON.parse(text) as SaveData
      if (!data || data.version !== 1 || !data.equip || !Array.isArray(data.bag)) return false
      this.apply(data)
      this.notice = '存档已导入'
      this.touch()
      return true
    } catch {
      this.notice = '存档无法读取'
      this.touch(false)
      return false
    }
  }

  private apply(data: SaveData): void {
    this.classId = data.classId || 'launcher'
    this.level = data.level || 1
    this.exp = data.exp || 0
    this.gold = data.gold || 0
    this.stones = data.stones || 0
    this.cubes = data.cubes || 0
    this.equip = { ...emptyEquip(), ...data.equip }
    this.bag = data.bag ?? []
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
    this.mythicShards = data.mythicShards ?? 0
    this.infinityCores = data.infinityCores ?? 0
    this.iceCores = data.iceCores ?? 0
    this.emberEssence = data.emberEssence ?? 0
    this.voidShards = data.voidShards ?? 0
    this.magicStones = data.magicStones ?? 0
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
      if (!data || data.version !== 1 || !data.equip) return false
      this.apply(data)
      this.rev++
      return true
    } catch {
      return false
    }
  }
}

export const profile = new Profile()
