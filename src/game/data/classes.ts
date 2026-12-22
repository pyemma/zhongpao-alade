import type { ClassDef } from '../types'
import { emptyStats } from '../types'
import { SKILL_ORDER } from './skills'

export const PRIEST_SKILLS = [
  'hbasic',
  'hstrike',
  'hheal',
  'hguard',
  'hfort',
  'hcross',
  'hpillar',
  'horb',
  'haura',
  'hhonor',
  'hbless',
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
  base.hp = 820
  base.mp = 280
  base.patk = 32
  base.str = 28
  base.intel = 26
  base.critRate = 0.04
  base.defense = 16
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
    name: '圣职',
    title: '圣骑',
    weapon: '战锤',
    desc: '先开天籁之音、荣誉祝福和守护徽章，再用圣槌、圣光十字、圣光球和正义审判清场。',
    playable: true,
    skillIds: [...PRIEST_SKILLS],
    preview: [],
    base: priestBase(),
    growth: { hp: 52, mp: 11, patk: 6.2, str: 3.4, intel: 2.8, defense: 1.6 },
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
