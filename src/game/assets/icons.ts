import { assets } from './AssetRegistry'

const SKILL_ICONS = [
  'basic',
  'kick',
  'gatling',
  'laser',
  'cannon',
  'flame',
  'nuke',
  'orb',
  'satellite',
  'grenade',
  'buff',
  'hbasic',
  'hstrike',
  'hpillar',
  'hbless',
  'hheal',
  'hguard',
  'hfort',
  'hswift',
  'hmight',
  'hcross',
  'horb',
  'hhonor',
  'haura',
  'bbasic','bmountain','bcross','bhand','brage','bblade','bfury','bfrenzy','bblood','bdeath','bcrash',
  'nbasic','ntiger','nlotus','nroar','norbit','nwave','nblade','nwind','nsky','final','hjudge','bdoom',
] as const

let pending: Promise<void> | null = null

/** Generated 64x64 skill icons; procedural icons remain as the fallback. */
export function installSkillIcons(): Promise<void> {
  pending ??= Promise.all(
    SKILL_ICONS.map(async (id) => {
      try {
        await assets.loadSprite(`skill.${id}`, `/assets/icons-v2/${id}.png?v=3`, 32, 32)
      } catch (err) {
        console.warn('技能图标缺张', id, err)
      }
    }),
  ).then(() => undefined)
  return pending
}
