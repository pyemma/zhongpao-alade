import { installCc0Sheets } from './cc0'
import { installGearSheets } from './gear'
import { installSkillIcons } from './icons'
import { installVfxSheets } from './vfx'

/**
 * External art and audio.
 * The CC0 gunner, goblin, and skill-effect sheets in `public/assets/` load here.
 * Further one-off replacements can still call `assets.loadSprite`.
 */
export async function applyAssetOverrides(ctx: AudioContext | null): Promise<void> {
  void ctx
  await Promise.all([installCc0Sheets(), installVfxSheets(), installGearSheets(), installSkillIcons()])
}
