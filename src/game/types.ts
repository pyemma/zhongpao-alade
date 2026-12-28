export type Rarity = 'common' | 'advanced' | 'rare' | 'unique' | 'epic' | 'mythic' | 'infinite'

/** DNF 式 10 栏：武器 + 防具 5 件（头肩/上衣/下装/腰带/鞋）+ 首饰 3 件 + 辅助装备。魔法石/耳环为后续版本栏位，本作不设。 */
export type EquipSlot = 'weapon' | 'shoulder' | 'top' | 'bottom' | 'belt' | 'shoes' | 'bracelet' | 'necklace' | 'ring' | 'sub'

export type StatKey =
  | 'str'
  | 'intel'
  | 'patk'
  | 'critRate'
  | 'critDmg'
  | 'atkSpeed'
  | 'moveSpeed'
  | 'cdr'
  | 'skillAtk'
  | 'addDmg'
  | 'dmgUp'
  | 'elem'
  | 'hp'
  | 'mp'
  | 'defense'

export type SpecialId =
  | 'chain_lightning'
  | 'crit_cdr'
  | 'dot_amp'
  | 'low_hp_sa'
  | 'charge_boost'
  | 'micro_missiles'
  | 'kill_heal'
  | 'skill_explosion'
  | 'burn_master'
  | 'overcharge'
  | 'blood_drain'
  | 'holy_shield'
  | 'thorns'
  | 'execute'
  | 'mythic_overlord'
  | 'mythic_executioner'
  | 'mythic_immortal'
  | 'mythic_tempest'
  | 'mythic_meteor'
  | 'mythic_timewarp'
  | 'mythic_crimson'
  | 'anton_magic'

export type Element = 'phys' | 'fire' | 'light' | 'elec'

export interface StatBlock {
  str: number
  intel: number
  patk: number
  critRate: number
  critDmg: number
  atkSpeed: number
  moveSpeed: number
  cdr: number
  skillAtk: number
  /** 附加伤害（白字）：命中后按主伤害百分比独立跳小字，同类加算。 */
  addDmg: number
  /** 伤害增加（黄字）：并入主伤害的加算池，与白字/爆伤/属强异类乘算。 */
  dmgUp: number
  /** 属性强化（属强，点数）：收益递减，增益 = elem/(220+elem)。 */
  elem: number
  hp: number
  mp: number
  defense: number
}

export interface AffixLine {
  stat: StatKey
  value: number
}

export interface Item {
  uid: string
  name: string
  slot: EquipSlot
  rarity: Rarity
  level: number
  enhance: number
  setId?: string
  /** Weapon class lock; undefined = usable by every class. */
  classId?: string
  base: Partial<StatBlock>
  affixes: AffixLine[]
  special?: SpecialId
  flavor?: string
  icon?: string
  /** 旧存档按职业拆包时复制的穿戴件：可正常穿戴/强化，分解不产出，防复制套利。 */
  migratedCopy?: boolean
}

export type CastKind = 'basic' | 'instant' | 'charge' | 'channel' | 'buff'

export interface SkillDef {
  id: string
  name: string
  detail: string
  mp: number
  cd: number
  cast: CastKind
  element: Element
  heavy: boolean
  coeff: number
}

export interface ClassDef {
  id: string
  name: string
  title: string
  weapon: string
  desc: string
  playable: boolean
  skillIds: string[]
  preview: string[]
  base: StatBlock
  growth: Pick<StatBlock, 'hp' | 'mp' | 'patk' | 'str' | 'defense'> & { intel?: number }
}

export interface EnemyDef {
  id: string
  name: string
  ai: 'melee' | 'ranged' | 'suicide' | 'charger' | 'mortar' | 'leaper' | 'support' | 'sniper' | 'mine' | 'spitter' | 'assassin' | 'golem' | 'drone' | 'flamer' | 'aegis' | 'boss_goblin' | 'boss_mech'
    | 'vine_binder' | 'spore_hound' | 'canopy_spearman' | 'saw_runner' | 'magnet_beacon' | 'jet_hammer'
    | 'frost_wraith' | 'avalanche_bear' | 'mirror_mage' | 'ember_bat' | 'lava_serpent' | 'obsidian_executioner'
  hp: number
  atk: number
  defense: number
  speed: number
  radius: number
  height: number
  boss?: boolean
  elite?: boolean
  breakMax?: number
  sprite: string
  scale: number
  /** Recolor so a shared sheet still reads as its own species. */
  tint?: string
}

export interface SpawnPoint {
  id: string
  x: number
  z: number
  /** 异界乱入：来自其他非安图恩副本，替换同层级名额。 */
  intruder?: boolean
}

