/**
 * 职业被动技能：1 级免费自带（= 历史效果，旧存档不削弱），可消耗技能点
 * 升到 5 级（与主动技能共用技能点池，形成取舍），每升 1 级效果 +15% 相对。
 * 角色等级缩放 passiveScale 保留（每级 +2%，15 级后封顶 +30%）：不加点
 * 也随等级成长，加点倍率 passiveLevelMul 叠乘其上。
 * 三花聚顶不吃 passiveScale/通用倍率，1 级为固定规格，升级小幅提升每朵数值。
 * game.ts 的触发逻辑与 Town 技能书的数值展示共用这里的常量，避免两边写死不一致。
 */

export function passiveScale(level: number): number {
  return 1 + 0.02 * Math.min(15, Math.max(0, level - 1))
}

/** 被动最高等级（1 级免费，升满共耗 4 点/个）。 */
export const PASSIVE_LV_MAX = 5
/** 被动每升 1 级的效果相对提升。 */
export const PASSIVE_LV_STEP = 0.15

/** 被动等级倍率：Lv.1 = 1（现有效果），Lv.5 = 1.6。 */
export function passiveLevelMul(passiveLevel: number): number {
  return 1 + PASSIVE_LV_STEP * (Math.min(PASSIVE_LV_MAX, Math.max(1, passiveLevel)) - 1)
}

/** 三花聚顶按被动等级的每朵数值（Lv.1 = 固定规格）。 */
export function sanhuaStats(passiveLevel: number) {
  const up = Math.min(PASSIVE_LV_MAX, Math.max(1, passiveLevel)) - 1
  return {
    maxFlowers: SANHUA.maxFlowers,
    castSpeedPerFlower: SANHUA.castSpeedPerFlower + 0.005 * up,
    dmgPerFlower: SANHUA.dmgPerFlower + 0.005 * up,
    skyDmgPerFlower: SANHUA.skyDmgPerFlower + 0.02 * up,
    skyRangePerFlower: SANHUA.skyRangePerFlower + 0.01 * up,
  }
}

const pct = (v: number) => {
  const n = v * 100
  return `${Number.isInteger(Math.round(n * 10) / 10) ? Math.round(n) : (Math.round(n * 10) / 10).toFixed(1)}%`
}

/** 女气功·三花聚顶（固定规格）。 */
export const SANHUA = {
  maxFlowers: 3,
  castSpeedPerFlower: 0.08,
  dmgPerFlower: 0.06,
  skyDmgPerFlower: 0.25,
  skyRangePerFlower: 0.12,
} as const

/** 女气功·念气亲和。 */
export const NEN_AFFINITY = { dmgPerToggle: 0.03, allOnDmg: 0.08, allOnMove: 0.05 } as const

/** 女气功·气功精通。 */
export const NEN_MASTERY = { chargeSpeed: 0.25, fullChargeDmg: 0.1 } as const

/** 枪炮师·重火器精通。 */
export const HEAVY_MASTERY = { maxStacks: 5, dmgPerStack: 0.03, dur: 6, icd: 0.4 } as const

/** 枪炮师·弹药改良。 */
export const AMMO_REFINE = { chance: 0.25, mpRefund: 12, cdRefund: 0.5, icd: 2 } as const

/** 枪炮师·炮火压制。 */
export const SUPPRESSION = { maxStacks: 10, dmgPerStack: 0.02, dur: 3 } as const

/** 圣职·圣光庇护。 */
export const HOLY_AEGIS = { chance: 0.3, shieldRatio: 0.08, healRatio: 0.03, icd: 10 } as const

/** 圣职·审判之光。 */
export const JUDGMENT_LIGHT = { eliteBossDmg: 0.18 } as const

/** 圣职·虔诚。 */
export const PIETY = { mpRestore: 4, cdRefund: 0.15, icd: 0.8 } as const

/** 狂战士·血气唤醒（原有机制，正式列为被动）。 */
export const BLOOD_AWAKEN = { maxDmg: 0.42, maxCrit: 0.12, maxAtkSpeed: 0.2 } as const

/** 狂战士·嗜血狂潮。 */
export const BLOOD_TIDE = { maxStacks: 5, dmgPerStack: 0.04, healRatio: 0.025, dur: 8 } as const

/** 狂战士·狂怒之心。 */
export const FURY_HEART = { maxStacks: 5, skillDmg: 0.25, dur: 3, icd: 0.5 } as const

export interface PassiveDef {
  id: string
  name: string
  /** 按当前角色等级生成带实际数值的说明。 */
  desc: (level: number, passiveLevel?: number) => string
}

