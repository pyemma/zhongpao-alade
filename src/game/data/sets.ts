import type { EquipSlot, Rarity, StatBlock } from '../types'

export interface SetPiece {
  setId: string
  slot: EquipSlot
  name: string
  rarity: Rarity
  flavor: string
  base: Partial<StatBlock>
  special?: import('../types').SpecialId
}

export interface SetDef {
  id: string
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
}

export const SETS: SetDef[] = [
  {
    id: 'steel',
    name: '钢铁洪流',
    two: `2件套：M-137 格林机枪伤害 +${Math.round((SET_NUM.steelGatling - 1) * 100)}%。`,
    three: `3件套：重火器技能攻击力 +${Math.round(SET_NUM.steelHeavy * 100)}%。`,
    pieces: [
      {
        setId: 'steel',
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
]

export function setById(id: string): SetDef | undefined {
  return SETS.find((s) => s.id === id)
}

export function allPieces(): SetPiece[] {
  return SETS.flatMap((s) => s.pieces)
}
