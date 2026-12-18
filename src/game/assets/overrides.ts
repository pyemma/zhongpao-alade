import { installCc0Sheets } from './cc0'

/**
 * External art and audio.
 * The CC0 gunner and goblin sheets in `public/assets/` load here.
 * Further one-off replacements can still call `assets.loadSprite`.
 */
export async function applyAssetOverrides(ctx: AudioContext | null): Promise<void> {
  void ctx
  await installCc0Sheets()
}
