import type { EquipSlot, SpecialId } from '../types'

/**
 * 神话 / 无限品级与技能关联（协同）定义。
 * 神话：无套装，单件强力特效。无限：7 件全齐才激活套装效果。
 */

export interface MythicDef {
  name: string
  slot: EquipSlot
  special: SpecialId
  flavor: string
}

export const MYTHICS: MythicDef[] = [
  { name: '神话·霸主之握', slot: 'bracelet', special: 'mythic_overlord', flavor: '握住它的人，不需要第二件装备。' },
  { name: '神话·处刑者之瞳', slot: 'necklace', special: 'mythic_executioner', flavor: '它看谁，谁的弱点就先流血。' },
  { name: '神话·不朽之心', slot: 'ring', special: 'mythic_immortal', flavor: '心跳声比战鼓更稳。' },
  { name: '神话·风暴行者', slot: 'shoes', special: 'mythic_tempest', flavor: '风追不上穿它的人。' },
  { name: '神话·苍穹战衣', slot: 'top', special: 'mythic_overlord', flavor: '天穹之下，唯我独尊。' },
  { name: '神话·深渊行者', slot: 'bottom', special: 'mythic_immortal', flavor: '从深渊里走出来的人，不再怕黑。' },
]

export const MYTHIC_SPECIAL_DESC: Partial<Record<SpecialId, string>> = {
  mythic_overlord: '神话特效·霸主：全部伤害 +25%。',
  mythic_executioner: '神话特效·处刑：暴击伤害额外 +50%。',
  mythic_immortal: '神话特效·不朽：攻击吸血 5%，生命上限 +15%。',
  mythic_tempest: '神话特效·风暴：攻击速度 +18%，移动速度 +15%，冷却缩减 +10%。',
}

export const INFINITY_SET_ID = 'infinity'
export const INFINITY_PIECES: { slot: EquipSlot; name: string }[] = [
  { slot: 'weapon', name: '无限·终焉之器' },
  { slot: 'top', name: '无限·永恒战衣' },
  { slot: 'bottom', name: '无限·轮回长裤' },
  { slot: 'shoes', name: '无限·光速战靴' },
  { slot: 'bracelet', name: '无限·星环手镯' },
  { slot: 'necklace', name: '无限·宇宙吊坠' },
  { slot: 'ring', name: '无限·奇点指环' },
]
export const INFINITY_DESC =
  '无限套装（7/7 全齐激活）：全属性 +20%，技能攻击力 +35%，全部伤害 +30%。未集齐时无套装效果。'

/** 技能关联：升级 source，每级给 target 伤害 +SYNERGY_PER_LV。 */
export const SYNERGY_PER_LV = 0.03
export const SKILL_LV_MAX = 10
export const SKILL_LV_DMG = 0.08
export const POINTS_PER_LEVEL = 2

export interface Synergy { source: string; target: string }
export const SYNERGIES: Record<string, Synergy[]> = {
  launcher: [
    { source: 'gatling', target: 'cannon' },
    { source: 'laser', target: 'satellite' },
    { source: 'flame', target: 'nuke' },
    { source: 'orb', target: 'laser' },
    { source: 'kick', target: 'basic' },
  ],
  nen: [
    { source: 'ntiger', target: 'nbasic' },
    { source: 'norbit', target: 'nroar' },
    { source: 'ndragon', target: 'nwave' },
    { source: 'nblade', target: 'nbasic' },
    { source: 'nwind', target: 'ntiger' },
  ],
  berserker: [
    { source: 'bmountain', target: 'bcross' },
    { source: 'bhand', target: 'brage' },
    { source: 'bfury', target: 'bbasic' },
    { source: 'bblood', target: 'bblade' },
    { source: 'bfrenzy', target: 'bcrash' },
  ],
  priest: [
    { source: 'hstrike', target: 'hcross' },
    { source: 'hpillar', target: 'horb' },
    { source: 'haura', target: 'hbasic' },
    { source: 'hhonor', target: 'hstrike' },
    { source: 'hbless', target: 'hpillar' },
  ],
}

/** 通用关联：任意职业，普攻与第一个技能互通（在数据补齐前兜底）。 */
export function synergiesFor(classId: string, skillIds: string[]): Synergy[] {
  const defined = SYNERGIES[classId] ?? []
  if (defined.length) return defined.filter((s) => skillIds.includes(s.source) && skillIds.includes(s.target))
  const out: Synergy[] = []
  for (let i = 0; i + 1 < skillIds.length; i += 2) out.push({ source: skillIds[i], target: skillIds[i + 1] })
  return out
}

/** 技能等级 + 关联带来的伤害倍率。levels: skillId -> 已投入点数（0 起，1 级为基础）。 */
export function skillDamageMul(classId: string, skillIds: string[], levels: Record<string, number>, skillId: string): number {
  let mul = 1 + (levels[skillId] ?? 0) * SKILL_LV_DMG
  for (const s of synergiesFor(classId, skillIds)) {
    if (s.target === skillId) mul += (levels[s.source] ?? 0) * SYNERGY_PER_LV
  }
  return mul
}