export interface RoomDef {
  name: string
  boss?: boolean
  /** 安图恩机制房标识（game.ts updateAntonMech 按此驱动） */
  mech?: string
  /** 进房提示（如异界乱入）。 */
  notice?: string
  spawns: SpawnPoint[]
}

export interface DiffDef {
  id: 'normal' | 'hard' | 'abyss'
  name: string
  hp: number
  atk: number
  luck: number
}

export interface DungeonDef {
  id: string
  name: string
  subtitle: string
  theme: 'forest' | 'factory' | 'frost' | 'ember' | 'anton'
  desc: string
  recommend: string
  /** 特色掉落说明（选图 UI 展示） */
  lootNote?: string
  /** 解锁等级（缺省 1） */
  unlockLevel?: number
  difficulties: DiffDef[]
  rooms: RoomDef[]
}

export interface Actor {
  id: number
  team: 'player' | 'enemy'
  defId: string
  name: string
  x: number
  z: number
  y: number
  vx: number
  vz: number
  vy: number
  facing: 1 | -1
  hp: number
  maxHp: number
  mp: number
  maxMp: number
  defense: number
  atk: number
  speed: number
  radius: number
  height: number
  hitstun: number
  invuln: number
  flash: number
  dead: boolean
  deathT: number
  burn: number
  essenceT: number
  burnDps: number
  burnTick: number
  shock: number
  telegraph: number
  attackT: number
  swung: boolean
  superArmor: boolean
  saTimer: number
  boss: boolean
  elite: boolean
  breakGauge: number
  breakMax: number
  broken: number
  ai: string
  sprite: string
  scale: number
  tint?: string
  cd: number
  pattern: number
  patternT: number
  patternAge: number
  mode: string
  fuse: boolean
  contactCd: number
  /** 精英周期技能计时 / 残血狂暴标记（可选，旧构造点不用填） */
  eliteT?: number
  enraged?: boolean
  /** 精英随机强化词缀：swift 疾风 / vampiric 吸血 / shield 护盾 / explosive 爆裂 */
  affix?: string
  /** 时滞神话冻结/减速计时（秒） */
  slowT?: number
  /** 连击僵直计数：僵直/浮空期间连续受击次数，僵直时长随之递减，达上限触发霸体脱离 */
  stunChain?: number
  /** 连击计数宽限计时：僵直结束后 0.4 秒内再受击仍算同一连击（普攻间隔不重置递减） */
  stunChainT?: number
  /** 霸体脱离计时（秒）：>0 时免疫僵直/击退/浮空，防无限连锁死 */
  stunGuardT?: number
  /** 霸体压制减速（0–0.5）：霸体怪攻击不停止，但连击叠加减速放慢动作/移动 */
  armorSlow?: number
  /** 霸体减速衰减宽限计时（秒）：>0 时减速不衰减，受击刷新 */
  armorSlowT?: number
  /** 压制叠层内冷（秒）：同一技能的高频多段（格林/喷火 tick）在此窗口内不重复叠层 */
  armorSlowIcd?: number
  /** 上一次叠加压制的技能 id（内冷只对同技能多段生效，触发型追加照常叠） */
  armorSlowSkill?: string
}

export interface Bullet {
  id: number
  team: 'player' | 'enemy'
  kind: 'pellet' | 'shell' | 'orb' | 'missile' | 'enemy'
  x: number
  z: number
  y: number
  vx: number
  vz: number
  vy: number
  life: number
  age: number
  delay: number
  radius: number
  coeff: number
  flat: number
  pierce: number
  hits: number[]
  element: Element
  skillId: string
  basic: boolean
  heavy: boolean
  proc: boolean
  knock: number
  launch: number
  hitstun: number
  hitstop: number
  shake: number
  burn: number
  shock: number
  explodeR: number
  pull: number
  charge: number
  /** Seconds left while an anti-tank shell is stuck to a target. 0 means it is still in flight. */
  fuse: number
  stickId: number
}

export interface Warning {
  x: number
  z: number
  rx: number
  rz: number
  t: number
  delay: number
  followPlayer: boolean
  followId: number
  color: string
  fired: boolean
  /** 施放者 id；新怪预警在施放者死亡/离房时清理。 */
  ownerId?: number
  onFire: () => void
}

export interface Loot {
  uid: number
  item: Item
  x: number
  z: number
  y: number
  vy: number
  age: number
  /** Already granted to the bag; the sprite is only the clear shower. */
  secured?: boolean
}

export interface Particle {
  x: number
  z: number
  y: number
  vx: number
  vz: number
  vy: number
  life: number
  max: number
  color: string
  size: number
  g: number
  /** Soft round puff. Squares stay the default so sparks stay crisp. */
  round?: boolean
}

export interface FloatText {
  x: number
  z: number
  y: number
  vy: number
  text: string
  color: string
  life: number
  max: number
  size: number
}

