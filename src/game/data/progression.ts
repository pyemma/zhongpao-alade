import type { EquipSlot, SpecialId } from '../types'

/**
 * 神话 / 无限品级与技能关联（协同）定义。
 * 神话：无套装，单件触发型形态特效。无限：毕业套装，单件属性最高，3/5/7 件阶梯属性 + 7 件套装级规则特效（与神话单件触发区分）。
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
  { name: '神话·陨星之链', slot: 'necklace', special: 'mythic_meteor', icon: 'mythic-meteor-chain', flavor: '链坠是一颗没烧完的陨星，夜里能听见它坠落的声音。' },
  { name: '神话·坠星之靴', slot: 'shoes', special: 'mythic_meteor', icon: 'mythic-meteor-boots', flavor: '每一步都像星辰落地，地面先替你害怕。' },
  { name: '神话·星陨重炮·天坠', slot: 'weapon', special: 'mythic_meteor', icon: 'mythic-meteor-cannon', classId: 'launcher', flavor: '炮膛里装的不是炮弹，是一小片星空。' },
  { name: '神话·时滞指环', slot: 'ring', special: 'mythic_timewarp', icon: 'mythic-timewarp-ring', flavor: '戒面上的沙漏永远漏不完，敌人的时间先漏完了。' },
  { name: '神话·凝时护腕', slot: 'bracelet', special: 'mythic_timewarp', icon: 'mythic-timewarp-bracer', flavor: '腕上的表针走得比世界慢半拍，出手却快一拍。' },
  { name: '神话·时滞十字架·永恒一瞬', slot: 'weapon', special: 'mythic_timewarp', icon: 'mythic-timewarp-cross', classId: 'priest', flavor: '圣光落下之前，先把这一瞬钉在原地。' },
  { name: '神话·血怒战衣', slot: 'top', special: 'mythic_crimson', icon: 'mythic-crimson-armor', flavor: '甲胄上的血纹随心跳明灭，伤得越重，烧得越旺。' },
  { name: '神话·血怒巨剑·狂澜', slot: 'weapon', special: 'mythic_crimson', icon: 'mythic-crimson-blade', classId: 'berserker', flavor: '剑身饮血后会自己震动，像在催你再砍一刀。' },
]

export const MYTHIC_SPECIAL_DESC: Partial<Record<SpecialId, string>> = {
  mythic_overlord: '神话特效·霸主：全部伤害 +25%。重型技能命中时霸主巨爪从天拍下，范围追加 55% 伤害并击飞（2.5 秒内冷）。',
  mythic_executioner: '神话特效·处刑：暴击伤害额外 +50%。技能对 30% 血量以下敌人变为处决形态 +35%；暴击召唤断头台落刃追加 70% 伤害（1.8 秒内冷）。',
  mythic_immortal: '神话特效·不朽：攻击吸血 5%，生命上限 +15%，吸血溢出转护盾。受重击触发不朽护盾（12 秒内冷）；致命伤免死并回复 25% 生命（60 秒内冷）。',
  mythic_tempest: '神话特效·风暴：攻击速度 +18%，移动速度 +15%，冷却缩减 +10%。技能命中处留下一道旋风残影持续切割 1.4 秒（3 秒内冷）。',
  mythic_meteor: '神话特效·星陨：技能攻击力 +15%，属性强化 +20。技能命中时召唤陨石雨轰击目标区域，追加 90% 伤害并击飞（3 秒内冷）。',
  mythic_timewarp: '神话特效·时滞：冷却缩减 +12%。技能命中时冻结目标周围敌人 1.2 秒（Boss 减速），并返还全部技能 1 秒冷却（4 秒内冷）。',
  mythic_crimson: '神话特效·血怒：生命越低伤害越高（最多 +45%）。技能命中时血爆追加 40% 伤害并吸血（2 秒内冷）。',
  anton_magic: '荒古特效·魔能：技能攻击力 +35%，附加伤害 +6%（白字）。技能命中吸收魔能（上限 100），充满后自动释放魔能 12 秒：技能伤害再 +20%、移速 +10%，结束时魔能爆炸。',
}

export const INFINITY_SET_ID = 'infinity'
export const INFINITY_VOID_SET_ID = 'infinity_void'
export const INFINITY_PIECES: { slot: EquipSlot; name: string; icon: string }[] = [
  { slot: 'weapon', name: '无限·终焉之器', icon: 'infinity-weapon' },
  { slot: 'top', name: '无限·永恒战衣', icon: 'infinity-top' },
  { slot: 'bottom', name: '无限·轮回长裤', icon: 'infinity-bottom' },
  { slot: 'shoes', name: '无限·光速战靴', icon: 'infinity-shoes' },
  { slot: 'bracelet', name: '无限·星环手镯', icon: 'infinity-bracelet' },
  { slot: 'necklace', name: '无限·宇宙吊坠', icon: 'infinity-necklace' },
  { slot: 'ring', name: '无限·奇点指环', icon: 'infinity-ring' },
]
/** 第二套无限「无限·虚空」：与原无限套各自计数，可混搭但互不凑数。 */
export const INFINITY_VOID_PIECES: { slot: EquipSlot; name: string; icon: string; setId: string }[] = [
  { slot: 'weapon', name: '无限·虚空之器', icon: 'infinity-void-weapon', setId: INFINITY_VOID_SET_ID },
  { slot: 'top', name: '无限·虚空战衣', icon: 'infinity-void-top', setId: INFINITY_VOID_SET_ID },
  { slot: 'bottom', name: '无限·虚空长裤', icon: 'infinity-void-bottom', setId: INFINITY_VOID_SET_ID },
  { slot: 'shoes', name: '无限·虚空战靴', icon: 'infinity-void-shoes', setId: INFINITY_VOID_SET_ID },
  { slot: 'bracelet', name: '无限·虚空手镯', icon: 'infinity-void-bracelet', setId: INFINITY_VOID_SET_ID },
  { slot: 'necklace', name: '无限·虚空吊坠', icon: 'infinity-void-necklace', setId: INFINITY_VOID_SET_ID },
  { slot: 'ring', name: '无限·虚空指环', icon: 'infinity-void-ring', setId: INFINITY_VOID_SET_ID },
]
export const INFINITY_VOID_DESC =
  '无限·虚空套装（毕业套装，3/5/7 件阶梯激活）：3 件冷却缩减 +10%、技能攻击力 +10%、附加伤害 +3%（白字）；5 件冷却缩减 +18%、技能攻击力 +18%、附加伤害 +5%、移动速度 +8%、全部伤害 +8%；7 件冷却缩减 +25%、技能攻击力 +28%、附加伤害 +8%、全部伤害 +15%，并激活套装特效「虚空领域」：技能命中撕开持续 3 秒的虚空领域（4 秒内冷），把周围敌人吸向中心并持续切割，领域内敌人受到的伤害 +15%。与永恒套各自计数。'

