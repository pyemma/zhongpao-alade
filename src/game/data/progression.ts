import type { EquipSlot, SpecialId } from '../types'

/**
 * 神话 / 无限品级与技能关联（协同）定义。
 * 神话：无套装，单件强力特效。无限：7 件全齐才激活套装效果。
 */

export interface MythicDef {
  name: string
  slot: EquipSlot
  special: SpecialId
  icon: string
  flavor: string
  classId?: string
}

/** 神话装备：每件独立名字/图标/特效，三者互相关联。 */
export const MYTHICS: MythicDef[] = [
  { name: '神话·霸主之握', slot: 'bracelet', special: 'mythic_overlord', icon: 'mythic-overlord-grip', flavor: '金色巨爪握碎王座，握住它的人不需要第二件装备。' },
  { name: '神话·苍穹战衣', slot: 'top', special: 'mythic_overlord', icon: 'mythic-sky-armor', flavor: '天穹之下，唯我独尊。' },
  { name: '神话·处刑者之瞳', slot: 'necklace', special: 'mythic_executioner', icon: 'mythic-executioner-eye', flavor: '血色竖瞳看谁，谁的弱点就先流血。' },
  { name: '神话·断头台指环', slot: 'ring', special: 'mythic_executioner', icon: 'mythic-guillotine-ring', flavor: '指环上的小铡刀，只为最后一击落下。' },
  { name: '神话·不朽之心', slot: 'ring', special: 'mythic_immortal', icon: 'mythic-immortal-heart', flavor: '金色心脏永不停跳，伤口随心跳愈合。' },
  { name: '神话·深渊行者', slot: 'bottom', special: 'mythic_immortal', icon: 'mythic-abyss-walker', flavor: '从深渊里走出来的人，不再怕黑。' },
  { name: '神话·风暴行者', slot: 'shoes', special: 'mythic_tempest', icon: 'mythic-tempest-boots', flavor: '靴底缠着闪电，风追不上穿它的人。' },
  { name: '神话·疾风护腕', slot: 'bracelet', special: 'mythic_tempest', icon: 'mythic-gale-bracer', flavor: '青色旋风绕腕，出手快过回声。' },
  { name: '神话·灭世重炮·神罚', slot: 'weapon', special: 'mythic_overlord', icon: 'mythic-godfall-cannon', classId: 'launcher', flavor: '炮口铭刻着神的名字——被划掉的那个。' },
  { name: '神话·噬魂巨剑·饕餮', slot: 'weapon', special: 'mythic_immortal', icon: 'mythic-taotie-blade', classId: 'berserker', flavor: '剑身张着嘴，饮血者亦被饮。' },
  { name: '神话·审判十字架·天谴', slot: 'weapon', special: 'mythic_executioner', icon: 'mythic-wrath-cross', classId: 'priest', flavor: '圣光落下时，先问罪，后救赎。' },
  { name: '神话·念帝臂铠·旋天', slot: 'weapon', special: 'mythic_tempest', icon: 'mythic-sky-nen', classId: 'nen', flavor: '臂铠上的念气漩涡永不停转。' },
]

export const MYTHIC_SPECIAL_DESC: Partial<Record<SpecialId, string>> = {
  mythic_overlord: '神话特效·霸主：全部伤害 +25%。重型技能命中时霸主巨爪从天拍下，范围追加 55% 伤害并击飞（2.5 秒内冷）。',
  mythic_executioner: '神话特效·处刑：暴击伤害额外 +50%。技能对 30% 血量以下敌人变为处决形态 +35%；暴击召唤断头台落刃追加 70% 伤害（1.8 秒内冷）。',
  mythic_immortal: '神话特效·不朽：攻击吸血 5%，生命上限 +15%，吸血溢出转护盾。受重击触发不朽护盾（12 秒内冷）；致命伤免死并回复 25% 生命（60 秒内冷）。',
  mythic_tempest: '神话特效·风暴：攻击速度 +18%，移动速度 +15%，冷却缩减 +10%。技能命中处留下一道旋风残影持续切割 1.4 秒（3 秒内冷）。',
}

export const INFINITY_SET_ID = 'infinity'
export const INFINITY_PIECES: { slot: EquipSlot; name: string; icon: string }[] = [
  { slot: 'weapon', name: '无限·终焉之器', icon: 'infinity-weapon' },
  { slot: 'top', name: '无限·永恒战衣', icon: 'infinity-top' },
  { slot: 'bottom', name: '无限·轮回长裤', icon: 'infinity-bottom' },
  { slot: 'shoes', name: '无限·光速战靴', icon: 'infinity-shoes' },
  { slot: 'bracelet', name: '无限·星环手镯', icon: 'infinity-bracelet' },
  { slot: 'necklace', name: '无限·宇宙吊坠', icon: 'infinity-necklace' },
  { slot: 'ring', name: '无限·奇点指环', icon: 'infinity-ring' },
]
/** 制造消耗：神话=神话碎片+强化石+金币；无限=无限核心+神话碎片+金币。 */
export const MYTHIC_CRAFT_COST = { shards: 30, stones: 20, gold: 5000 }
export const INFINITY_CRAFT_COST = { cores: 12, shards: 30, gold: 10000 }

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
    { source: 'nlotus', target: 'nwave' },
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