export interface ArcFx {
  points: { x: number; z: number; y: number }[]
  life: number
  max: number
}

export interface BeamFx {
  x: number
  z: number
  y: number
  len: number
  dir: number
  thick: number
  life: number
  max: number
  color: string
  tx: number
  tz: number
  vertical: boolean
  /** Optional paint style. Missing means the original thin beam. */
  style?: 'laser' | 'column' | 'pillar' | 'judgment' | 'nenbeam'
  charged?: boolean
}

export interface BoomFx {
  x: number
  z: number
  r: number
  life: number
  max: number
  color: string
  /** Optional paint style. Missing means the original shock ring. */
  style?: 'fire' | 'dome' | 'sun' | 'blast' | 'tornado' | 'seal'
}

/** 女圣骑士圣光特效：程序绘制的金白光弧/十字纹章/巨锤/光矛。 */
export interface HolyFx {
  kind: 'arc' | 'seal' | 'hammer' | 'spear' | 'skyspear' | 'crossburst' | 'buff'
  x: number
  z: number
  y: number
  r: number
  dir: number
  life: number
  max: number
  /** arc 挥砍段位（0/1/2）；buff 祝福种类（0勇气/1守护/2智慧/3天使）。 */
  step: number
  /** hammer/skyspear 的落点时刻占总时长比例，命中帧与伤害对齐。 */
  hitAt: number
}

export interface DecalFx {
  kind: 'scorch' | 'shock'
  x: number
  z: number
  rx: number
  life: number
  max: number
  color: string
}

/** One-shot pixel VFX. `clip` is optional art; a missing sheet draws nothing. */
export interface SpriteFx {
  clip: string
  x: number
  z: number
  y: number
  life: number
  max: number
  scale: number
  facing: 1 | -1
  additive: boolean
  spin: number
}

export interface Ghost {
  x: number
  z: number
  y: number
  facing: 1 | -1
  life: number
  pose: string
}

export interface ActionState {
  kind: CastKind | 'kick' | 'air' | 'dashshot' | 'recoil'
  skillId: string
  t: number
  dur: number
  step: number
  fired: boolean
  queue: boolean
  cancelable: boolean
  allowJump: boolean
  allowMove: boolean
  superArmor: boolean
  shot: number
  /** 女气功蓄力倍率（释放时写入，点按为 1）。 */
  chargeDmg?: number
  chargeRange?: number
  /** 二觉消耗的三花数（特效规模用）。 */
  flowers?: number
}

export type Phase = 'town' | 'dungeon' | 'reward' | 'dead'

export const SLOT_LABEL: Record<EquipSlot, string> = {
  weapon: '武器',
  shoulder: '头肩',
  top: '上衣',
  bottom: '下装',
  belt: '腰带',
  shoes: '鞋',
  bracelet: '手镯',
  necklace: '项链',
  ring: '戒指',
  sub: '辅助装备',
}

export const RARITY_LABEL: Record<Rarity, string> = {
  common: '普通',
  advanced: '高级',
  rare: '稀有',
  unique: '神器',
  epic: '史诗',
  mythic: '神话',
  infinite: '无限',
}

export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#e8e6e1',
  advanced: '#6eb5ff',
  rare: '#c58bff',
  unique: '#ff79d2',
  epic: '#ffb13b',
  mythic: '#ff4d4d',
  infinite: '#7dffd4',
}

export const STAT_LABEL: Record<StatKey, string> = {
  str: '力量',
  intel: '智力',
  patk: '物理攻击',
  critRate: '暴击率',
  critDmg: '暴击伤害增加',
  atkSpeed: '攻击速度',
  moveSpeed: '移动速度',
  cdr: '冷却缩减',
  skillAtk: '技能攻击力',
  addDmg: '附加伤害',
  dmgUp: '伤害增加',
  elem: '属性强化',
  hp: '生命值',
  mp: '魔力值',
  defense: '防御',
}

export const PCT_STATS: StatKey[] = ['critRate', 'critDmg', 'atkSpeed', 'moveSpeed', 'cdr', 'skillAtk', 'addDmg', 'dmgUp']

export const SLOT_ORDER: EquipSlot[] = ['weapon', 'shoulder', 'top', 'bottom', 'belt', 'shoes', 'bracelet', 'necklace', 'ring', 'sub']

export function emptyStats(): StatBlock {
  return {
    str: 0,
    intel: 0,
    patk: 0,
    critRate: 0,
    critDmg: 0,
    atkSpeed: 0,
    moveSpeed: 0,
    cdr: 0,
    skillAtk: 0,
    addDmg: 0,
    dmgUp: 0,
    elem: 0,
    hp: 0,
    mp: 0,
    defense: 0,
  }
}
