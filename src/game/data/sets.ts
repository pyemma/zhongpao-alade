import type { EquipSlot, Rarity, StatBlock } from '../types'

export interface SetPiece {
  setId: string
  slot: EquipSlot
  name: string
  rarity: Rarity
  flavor: string
  base: Partial<StatBlock>
  special?: import('../types').SpecialId
  classId?: string
}

export interface SetDef {
  id: string
  classId: string
  name: string
  two: string
  three: string
  pieces: SetPiece[]
}

export const SET_NUM = {
  steelGatling: 1.25,
  steelHeavy: 0.18,
  quantumShock: 0.25,
  quantumCd: 0.8,
  quantumRadius: 1.15,
  moltenBurn: 1.3,
  bloodMul: 1.2,
  bloodDrain: 0.03,
  frenzyDur: 1.4,
  healMul: 1.35,
  holyMul: 1.22,
  tigerMul: 1.25,
  orbitMul: 1.6,
  nenHeavyMul: 1.25,
}

export const SETS: SetDef[] = [
  {
    id: 'steel',
    classId: 'launcher',
    name: '钢铁洪流',
    two: `2件套：M-137 格林机枪伤害 +${Math.round((SET_NUM.steelGatling - 1) * 100)}%。`,
    three: `3件套：重火器技能攻击力 +${Math.round(SET_NUM.steelHeavy * 100)}%。`,
    pieces: [
      {
        setId: 'steel',
        classId: 'launcher',
        slot: 'weapon',
        name: '钢铁洪流·灭世重炮',
        rarity: 'unique',
        flavor: '弹链如瀑，枪口从不冷却。',
        base: { patk: 96, str: 16, skillAtk: 0.06 },
        special: 'micro_missiles',
      },
      {
        setId: 'steel',
        slot: 'top',
        name: '钢铁洪流·防弹风衣',
        rarity: 'unique',
        flavor: '风衣夹层缝着备用弹匣。',
        base: { hp: 160, defense: 18, str: 10 },
        special: 'low_hp_sa',
      },
      {
        setId: 'steel',
        slot: 'bottom',
        name: '钢铁洪流·弹链长裤',
        rarity: 'unique',
        flavor: '每一步都带着黄铜的响声。',
        base: { hp: 120, defense: 14, atkSpeed: 0.05 },
        special: 'crit_cdr',
      },
    ],
  },
  {
    id: 'quantum',
    classId: 'launcher',
    name: '量子矩阵',
    two: `2件套：对感电敌人的伤害额外 +${Math.round(SET_NUM.quantumShock * 100)}%。`,
    three: `3件套：量子爆弹与压缩量子炮冷却 -${Math.round((1 - SET_NUM.quantumCd) * 100)}%，爆炸范围 +${Math.round((SET_NUM.quantumRadius - 1) * 100)}%。`,
    pieces: [
      {
        setId: 'quantum',
        slot: 'bracelet',
        name: '量子矩阵·相位手环',
        rarity: 'unique',
        flavor: '腕上的刻度永远对不齐。',
        base: { patk: 22, critRate: 0.03, skillAtk: 0.04 },
        special: 'charge_boost',
      },
      {
        setId: 'quantum',
        slot: 'necklace',
        name: '量子矩阵·坍缩吊坠',
        rarity: 'unique',
        flavor: '吊坠里关着一小块不肯安静的星核。',
        base: { skillAtk: 0.08, mp: 80, str: 8 },
        special: 'dot_amp',
      },
      {
        setId: 'quantum',
        slot: 'ring',
        name: '量子矩阵·临界指环',
        rarity: 'epic',
        flavor: '临界一旦越过，就没有第二次警告。',
        base: { critRate: 0.04, critDmg: 0.12, cdr: 0.04, skillAtk: 0.05 },
        special: 'skill_explosion',
      },
    ],
  },
  {
    id: 'molten',
    classId: 'launcher',
    name: '熔核步行者',
    two: `2件套：灼烧伤害 +${Math.round((SET_NUM.moltenBurn - 1) * 100)}%。`,
    three: '3件套：聚焦喷火器期间移速不再降低，灼烧会向附近敌人蔓延。',
    pieces: [
      {
        setId: 'molten',
        slot: 'shoes',
        name: '熔核步行者·助推战靴',
        rarity: 'unique',
        flavor: '靴跟里嵌着一枚不肯熄灭的炉心。',
        base: { moveSpeed: 0.08, str: 8, defense: 8 },
        special: 'kill_heal',
      },
      {
        setId: 'molten',
        slot: 'top',
        name: '熔核步行者·熔核内衬',
        rarity: 'unique',
        flavor: '内衬比火焰更热，却不会烫伤主人。',
        base: { hp: 140, defense: 12, skillAtk: 0.04 },
        special: 'burn_master',
      },
      {
        setId: 'molten',
        slot: 'ring',
        name: '熔核步行者·余烬指环',
        rarity: 'unique',
        flavor: '余烬会记住每一个被点燃的名字。',
        base: { critDmg: 0.1, patk: 14, skillAtk: 0.03 },
        special: 'overcharge',
      },
    ],
  },
  {
    id: 'bloodrage',
    classId: 'berserker',
    name: '血气狂怒',
    two: `2件套：狂战士血气技能伤害 +${Math.round((SET_NUM.bloodMul - 1) * 100)}%。`,
    three: `3件套：攻击命中吸血 ${Math.round(SET_NUM.bloodDrain * 100)}%，生命越低吸血越强。`,
    pieces: [
      { setId: 'bloodrage', classId: 'berserker', slot: 'weapon', name: '血气狂怒·鬼神巨剑', rarity: 'unique', flavor: '剑身上的血槽从未干涸。', base: { patk: 104, str: 20, critDmg: 0.08 }, special: 'blood_drain' },
      { setId: 'bloodrage', classId: 'berserker', slot: 'top', name: '血气狂怒·敞怀长衣', rarity: 'unique', flavor: '伤口是这件衣服的纹章。', base: { hp: 170, defense: 14, str: 12 }, special: 'low_hp_sa' },
      { setId: 'bloodrage', classId: 'berserker', slot: 'bottom', name: '血气狂怒·血纹长裤', rarity: 'unique', flavor: '裤脚的血纹会随心跳明暗。', base: { hp: 130, defense: 12, atkSpeed: 0.05 }, special: 'execute' },
    ],
  },
  {
    id: 'frenzyheart',
    classId: 'berserker',
    name: '暴走之心',
    two: `2件套：暴走与狂暴之力持续时间 +${Math.round((SET_NUM.frenzyDur - 1) * 100)}%。`,
    three: '3件套：双刀形态下普攻连招伤害 +15%。',
    pieces: [
      { setId: 'frenzyheart', classId: 'berserker', slot: 'bracelet', name: '暴走之心·鬼手环', rarity: 'unique', flavor: '鬼手戴上它之后安静了许多。', base: { patk: 24, critRate: 0.03, atkSpeed: 0.04 }, special: 'crit_cdr' },
      { setId: 'frenzyheart', classId: 'berserker', slot: 'necklace', name: '暴走之心·狂血吊坠', rarity: 'unique', flavor: '吊坠里封着一滴不会凝固的血。', base: { skillAtk: 0.08, hp: 90, str: 10 }, special: 'blood_drain' },
      { setId: 'frenzyheart', classId: 'berserker', slot: 'ring', name: '暴走之心·双刀指环', rarity: 'epic', flavor: '两把小刀在指环上交叉成十字。', base: { critRate: 0.045, critDmg: 0.13, atkSpeed: 0.04 }, special: 'execute' },
    ],
  },
  {
    id: 'holyguard',
    classId: 'priest',
    name: '圣光庇护',
    two: `2件套：治疗量 +${Math.round((SET_NUM.healMul - 1) * 100)}%。`,
    three: '3件套：守护徽章护盾量 +50%。',
    pieces: [
      { setId: 'holyguard', classId: 'priest', slot: 'top', name: '圣光庇护·白银胸甲', rarity: 'unique', flavor: '胸甲上的十字会在黑暗中发光。', base: { hp: 190, defense: 20, intel: 14 }, special: 'holy_shield' },
      { setId: 'holyguard', classId: 'priest', slot: 'bottom', name: '圣光庇护·蓝纹战袍', rarity: 'unique', flavor: '战袍下摆绣着祈祷文。', base: { hp: 140, defense: 15, mp: 60 }, special: 'thorns' },
      { setId: 'holyguard', classId: 'priest', slot: 'shoes', name: '圣光庇护·朝圣战靴', rarity: 'unique', flavor: '走过的地方会留下淡淡的光。', base: { moveSpeed: 0.07, defense: 10, intel: 8 }, special: 'kill_heal' },
    ],
  },
  {
    id: 'judgment',
    classId: 'priest',
    name: '审判之锤',
    two: `2件套：忏悔之锤、正义审判、圣光十字伤害 +${Math.round((SET_NUM.holyMul - 1) * 100)}%。`,
    three: '3件套：圣光技能命中时有概率降下小型审判光柱。',
    pieces: [
      { setId: 'judgment', classId: 'priest', slot: 'weapon', name: '审判之锤·裁决战锤', rarity: 'unique', flavor: '锤头里的圣光核心从未熄灭。', base: { patk: 98, intel: 22, skillAtk: 0.06 }, special: 'skill_explosion' },
      { setId: 'judgment', classId: 'priest', slot: 'bracelet', name: '审判之锤·圣痕护腕', rarity: 'unique', flavor: '护腕内侧刻着审判祷言。', base: { patk: 20, critRate: 0.03, intel: 10 }, special: 'chain_lightning' },
      { setId: 'judgment', classId: 'priest', slot: 'ring', name: '审判之锤·天平指环', rarity: 'epic', flavor: '天平倾斜的那一刻，审判落下。', base: { critRate: 0.04, critDmg: 0.12, skillAtk: 0.05 }, special: 'execute' },
    ],
  },
  {
    id: 'tigerstance',
    classId: 'nen',
    name: '龙虎之势',
    two: `2件套：龙虎拳形态普攻伤害 +${Math.round((SET_NUM.tigerMul - 1) * 100)}%，攻击范围再 +20。`,
    three: '3件套：龙虎拳四连收尾的龙首追加一次念气爆发。',
    pieces: [
      { setId: 'tigerstance', classId: 'nen', slot: 'weapon', name: '龙虎之势·虎啸臂铠', rarity: 'unique', flavor: '臂铠里封着一声虎啸，出拳即是咆哮。', base: { patk: 96, str: 20, critRate: 0.03 }, special: 'execute' },
      { setId: 'tigerstance', classId: 'nen', slot: 'top', name: '龙虎之势·白金旗袍', rarity: 'unique', flavor: '白金纹路随念气流动而明灭。', base: { patk: 26, hp: 180, critRate: 0.02 }, special: 'crit_cdr' },
      { setId: 'tigerstance', classId: 'nen', slot: 'bottom', name: '龙虎之势·青纹长裤', rarity: 'unique', flavor: '青纹如风，步法如虎。', base: { patk: 22, hp: 150, moveSpeed: 0.03 }, special: 'low_hp_sa' },
    ],
  },
  {
    id: 'lightorbit',
    classId: 'nen',
    name: '光之环绕',
    two: `2件套：念力环绕伤害 +${Math.round((SET_NUM.orbitMul - 1) * 100)}%，环绕半径 +24。`,
    three: `3件套：狮子吼与聚念气功波伤害 +${Math.round((SET_NUM.nenHeavyMul - 1) * 100)}%，光之兵刃暴击率再 +8%。`,
    pieces: [
      { setId: 'lightorbit', classId: 'nen', slot: 'bracelet', name: '光之环绕·念珠手环', rarity: 'unique', flavor: '念珠自行环绕手腕，像三颗小太阳。', base: { patk: 20, critRate: 0.03, intel: 10 }, special: 'chain_lightning' },
      { setId: 'lightorbit', classId: 'nen', slot: 'necklace', name: '光之环绕·光之吊坠', rarity: 'unique', flavor: '吊坠里的光从不熄灭。', base: { patk: 18, skillAtk: 0.05, hp: 120 }, special: 'holy_shield' },
      { setId: 'lightorbit', classId: 'nen', slot: 'ring', name: '光之环绕·聚念指环', rarity: 'epic', flavor: '聚念于一指，气功波因此更盛。', base: { critRate: 0.04, critDmg: 0.12, skillAtk: 0.05 }, special: 'execute' },
    ],
  },
]

export function setById(id: string): SetDef | undefined {
  return SETS.find((s) => s.id === id)
}

export function allPieces(): SetPiece[] {
  return SETS.flatMap((s) => s.pieces)
}
