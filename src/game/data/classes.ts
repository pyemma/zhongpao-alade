import type { ClassDef } from '../types'
import { emptyStats } from '../types'
import { SKILL_ORDER } from './skills'

// 精简后：普攻 + 四祝福 + 四个经典光攻 + 三觉醒。
export const PRIEST_SKILLS = [
  'hbasic',
  'hhammer',
  'hbless',
  'hfort',
  'hwisdom',
  'hangel',
  'hcross',
  'hjustice',
  'horb',
  'haura',
  'hhonor',
  'hjudge',
] as const

export const BERSERKER_SKILLS = [
  'bbasic','bmountain','bcross','bhand','brage','bblade','bfury','bblood','bdeath','bcrash','bfrenzy','bdoom',
] as const

export const NEN_SKILLS = ['nbasic','ntiger','nlotus','nroar','norbit','nwave','nblade','nwind','nsky'] as const

const launcherBase = emptyStats()
launcherBase.hp = 680
launcherBase.mp = 340
launcherBase.patk = 38
launcherBase.str = 30
launcherBase.critRate = 0.05
launcherBase.defense = 10

function berserkerBase() {
  const base = emptyStats()
  base.hp = 760
  base.mp = 240
  base.patk = 40
  base.str = 38
  base.critRate = 0.07
  base.defense = 12
  return base
}

function priestBase() {
  const base = emptyStats()
  base.hp = 840
  base.mp = 300
  base.patk = 34
  base.str = 20
  base.intel = 38
  base.critRate = 0.05
  base.defense = 18
  return base
}

export const CLASSES: ClassDef[] = [
  {
    id: 'launcher',
    name: '枪炮师',
    title: '大枪',
    weapon: '手炮',
    desc: '以重型手炮纵横战场的火力专家。膝撞起手，机枪压制，激光与量子兵器收割全场。',
    playable: true,
    skillIds: [...SKILL_ORDER],
    preview: [],
    base: launcherBase,
    growth: { hp: 44, mp: 14, patk: 7.5, str: 3.2, defense: 1.1 },
  },
  {
    id: 'priest',
    name: '女圣职者',
    title: '圣骑士',
    weapon: '十字架',
    desc: '女奶妈：先开四祝福——勇气（攻击力）、守护（减伤）、智慧（力智）、天使（释放/攻击速度），再用光明之锤、神光十字、正义裁决与胜利之矛以圣光清场。圣光天启、惩戒圣枪与天堂赞歌层层递进。',
    playable: true,
    skillIds: [...PRIEST_SKILLS],
    preview: [],
    base: priestBase(),
    growth: { hp: 54, mp: 12, patk: 6.4, str: 2.2, intel: 4.2, defense: 1.8 },
  },
  {
    id: 'berserker',
    name: '狂战士',
    title: '狂战',
    weapon: '巨剑',
    desc: '以血气唤醒、暴走、嗜血和狂暴之力越战越狂。狂暴之力开启经典双刀形态，崩山击起手，十字斩、嗜魂之手、怒气爆发和血气之刃撕开怪群，最后以崩山裂地斩收尾。',
    playable: true,
    skillIds: [...BERSERKER_SKILLS],
    preview: [],
    base: berserkerBase(),
    growth: { hp: 52, mp: 8, patk: 6, str: 4, defense: 1.4 },
  },
  {
    id: 'nen',
    name: '女气功师',
    title: '气功',
    weapon: '手套',
    desc: '以念气为拳的魔法格斗家：智力驱动魔法攻击、释放速度与蓄力速度。技能为百分比+固定混合伤害：普攻/龙虎拳/狮子吼以百分比为主，觉醒技与聚念气功波以固定伤害为主，固定部分受智力影响。光之兵刃与风之气息双增益，龙虎拳突进，念力环绕护体，狮子吼解围。',
    playable: true,
    skillIds: [...NEN_SKILLS],
    preview: [],
    base: (() => { const b = emptyStats(); b.hp = 700; b.mp = 320; b.patk = 36; b.str = 30; b.intel = 24; b.critRate = 0.06; b.defense = 11; return b })(),
    growth: { hp: 46, mp: 13, patk: 6.8, str: 1.6, intel: 3.4, defense: 1.1 },
  },
  {
    id: 'elementalist',
    name: '元素师',
    title: '元素',
    weapon: '法杖',
    desc: '驱使火、冰与雷电的施法者。职业数据已接入注册表，战斗尚未开放。',
    playable: false,
    skillIds: [],
    preview: ['元素点燃', '冰墙', '光电鳗', '陨石'],
    base: emptyStats(),
    growth: { hp: 36, mp: 22, patk: 8, str: 2, defense: 0.6 },
  },
]

export function getClass(id: string): ClassDef {
  return CLASSES.find((c) => c.id === id) ?? CLASSES[0]
}
