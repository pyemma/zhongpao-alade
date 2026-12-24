import type { SpecialId } from '../types'

export interface AffixDef {
  id: SpecialId
  name: string
  desc: string
}

export const AFFIX_NUM = {
  chainChance: 0.18,
  chainJumps: 3,
  chainRatio: 0.42,
  critCdr: 0.8,
  dotAmp: 0.35,
  lowHp: 0.5,
  lowDr: 0.2,
  chargeSpeed: 1.5,
  chargeRange: 1.25,
  missiles: 2,
  missileCoeff: 0.42,
  killHeal: 0.05,
  killHaste: 0.22,
  killHasteDur: 3.2,
  explodeChance: 0.15,
  explodeRatio: 0.4,
  explodeRadius: 56,
  burnDur: 1.5,
  burnDmg: 1.2,
  overcharge: 0.2,
  bloodDrain: 0.02,
  holyShield: 0.12,
  thorns: 0.35,
  executeHp: 0.25,
  executeMul: 1.35,
}

export const AFFIXES: AffixDef[] = [
  {
    id: 'chain_lightning',
    name: '连锁闪电',
    desc: `攻击时 ${Math.round(AFFIX_NUM.chainChance * 100)}% 概率触发连锁闪电，在敌人之间弹跳 ${AFFIX_NUM.chainJumps} 次。`,
  },
  {
    id: 'crit_cdr',
    name: '暴击冷却',
    desc: `暴击时，全部技能剩余冷却缩减 ${AFFIX_NUM.critCdr.toFixed(1)} 秒。`,
  },
  {
    id: 'dot_amp',
    name: '异常增幅',
    desc: `对灼烧或感电目标造成的伤害 +${Math.round(AFFIX_NUM.dotAmp * 100)}%。`,
  },
  {
    id: 'low_hp_sa',
    name: '背水霸体',
    desc: `生命值低于 ${Math.round(AFFIX_NUM.lowHp * 100)}% 时，常驻霸体并减伤 ${Math.round(AFFIX_NUM.lowDr * 100)}%。`,
  },
  {
    id: 'charge_boost',
    name: '蓄能核心',
    desc: `蓄力技能蓄力速度 +${Math.round((AFFIX_NUM.chargeSpeed - 1) * 100)}%，范围 +${Math.round((AFFIX_NUM.chargeRange - 1) * 100)}%。`,
  },
  {
    id: 'micro_missiles',
    name: '微型导弹',
    desc: `释放重型技能时，额外发射 ${AFFIX_NUM.missiles} 枚追踪微型导弹。`,
  },
  {
    id: 'kill_heal',
    name: '收割推进',
    desc: `击杀敌人时回复 ${Math.round(AFFIX_NUM.killHeal * 100)}% 生命值，并短暂提升移动速度。`,
  },
  {
    id: 'skill_explosion',
    name: '命中殉爆',
    desc: `技能命中时 ${Math.round(AFFIX_NUM.explodeChance * 100)}% 概率引发一次范围爆炸。`,
  },
  {
    id: 'burn_master',
    name: '灼热弹道',
    desc: `灼烧持续时间 +${Math.round((AFFIX_NUM.burnDur - 1) * 100)}%，灼烧伤害 +${Math.round((AFFIX_NUM.burnDmg - 1) * 100)}%。`,
  },
  {
    id: 'blood_drain',
    name: '嗜血铭文',
    desc: `攻击命中时回复造成伤害 ${Math.round(AFFIX_NUM.bloodDrain * 100)}% 的生命值。`,
  },
  {
    id: 'holy_shield',
    name: '圣光护佑',
    desc: `受到伤害后获得相当于最大生命 ${Math.round(AFFIX_NUM.holyShield * 100)}% 的护盾（8 秒冷却）。`,
  },
  {
    id: 'thorns',
    name: '荆棘反甲',
    desc: `受到伤害时，将 ${Math.round(AFFIX_NUM.thorns * 100)}% 的伤害反弹给最近的敌人。`,
  },
  {
    id: 'execute',
    name: '处决者',
    desc: `对生命低于 ${Math.round(AFFIX_NUM.executeHp * 100)}% 的敌人伤害 +${Math.round((AFFIX_NUM.executeMul - 1) * 100)}%。`,
  },
  {
    id: 'overcharge',
    name: '潜能超载',
    desc: `开启自身核心增益（潜能爆发 / 光之兵刃 / 勇气祝福 / 暴走等）期间，重型技能伤害额外 +${Math.round(AFFIX_NUM.overcharge * 100)}%。`,
  },
]

export function affixById(id: SpecialId): AffixDef {
  return AFFIXES.find((a) => a.id === id) ?? AFFIXES[0]
}
