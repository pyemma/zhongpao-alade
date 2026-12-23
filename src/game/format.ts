import type { StatBlock, StatKey } from './types'
import { PCT_STATS, STAT_LABEL } from './types'

export function formatSigned(key: StatKey, value: number): string {
  const label = STAT_LABEL[key]
  if (PCT_STATS.includes(key)) {
    const n = Math.round(value * 1000) / 10
    const text = Number.isInteger(n) ? n.toFixed(0) : n.toFixed(1)
    return `${label} ${value >= 0 ? '+' : ''}${text}%`
  }
  const n = Math.round(value)
  return `${label} ${n >= 0 ? '+' : ''}${n}`
}

export function formatFinal(key: StatKey, value: number): string {
  const label = STAT_LABEL[key]
  if (key === 'atkSpeed' || key === 'moveSpeed') return `${label} ${Math.round((1 + value) * 100)}%`
  if (key === 'critDmg') return `${label} +${Math.round(value * 100)}%（暴击 ×${Math.round((1.5 + value) * 100)}%）`
  if (key === 'elem') return `${label} ${Math.round(value)}（属性伤害 +${Math.round((value / (220 + value)) * 1000) / 10}%）`
  if (key === 'critRate' || key === 'cdr' || key === 'skillAtk' || key === 'addDmg' || key === 'dmgUp') return `${label} ${Math.round(value * 1000) / 10}%`
  return `${label} ${Math.round(value)}`
}

export function statRows(block: StatBlock): { key: StatKey; value: number }[] {
  const keys: StatKey[] = ['hp', 'mp', 'str', 'intel', 'patk', 'defense', 'critRate', 'critDmg', 'addDmg', 'dmgUp', 'elem', 'atkSpeed', 'moveSpeed', 'cdr', 'skillAtk']
  return keys.map((key) => ({ key, value: block[key] }))
}