export const PASSIVES: Record<string, PassiveDef[]> = {
  nen: [
    {
      id: 'p_sanhua',
      name: '三花聚顶',
      desc: (_lv, plv = 1) => {
        const sh = sanhuaStats(plv)
        return `狮子吼/聚念气功波蓄力蓄满释放时凝聚一朵花（上限 ${sh.maxFlowers} 朵，HUD 显示）。每朵花使技能释放速度 +${pct(sh.castSpeedPerFlower)}、伤害 +${pct(sh.dmgPerFlower)}。释放二觉【念帝旋天破】时自动消耗全部花朵，每朵使二觉伤害 +${pct(sh.skyDmgPerFlower)}、范围 +${pct(sh.skyRangePerFlower)}。二觉与三觉【念印幻流破】不再蓄力，点按即放。`
      },
    },
    {
      id: 'p_nen_affinity',
      name: '念气亲和',
      desc: (lv, plv = 1) => {
        const s = passiveScale(lv) * passiveLevelMul(plv)
        return `龙虎拳/光之兵刃/风之气息/念力环绕每开启一个，伤害 +${pct(NEN_AFFINITY.dmgPerToggle * s)}；四个全开时额外伤害 +${pct(NEN_AFFINITY.allOnDmg * s)}、移动速度 +${pct(NEN_AFFINITY.allOnMove * s)}（四气归元）。`
      },
    },
    {
      id: 'p_nen_mastery',
      name: '气功精通',
      desc: (lv, plv = 1) => {
        const s = passiveScale(lv) * passiveLevelMul(plv)
        return `蓄力速度 +${pct(NEN_MASTERY.chargeSpeed * s)}（更快蓄满攒花），满蓄释放的技能伤害额外 +${pct(NEN_MASTERY.fullChargeDmg * s)}。`
      },
    },
  ],
  launcher: [
    {
      id: 'p_heavy_mastery',
      name: '重火器精通',
      desc: (lv, plv = 1) => {
        const s = passiveScale(lv) * passiveLevelMul(plv)
        return `重型技能命中叠加 1 层热能（上限 ${HEAVY_MASTERY.maxStacks} 层，持续 ${HEAVY_MASTERY.dur} 秒，命中刷新），每层使技能伤害 +${pct(HEAVY_MASTERY.dmgPerStack * s)}。`
      },
    },
    {
      id: 'p_ammo_refine',
      name: '弹药改良',
      desc: (lv, plv = 1) => {
        const s = passiveScale(lv) * passiveLevelMul(plv)
        return `暴击时 ${pct(AMMO_REFINE.chance * s)} 概率返还 ${AMMO_REFINE.mpRefund} 点魔力，并使全部技能冷却 -${AMMO_REFINE.cdRefund} 秒（${AMMO_REFINE.icd} 秒内冷）。`
      },
    },
    {
      id: 'p_suppression',
      name: '炮火压制',
      desc: (lv, plv = 1) => {
        const s = passiveScale(lv) * passiveLevelMul(plv)
        return `连续命中同一敌人叠加压制（上限 ${SUPPRESSION.maxStacks} 层），每层使对该敌人的伤害 +${pct(SUPPRESSION.dmgPerStack * s)}；切换目标或 ${SUPPRESSION.dur} 秒未命中时清零。`
      },
    },
  ],
  priest: [
    {
      id: 'p_holy_aegis',
      name: '圣光庇护',
      desc: (lv, plv = 1) => {
        const s = passiveScale(lv) * passiveLevelMul(plv)
        return `受击时 ${pct(HOLY_AEGIS.chance * s)} 概率获得 ${pct(HOLY_AEGIS.shieldRatio * s)} 生命上限的护盾并回复 ${pct(HOLY_AEGIS.healRatio * s)} 生命（${HOLY_AEGIS.icd} 秒内冷）。`
      },
    },
    {
      id: 'p_judgment_light',
      name: '审判之光',
      desc: (lv, plv = 1) => `对精英与 Boss 造成的伤害 +${pct(JUDGMENT_LIGHT.eliteBossDmg * passiveScale(lv) * passiveLevelMul(plv))}，勇气祝福期间进一步提高。`,
    },
    {
      id: 'p_piety',
      name: '虔诚',
      desc: (lv, plv = 1) => {
        const s = passiveScale(lv) * passiveLevelMul(plv)
        return `技能命中敌人时回复 ${Math.round(PIETY.mpRestore * s)} 点魔力，并使全部技能冷却 -${PIETY.cdRefund} 秒（${PIETY.icd} 秒内冷）。`
      },
    },
  ],
  berserker: [
    {
      id: 'p_blood_awaken',
      name: '血气唤醒',
      desc: (lv, plv = 1) => {
        const s = passiveScale(lv) * passiveLevelMul(plv)
        return `生命越低越强：按已损失生命比例，伤害最高 +${pct(BLOOD_AWAKEN.maxDmg * s)}、暴击率最高 +${pct(BLOOD_AWAKEN.maxCrit * s)}、攻击速度最高 +${pct(BLOOD_AWAKEN.maxAtkSpeed * s)}。`
      },
    },
    {
      id: 'p_blood_tide',
      name: '嗜血狂潮',
      desc: (lv, plv = 1) => {
        const s = passiveScale(lv) * passiveLevelMul(plv)
        return `击杀敌人回复 ${pct(BLOOD_TIDE.healRatio * s)} 生命并叠加 1 层血潮（上限 ${BLOOD_TIDE.maxStacks} 层，持续 ${BLOOD_TIDE.dur} 秒，击杀刷新），每层伤害 +${pct(BLOOD_TIDE.dmgPerStack * s)}。`
      },
    },
    {
      id: 'p_fury_heart',
      name: '狂怒之心',
      desc: (lv, plv = 1) => {
        const s = passiveScale(lv) * passiveLevelMul(plv)
        return `受击积攒 1 层狂怒（上限 ${FURY_HEART.maxStacks} 层）；积满时自动点燃，${FURY_HEART.dur} 秒内技能伤害 +${pct(FURY_HEART.skillDmg * s)} 并清空层数。`
      },
    },
  ],
}
