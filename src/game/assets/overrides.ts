import { assets } from './AssetRegistry'

/**
 * Optional external art and audio.
 * Uncomment a line after dropping files into `public/overrides/`.
 * Missing files are never fetched automatically, so a fresh checkout stays quiet.
 */
export async function applyAssetOverrides(ctx: AudioContext | null): Promise<void> {
  void assets
  void ctx
  // await assets.loadSprite('player.idle', '/overrides/player-idle.png')
  // if (ctx) await assets.loadAudioUrl('epic', '/overrides/epic.wav', ctx)
}
