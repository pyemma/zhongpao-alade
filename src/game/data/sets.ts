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
  /** 史诗防具套 5 件效果（DNF 式 5 件防具套）；普通 3 件套无此字段。 */
  five?: string
  /** 史诗套标记：掉落只在史诗品级出，制造页单独陈列。 */
  epic?: boolean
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
        base: { patk: 96, str: 16, critRate: 0.03, critDmg: 0.06 },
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
        base: { patk: 22, critRate: 0.03, str: 10 },
        special: 'charge_boost',
      },
      {
        setId: 'quantum',
        slot: 'necklace',
        name: '量子矩阵·坍缩吊坠',
        rarity: 'unique',
        flavor: '吊坠里关着一小块不肯安静的星核。',
        base: { patk: 12, mp: 80, str: 18 },
        special: 'dot_amp',
      },
      {
        setId: 'quantum',
        slot: 'ring',
        name: '量子矩阵·临界指环',
        rarity: 'epic',
        flavor: '临界一旦越过，就没有第二次警告。',
        base: { critRate: 0.04, critDmg: 0.16, str: 12 },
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
        base: { hp: 140, defense: 12, str: 12 },
        special: 'burn_master',
      },
      {
        setId: 'molten',
        slot: 'ring',
        name: '熔核步行者·余烬指环',
        rarity: 'unique',
        flavor: '余烬会记住每一个被点燃的名字。',
        base: { critDmg: 0.1, patk: 14, str: 8 },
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
      { setId: 'frenzyheart', classId: 'berserker', slot: 'necklace', name: '暴走之心·狂血吊坠', rarity: 'unique', flavor: '吊坠里封着一滴不会凝固的血。', base: { patk: 12, hp: 90, str: 20 }, special: 'blood_drain' },
      { setId: 'frenzyheart', classId: 'berserker', slot: 'ring', name: '暴走之心·双刀指环', rarity: 'epic', flavor: '两把小刀在指环上交叉成十字。', base: { critRate: 0.045, critDmg: 0.13, atkSpeed: 0.04 }, special: 'execute' },
    ],
  },
  {
    id: 'holyguard',
    classId: 'priest',
    name: '圣光庇护',
    two: `2件套：治疗量 +${Math.round((SET_NUM.healMul - 1) * 100)}%（圣光天启/天堂赞歌）。`,
    three: '3件套：守护祝福减伤期间受击概率获得护盾（圣光庇护）。',
    pieces: [
      { setId: 'holyguard', classId: 'priest', slot: 'top', name: '圣光庇护·白银胸甲', rarity: 'unique', flavor: '胸甲上的十字会在黑暗中发光。', base: { hp: 190, defense: 20, intel: 14 }, special: 'holy_shield' },
      { setId: 'holyguard', classId: 'priest', slot: 'bottom', name: '圣光庇护·蓝纹战袍', rarity: 'unique', flavor: '战袍下摆绣着祈祷文。', base: { hp: 140, defense: 15, mp: 60 }, special: 'thorns' },
      { setId: 'holyguard', classId: 'priest', slot: 'shoes', name: '圣光庇护·朝圣战靴', rarity: 'unique', flavor: '走过的地方会留下淡淡的光。', base: { moveSpeed: 0.07, defense: 10, intel: 8 }, special: 'kill_heal' },
    ],
  },
  {
    id: 'judgment',
    classId: 'priest',
    name: '审判之光',
    two: `2件套：光明之锤、正义裁决、神光十字、胜利之矛伤害 +${Math.round((SET_NUM.holyMul - 1) * 100)}%。`,
    three: '3件套：圣光技能命中时有概率降下小型审判光柱。',
    pieces: [
      { setId: 'judgment', classId: 'priest', slot: 'weapon', name: '审判之光·裁决十字架', rarity: 'unique', flavor: '十字架上的圣光核心从未熄灭。', base: { patk: 98, intel: 22, critRate: 0.03, critDmg: 0.06 }, special: 'skill_explosion' },
      { setId: 'judgment', classId: 'priest', slot: 'bracelet', name: '审判之光·圣痕护腕', rarity: 'unique', flavor: '护腕内侧刻着祝福祷言。', base: { patk: 12, critRate: 0.03, intel: 24 }, special: 'chain_lightning' },
      { setId: 'judgment', classId: 'priest', slot: 'ring', name: '审判之光·天平指环', rarity: 'epic', flavor: '天平倾斜的那一刻，审判落下。', base: { critRate: 0.04, critDmg: 0.12, intel: 14 }, special: 'execute' },
    ],
  },
  {
    id: 'tigerstance',
    classId: 'nen',
    name: '龙虎之势',
    two: `2件套：龙虎拳形态普攻伤害 +${Math.round((SET_NUM.tigerMul - 1) * 100)}%，攻击范围再 +20。`,
    three: '3件套：龙虎拳四连收尾的龙首追加一次念气爆发。',
    pieces: [
      { setId: 'tigerstance', classId: 'nen', slot: 'weapon', name: '龙虎之势·虎啸臂铠', rarity: 'unique', flavor: '臂铠里封着一声虎啸，出拳即是咆哮。', base: { patk: 82, intel: 30, critRate: 0.03 }, special: 'execute' },
      { setId: 'tigerstance', classId: 'nen', slot: 'top', name: '龙虎之势·白金旗袍', rarity: 'unique', flavor: '白金纹路随念气流动而明灭。', base: { patk: 14, intel: 18, hp: 180, critRate: 0.02 }, special: 'crit_cdr' },
      { setId: 'tigerstance', classId: 'nen', slot: 'bottom', name: '龙虎之势·青纹长裤', rarity: 'unique', flavor: '青纹如风，步法如虎。', base: { patk: 12, intel: 16, hp: 150, moveSpeed: 0.03 }, special: 'low_hp_sa' },
    ],
  },
  {
    id: 'lightorbit',
    classId: 'nen',
    name: '光之环绕',
    two: `2件套：念力环绕伤害 +${Math.round((SET_NUM.orbitMul - 1) * 100)}%，环绕半径 +24。`,
    three: `3件套：狮子吼与聚念气功波伤害 +${Math.round((SET_NUM.nenHeavyMul - 1) * 100)}%，光之兵刃暴击率再 +8%。`,
    pieces: [
      { setId: 'lightorbit', classId: 'nen', slot: 'bracelet', name: '光之环绕·念珠手环', rarity: 'unique', flavor: '念珠自行环绕手腕，像三颗小太阳。', base: { patk: 12, critRate: 0.03, intel: 24 }, special: 'chain_lightning' },
      { setId: 'lightorbit', classId: 'nen', slot: 'necklace', name: '光之环绕·光之吊坠', rarity: 'unique', flavor: '吊坠里的光从不熄灭。', base: { patk: 10, intel: 30, hp: 120 }, special: 'holy_shield' },
      { setId: 'lightorbit', classId: 'nen', slot: 'ring', name: '光之环绕·聚念指环', rarity: 'epic', flavor: '聚念于一指，气功波因此更盛。', base: { critRate: 0.04, critDmg: 0.12, intel: 24 }, special: 'execute' },
    ],
  },
  // ── DNF 式史诗防具套（5 件：头肩/上衣/下装/腰带/鞋）──────────────────
  // 强度定位：高于普通套装、低于神话单件与无限毕业套；效果模仿 DNF 史诗的
  // 「核心技能强化 + 条件触发形态」模式（光之兵刃强化、重火器改良、祝福强化、低血爆发），文案原创。
  {
    id: 'epic_nen', classId: 'nen', name: '百花凌光', epic: true,
    two: '2件套：智力 +30，技能攻击力 +5%，伤害增加 +3%（黄字）。',
    three: '3件套：光之兵刃/风之气息开启时伤害额外 +8%，蓄力速度 +25%（更快蓄满攒三花）。',
    five: '5件套：全部伤害 +10%，附加伤害 +4%（白字）。满蓄释放时展开「念气罩」护盾（12% 生命），二觉消耗三花时每朵额外 +10% 伤害。',
    pieces: [
      { setId: 'epic_nen', classId: 'nen', slot: 'shoulder', name: '百花凌光·念气护肩', rarity: 'epic', flavor: '护肩上的念纹会在蓄力时一朵朵亮起。', base: { hp: 150, defense: 16, intel: 26 }, special: 'charge_boost' },
      { setId: 'epic_nen', classId: 'nen', slot: 'top', name: '百花凌光·白金念袍', rarity: 'epic', flavor: '袍面绣着百花，念气过处花开。', base: { hp: 260, defense: 26, intel: 44 }, special: 'holy_shield' },
      { setId: 'epic_nen', classId: 'nen', slot: 'bottom', name: '百花凌光·青岚长裤', rarity: 'epic', flavor: '步法带风，裤脚的青纹从不静止。', base: { hp: 210, defense: 20, intel: 24, moveSpeed: 0.03 }, special: 'crit_cdr' },
      { setId: 'epic_nen', classId: 'nen', slot: 'belt', name: '百花凌光·聚念腰带', rarity: 'epic', flavor: '腰带扣是一颗小小的念气核心。', base: { hp: 130, defense: 14, intel: 28, mp: 60 }, special: 'charge_boost' },
      { setId: 'epic_nen', classId: 'nen', slot: 'shoes', name: '百花凌光·踏光布靴', rarity: 'epic', flavor: '踏过的地面会留下一瞬光痕。', base: { moveSpeed: 0.07, defense: 12, intel: 20 }, special: 'kill_heal' },
    ],
  },
  {
    id: 'epic_launcher', classId: 'launcher', name: '惊雷重火', epic: true,
    two: '2件套：智力 +30，技能攻击力 +5%，伤害增加 +3%（黄字）。',
    three: '3件套：重火器技能攻击力 +12%，重火器冷却 -10%。',
    five: '5件套：全部伤害 +10%，附加伤害 +4%（白字）。重火器命中时召唤追踪导弹追加爆炸（45% 伤害，4 秒内冷）。',
    pieces: [
      { setId: 'epic_launcher', classId: 'launcher', slot: 'shoulder', name: '惊雷重火·弹链肩甲', rarity: 'epic', flavor: '肩甲上缠着一整条备用弹链。', base: { hp: 170, defense: 20, str: 26 }, special: 'micro_missiles' },
      { setId: 'epic_launcher', classId: 'launcher', slot: 'top', name: '惊雷重火·天界军装', rarity: 'epic', flavor: '天界军工的最高规格，防弹只是附带。', base: { hp: 280, defense: 30, str: 44 }, special: 'low_hp_sa' },
      { setId: 'epic_launcher', classId: 'launcher', slot: 'bottom', name: '惊雷重火·重装长裤', rarity: 'epic', flavor: '裤袋里永远有下一发炮弹。', base: { hp: 220, defense: 22, str: 24, atkSpeed: 0.03 }, special: 'crit_cdr' },
      { setId: 'epic_launcher', classId: 'launcher', slot: 'belt', name: '惊雷重火·火控腰带', rarity: 'epic', flavor: '腰带上的火控芯片替你算好了提前量。', base: { hp: 140, defense: 16, str: 28, critRate: 0.02 }, special: 'overcharge' },
      { setId: 'epic_launcher', classId: 'launcher', slot: 'shoes', name: '惊雷重火·推进军靴', rarity: 'epic', flavor: '后跳时靴跟的推进器会先替你动。', base: { moveSpeed: 0.07, defense: 14, str: 20 }, special: 'kill_heal' },
    ],
  },
  {
    id: 'epic_priest', classId: 'priest', name: '圣光裁决', epic: true,
    two: '2件套：智力 +30，技能攻击力 +5%，伤害增加 +3%（黄字）。',
    three: '3件套：治疗量 +20%，护盾量 +30%，勇气祝福期间伤害 +8%。',
    five: '5件套：全部伤害 +10%，附加伤害 +4%（白字）。圣光技能命中时降下裁决光柱追加伤害并获得护盾（3 秒内冷）。',
    pieces: [
      { setId: 'epic_priest', classId: 'priest', slot: 'shoulder', name: '圣光裁决·白银肩甲', rarity: 'epic', flavor: '肩甲上的十字会在祈祷时发热。', base: { hp: 180, defense: 22, intel: 26 }, special: 'holy_shield' },
      { setId: 'epic_priest', classId: 'priest', slot: 'top', name: '圣光裁决·圣光胸甲', rarity: 'epic', flavor: '胸口的光核是整套铠甲的心脏。', base: { hp: 300, defense: 32, intel: 44 }, special: 'thorns' },
      { setId: 'epic_priest', classId: 'priest', slot: 'bottom', name: '圣光裁决·蓝纹战袍', rarity: 'epic', flavor: '战袍下摆的祈祷文一针一线都是祝福。', base: { hp: 230, defense: 24, intel: 24, mp: 70 }, special: 'kill_heal' },
      { setId: 'epic_priest', classId: 'priest', slot: 'belt', name: '圣光裁决·圣纹腰带', rarity: 'epic', flavor: '腰带扣上刻着第一句祷言。', base: { hp: 150, defense: 18, intel: 28, mp: 50 }, special: 'holy_shield' },
      { setId: 'epic_priest', classId: 'priest', slot: 'shoes', name: '圣光裁决·朝圣银靴', rarity: 'epic', flavor: '走过的路，黑暗会绕开。', base: { moveSpeed: 0.07, defense: 16, intel: 20 }, special: 'chain_lightning' },
    ],
  },
  {
    id: 'epic_berserker', classId: 'berserker', name: '血怒誓约', epic: true,
    two: '2件套：智力 +30，技能攻击力 +5%，伤害增加 +3%（黄字）。',
    three: '3件套：血气技能伤害 +12%，攻击命中吸血 +2%。',
    five: '5件套：全部伤害 +10%，附加伤害 +4%（白字）。生命低于 50% 时技能命中引发血爆追加伤害并吸血（3 秒内冷），暴走/狂暴之力持续 +20%。',
    pieces: [
      { setId: 'epic_berserker', classId: 'berserker', slot: 'shoulder', name: '血怒誓约·鬼神肩甲', rarity: 'epic', flavor: '肩甲上的鬼面会随怒气睁眼。', base: { hp: 180, defense: 18, str: 28 }, special: 'blood_drain' },
      { setId: 'epic_berserker', classId: 'berserker', slot: 'top', name: '血怒誓约·敞怀血甲', rarity: 'epic', flavor: '甲胄敞着怀，伤口就是誓约的签名。', base: { hp: 290, defense: 26, str: 46 }, special: 'low_hp_sa' },
      { setId: 'epic_berserker', classId: 'berserker', slot: 'bottom', name: '血怒誓约·血纹重裤', rarity: 'epic', flavor: '血纹爬满裤腿，像活着的血管。', base: { hp: 230, defense: 20, str: 26, atkSpeed: 0.03 }, special: 'execute' },
      { setId: 'epic_berserker', classId: 'berserker', slot: 'belt', name: '血怒誓约·锁链腰带', rarity: 'epic', flavor: '锁链锁住的是鬼手，不是腰。', base: { hp: 150, defense: 16, str: 30, critDmg: 0.06 }, special: 'blood_drain' },
      { setId: 'epic_berserker', classId: 'berserker', slot: 'shoes', name: '血怒誓约·踏血重靴', rarity: 'epic', flavor: '靴底的花纹是干涸的血迹。', base: { moveSpeed: 0.07, defense: 14, str: 22 }, special: 'kill_heal' },
    ],
  },
]

export function setById(id: string): SetDef | undefined {
  return SETS.find((s) => s.id === id)
}

export function allPieces(): SetPiece[] {
  return SETS.flatMap((s) => s.pieces)
}