/** 制造消耗：神话/无限除碎片核心外，还需各地下城产出的特色材料。 */
export interface CraftCost { shards: number; cores: number; stones: number; gold: number; ice: number; ember: number; void: number; magic: number }
const noCost: CraftCost = { shards: 0, cores: 0, stones: 0, gold: 0, ice: 0, ember: 0, void: 0, magic: 0 }
export const MYTHIC_CRAFT_COST: CraftCost = { ...noCost, shards: 75, stones: 50, gold: 15000 }
export const INFINITY_CRAFT_COST: CraftCost = { ...noCost, cores: 24, shards: 75, gold: 30000, ice: 8, ember: 8 }
export const INFINITY_VOID_CRAFT_COST: CraftCost = { ...noCost, cores: 20, shards: 60, gold: 30000, void: 25 }
/** 神话制造按特效追加特色材料：霸主/不朽需熔火精华，处刑/风暴需冰晶核心，新特效需虚空残片。 */
export function mythicCraftCost(def: MythicDef): CraftCost {
  const c = { ...MYTHIC_CRAFT_COST }
  if (def.special === 'mythic_overlord' || def.special === 'mythic_immortal') c.ember = 10
  else if (def.special === 'mythic_executioner' || def.special === 'mythic_tempest') c.ice = 10
  else c.void = 15
  return c
}
export function infinityCraftCost(piece: { setId?: string }): CraftCost {
  return piece.setId === INFINITY_VOID_SET_ID ? INFINITY_VOID_CRAFT_COST : INFINITY_CRAFT_COST
}

export const INFINITY_DESC =
  '无限·永恒套装（毕业套装，3/5/7 件阶梯激活）：3 件全属性 +8%、技能攻击力 +12%、属性强化 +10；5 件全属性 +14%、技能攻击力 +22%、属性强化 +18、伤害增加 +3%（黄字）、全部伤害 +15%；7 件全属性 +22%、技能攻击力 +38%、属性强化 +28、伤害增加 +6%、全部伤害 +30%，并激活套装特效「永恒回响」：技能命中积攒连锁（每层全部伤害 +3%，上限 10 层，跨房间不清零），满层时重置全部技能冷却并回复 50% 魔力，连锁回落至 5 层。'

/** 技能关联：升级 source，每级给 target 伤害 +SYNERGY_PER_LV。 */
export const SYNERGY_PER_LV = 0.03
export const SKILL_LV_MAX = 10
export const SKILL_LV_DMG = 0.08
export const POINTS_PER_LEVEL = 2

/**
 * 等级里程碑（按等级 retroactive 计算，不改存档结构）：
 * 到达档位等级即获得额外技能点；dmg 为该档新增的全部伤害加成（累加）。
 * Lv15 +4 点；Lv20 +4 点/+5%；Lv25 +6 点/+5%（累计 +10%）；Lv30 +6 点/+5%（累计 +15%）。
 */
export interface LevelMilestone { level: number; points: number; dmg: number }
export const LEVEL_MILESTONES: LevelMilestone[] = [
  { level: 15, points: 4, dmg: 0 },
  { level: 20, points: 4, dmg: 0.05 },
  { level: 25, points: 6, dmg: 0.05 },
  { level: 30, points: 6, dmg: 0.05 },
]
/** 当前等级已达成的里程碑额外技能点总和。 */
export function milestonePoints(level: number): number {
  return LEVEL_MILESTONES.filter((m) => level >= m.level).reduce((a, m) => a + m.points, 0)
}
/** 当前等级里程碑全部伤害加成（0 / 0.05 / 0.10 / 0.15），走中央乘区 mods.levelDmg。 */
export function milestoneDmg(level: number): number {
  return LEVEL_MILESTONES.filter((m) => level >= m.level).reduce((a, m) => a + m.dmg, 0)
}
/** 下一档里程碑（已全部达成时 undefined）。 */
export function nextMilestone(level: number): LevelMilestone | undefined {
  return LEVEL_MILESTONES.find((m) => level < m.level)
}

export interface Synergy { source: string; target: string }
export const SYNERGIES: Record<string, Synergy[]> = {
  launcher: [
    { source: 'gatling', target: 'cannon' },
    { source: 'laser', target: 'satellite' },
    { source: 'flame', target: 'nuke' },
    { source: 'orb', target: 'laser' },
    { source: 'kick', target: 'basic' },
    { source: 'cannon', target: 'grenade' },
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
    { source: 'hbless', target: 'hcross' },
    { source: 'hhammer', target: 'hjustice' },
    { source: 'hwisdom', target: 'horb' },
    { source: 'haura', target: 'hhonor' },
    { source: 'hangel', target: 'hhammer' },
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

/**
 * 安图恩团本毕业装（单人副本专属）：荒古遗尘武器 + 贪食套装。
 * 定位：团本毕业，与无限套取舍/混搭——荒古武器占武器位（与无限武器互斥），
 * 贪食 5 件占头肩/首饰/辅助位，可与无限防具件混搭凑阶梯。
 * 获得：安图恩副本掉落 + 通关宝箱 + 魔能石兑换（制造页，攒材料进度）。
 */
export const ANTON_GREED_SET_ID = 'anton_greed'
export interface AntonWeaponDef { classId: string; name: string; icon: string; flavor: string }
export const ANTON_WEAPONS: AntonWeaponDef[] = [
  { classId: 'launcher', name: '荒古遗尘手炮', icon: 'anton-weapon-launcher', flavor: '炮身是安图恩的甲壳熔铸的，魔能满溢时整门炮都在燃烧。' },
  { classId: 'berserker', name: '荒古遗尘巨剑', icon: 'anton-weapon-berserker', flavor: '剑脊的熔岩纹路随心跳明灭，第七使徒的余烬还没熄。' },
  { classId: 'priest', name: '荒古遗尘十字架', icon: 'anton-weapon-priest', flavor: '圣光与魔能同燃一炉，赞歌落下时带着火山的气息。' },
  { classId: 'nen', name: '荒古遗尘臂铠', icon: 'anton-weapon-nen', flavor: '念气流过熔岩臂铠，化作一朵烧不尽的莲。' },
]
export const ANTON_MAGIC_DESC =
  '荒古特效·魔能：技能攻击力 +35%。技能命中吸收魔能（上限 100），充满后自动释放魔能 12 秒：技能伤害再 +20%、移速 +10%，结束时魔能爆炸轰击周围敌人。'
export const ANTON_GREED_PIECES: { slot: EquipSlot; name: string; icon: string }[] = [
  { slot: 'shoulder', name: '贪食·火焰护肩', icon: 'anton-greed-shoulder' },
  { slot: 'bracelet', name: '贪食·吞噬之影', icon: 'anton-greed-bracelet' },
  { slot: 'necklace', name: '贪食·魔能之痕', icon: 'anton-greed-necklace' },
  { slot: 'ring', name: '贪食·心脏之戒', icon: 'anton-greed-ring' },
  { slot: 'sub', name: '无尽贪食之主', icon: 'anton-greed-sub' },
]
export const ANTON_GREED_DESC =
  '贪食套装（安图恩团本毕业，3/5 件阶梯）：3 件力量/智力 +12%、技能攻击力 +15%、附加伤害 +4%（白字）、全部伤害 +12%；5 件力量/智力 +20%、技能攻击力 +25%、附加伤害 +8%、全部伤害 +22%，并激活「贪食」：技能命中追加 20% 吞噬伤害并回复少量生命（2 秒内冷）。占头肩/首饰/辅助位，可与无限防具混搭。'
/**
 * 魔能石兑换（制造周期拉长后）：攻坚期望约 1.87 颗/局、灭杀约 2.87 颗/局，
 * 荒古武器 45 颗约 24/16 局（另有玛特伽 4%+心脏 8% 直掉），
 * 贪食件 18 颗约 9.6/6.3 局一件（另有通关宝箱 8%/12% 随机件）。
 */
export const ANTON_WEAPON_COST: CraftCost = { ...noCost, magic: 45, gold: 40000 }
export const ANTON_GREED_COST: CraftCost = { ...noCost, magic: 18, gold: 20000 }
