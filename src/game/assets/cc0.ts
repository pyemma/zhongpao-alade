import { ENEMIES } from '../data/enemies'
import { profile } from '../profile'
import { assets } from './AssetRegistry'
import type { SpriteAsset } from './pixel'
import { LAUNCHER } from './sprites'

const GUN = 48
const GOBLIN = 32

/** On-screen size for the 48px gunner. The drawn fallback keeps the old scale until this loads. */
const GUNNER_SCALE = 3.4
const GOBLIN_SCALE = 2.75
const BOSS_SCALE = 4.15

let pending: Promise<void> | null = null

export function installCc0Sheets(): Promise<void> {
  pending ??= load().catch((err: unknown) => {
    console.warn('CC0 素材没有换上', err)
  })
  return pending
}

async function load(): Promise<void> {
  assets.ensure()
  const goblin = await loadImage('/assets/goblin.png')
  installGoblins(goblin)
  await installMonsters()
  const hero = await installHero()
  await installPriest()
  await installBerserker()
  await installBerserkerDual()
  await installNen()
  if (hero) return
  installGunner(await loadImage('/assets/gunner.png'))
}

const HERO = 192
const HERO_AX = 88
const HERO_AY = 156

/**
 * Generated launcher strips in `public/assets/player-v2/`.
 * Every frame shares the same feet anchor so poses do not drift when the
 * cannon, hair, or a kicking leg changes the opaque bounding box.
 * Returns false when a sheet is missing, so the old gunner stays as fallback.
 */
async function installHero(): Promise<boolean> {
  const names = ['idle', 'run', 'dash', 'jump', 'fall', 'fire', 'channel', 'hit', 'death', 'kick', 'bare'] as const
  let sheets: HTMLImageElement[]
  try {
    sheets = await Promise.all(names.map((name) => loadImage(`/assets/player-v2/${name}.png?v=6`)))
  } catch {
    return false
  }
  const [idle, run, dash, jump, fall, fire, channel, hit, death, kick, bare] = sheets.map((img) =>
    strip(img, HERO, img.width / HERO, { ax: HERO_AX, ay: HERO_AY }, 160),
  )
  registerRow('player.idle', idle)
  registerRow('player.run', run)
  registerRow('player.dash', dash)
  registerRow('player.jump', jump)
  registerRow('player.fall', fall)
  registerRow('player.fire', fire)
  registerRow('player.channel', channel)
  registerRow('player.hurt', hit)
  registerRow('player.down', death)
  assets.register('player.down', death[death.length - 1])
  registerRow('player.kick', kick)
  // Bare frames 0-2 aim a heavy weapon; 3-7 progressively brace for a charge.
  const bareAim = bare.slice(0, 3)
  const bareCharge = bare.slice(3)
  registerRow('player.bare', bareAim)
  registerRow('player.bareCharge', bareCharge)
  assets.register('player.run1', run[0])
  assets.register('player.run2', run[Math.min(2, run.length - 1)])
  bareAim.forEach((frame, i) => HANDS.set(`player.bare.${i}`, handPoint(frame)))
  // bareCharge 2-4 are channel copies with the railgun baked in, so
  // handPoint measures the railgun muzzle (dx68) and the laser overlay would
  // hang off its tip as a second gun. Pin those to the waist grip instead.
  bareCharge.forEach((frame, i) =>
    HANDS.set(`player.bareCharge.${i}`, i >= 2 ? { dx: -4, dy: 54 } : handPoint(frame)),
  )

  const crown = Math.max(1, idle[0].ay - idle[0].top)
  LAUNCHER.scale = 148 / crown
  // Fire-pose cannon mouth, measured from the shared feet anchor.
  LAUNCHER.muzzleX = 72
  LAUNCHER.muzzleY = 70  // skill pose: waist-held, muzzle raised to horizontal
  LAUNCHER.crown = crown

  LOOPS['player.idle'] = { key: 'player.idle', n: idle.length, fps: 8 }
  LOOPS['player.run1'] = { key: 'player.run', n: run.length, fps: 12 }
  LOOPS['player.run2'] = { key: 'player.run', n: run.length, fps: 12 }
  LOOPS['player.dash'] = { key: 'player.dash', n: dash.length, fps: 16 }
  LOOPS['player.fire'] = { key: 'player.fire', n: fire.length, fps: 14 }
  LOOPS['player.channel'] = { key: 'player.channel', n: channel.length, fps: 6 }
  LOOPS['player.jump'] = { key: 'player.jump', n: jump.length, fps: 8 }
  LOOPS['player.fall'] = { key: 'player.fall', n: fall.length, fps: 8 }
  LOOPS['player.hurt'] = { key: 'player.hurt', n: hit.length, fps: 14 }
  LOOPS['player.bare'] = { key: 'player.bare', n: bareAim.length, fps: 10 }
  LOOPS['player.bare0'] = { key: 'player.bareCharge', n: bareCharge.length, fps: 6 }
  return true
}

const KNIGHT = 180

/** On-screen size for the female crusader. The launcher keeps LAUNCHER. */
export const PRIEST = {
  scale: 1.6,
  crown: 52,
}

/** Generated priest strips in `public/assets/priest-v2/`, with the legacy knight as fallback. */
async function installPriest(): Promise<void> {
  const names = ['idle', 'run', 'dash', 'jump', 'fall', 'channel', 'cast', 'attack', 'strike', 'hit', 'death', 'victory'] as const
  try {
    const sheets = await Promise.all(names.map((name) => loadImage(`/assets/priest-v2/${name}.png?v=5`)))
    const [idle, run, dash, jump, fall, channel, cast, attack, strike, hit, death, victory] = sheets.map((img) =>
      strip(img, 224, img.width / 224, { ax: 112, ay: 172 }, 192),
    )
    registerRow('priest.idle', idle)
    registerRow('priest.run', run)
    registerRow('priest.dash', dash)
    registerRow('priest.jump', jump)
    registerRow('priest.fall', fall)
    registerRow('priest.channel', channel)
    registerRow('priest.cast', cast)
    registerRow('priest.kick', attack)
    registerRow('priest.strike', strike)
    registerRow('priest.hurt', hit)
    registerRow('priest.down', death)
    registerRow('priest.victory', victory)
    assets.register('priest.down', death[death.length - 1])
    assets.register('priest.run1', run[0])
    assets.register('priest.run2', run[Math.min(2, run.length - 1)])
    assets.register('priest.fire', cast[0])
    const crown = Math.max(1, idle[0].ay - idle[0].top)
    PRIEST.scale = 154 / crown
    PRIEST.crown = crown
    LOOPS['priest.idle'] = { key: 'priest.idle', n: idle.length, fps: 8 }
    LOOPS['priest.run1'] = { key: 'priest.run', n: run.length, fps: 12 }
    LOOPS['priest.run2'] = { key: 'priest.run', n: run.length, fps: 12 }
    LOOPS['priest.dash'] = { key: 'priest.dash', n: dash.length, fps: 16 }
    LOOPS['priest.fire'] = { key: 'priest.cast', n: cast.length, fps: 8 }
    LOOPS['priest.channel'] = { key: 'priest.channel', n: channel.length, fps: 8 }
    LOOPS['priest.jump'] = { key: 'priest.jump', n: jump.length, fps: 8 }
    LOOPS['priest.fall'] = { key: 'priest.fall', n: fall.length, fps: 8 }
    LOOPS['priest.hurt'] = { key: 'priest.hurt', n: hit.length, fps: 14 }
    return
  } catch {
    // Fall through to the legacy knight sheets below.
  }
  const legacyNames = ['idle', 'run', 'jump', 'fall', 'hit', 'death', 'attack', 'strike'] as const
  let sheets: HTMLImageElement[]
  try {
    sheets = await Promise.all(legacyNames.map((name) => loadImage(`/assets/priest/${name}.png`)))
  } catch {
    return
  }
  const [idle, run, jump, fall, hit, death, attack, strike] = sheets.map((img) =>
    strip(img, KNIGHT, img.width / KNIGHT),
  )
  registerRow('priest.idle', idle)
  registerRow('priest.run', run)
  registerRow('priest.jump', jump)
  registerRow('priest.fall', fall)
  registerRow('priest.hurt', hit)
  registerRow('priest.down', death)
  assets.register('priest.down', death[death.length - 1])
  registerRow('priest.kick', attack)
  registerRow('priest.strike', strike)
  assets.register('priest.run1', run[0])
  assets.register('priest.run2', run[Math.min(2, run.length - 1)])
  assets.register('priest.fire', idle[0])
  assets.register('priest.channel', idle[0])
  assets.register('priest.dash', run[0])
  const crown = Math.max(1, idle[0].ay - idle[0].top)
  PRIEST.scale = 148 / crown
  PRIEST.crown = crown
  LOOPS['priest.idle'] = { key: 'priest.idle', n: idle.length, fps: 8 }
  LOOPS['priest.run1'] = { key: 'priest.run', n: run.length, fps: 12 }
  LOOPS['priest.run2'] = { key: 'priest.run', n: run.length, fps: 12 }
  LOOPS['priest.dash'] = { key: 'priest.run', n: run.length, fps: 16 }
  LOOPS['priest.fire'] = { key: 'priest.idle', n: idle.length, fps: 8 }
  LOOPS['priest.channel'] = { key: 'priest.idle', n: idle.length, fps: 8 }
  LOOPS['priest.jump'] = { key: 'priest.jump', n: jump.length, fps: 8 }
  LOOPS['priest.fall'] = { key: 'priest.fall', n: fall.length, fps: 8 }
  LOOPS['priest.hurt'] = { key: 'priest.hurt', n: hit.length, fps: 14 }
}

export const BERSERKER = { scale: 1.05, crown: 144 }

/** Generated berserker strips in `public/assets/berserker-v2/`. */
async function installBerserker(): Promise<void> {
  const names = ['idle','run','dash','jump','fall','channel','cast','attack','strike','hit','death','victory'] as const
  let sheets: HTMLImageElement[]
  try { sheets = await Promise.all(names.map((name) => loadImage(`/assets/berserker-v2/${name}.png`))) } catch { return }
  const [idle,run,dash,jump,fall,channel,cast,attack,strike,hit,death,victory] = sheets.map((img) => strip(img,224,img.width/224,{ax:112,ay:172},176))
  registerRow('berserker.idle',idle); registerRow('berserker.run',run); registerRow('berserker.dash',dash)
  registerRow('berserker.jump',jump); registerRow('berserker.fall',fall); registerRow('berserker.channel',channel)
  registerRow('berserker.cast',cast); registerRow('berserker.kick',attack); registerRow('berserker.strike',strike)
  registerRow('berserker.hurt',hit); registerRow('berserker.down',death); registerRow('berserker.victory',victory)
  assets.register('berserker.down',death[death.length-1])
  assets.register('berserker.run1',run[0]); assets.register('berserker.run2',run[Math.min(2,run.length-1)])
  assets.register('berserker.fire',cast[0])
  const crown=Math.max(1,idle[0].ay-idle[0].top); BERSERKER.scale=154/crown; BERSERKER.crown=crown
  LOOPS['berserker.idle']={key:'berserker.idle',n:idle.length,fps:8}
  LOOPS['berserker.run1']={key:'berserker.run',n:run.length,fps:13}
  LOOPS['berserker.run2']={key:'berserker.run',n:run.length,fps:13}
  LOOPS['berserker.dash']={key:'berserker.dash',n:dash.length,fps:16}
  LOOPS['berserker.fire']={key:'berserker.cast',n:cast.length,fps:9}
  LOOPS['berserker.channel']={key:'berserker.channel',n:channel.length,fps:9}
  LOOPS['berserker.jump']={key:'berserker.jump',n:jump.length,fps:8}
  LOOPS['berserker.fall']={key:'berserker.fall',n:fall.length,fps:8}
  LOOPS['berserker.hurt']={key:'berserker.hurt',n:hit.length,fps:14}
}

/** Dual-blade frenzy form: same berserker, left demon hand holds the blood short blade. */
async function installBerserkerDual(): Promise<void> {
  const names = ['idle','run','dash','jump','fall','channel','cast','attack','strike','hit','death','victory'] as const
  let sheets: HTMLImageElement[]
  try { sheets = await Promise.all(names.map((name) => loadImage(`/assets/berserker-dual/${name}.png`))) } catch { return }
  const [idle,run,dash,jump,fall,channel,cast,attack,strike,hit,death,victory] = sheets.map((img) => strip(img,224,img.width/224,{ax:112,ay:172},176))
  registerRow('berserkerDual.idle',idle); registerRow('berserkerDual.run',run); registerRow('berserkerDual.dash',dash)
  registerRow('berserkerDual.jump',jump); registerRow('berserkerDual.fall',fall); registerRow('berserkerDual.channel',channel)
  registerRow('berserkerDual.cast',cast); registerRow('berserkerDual.kick',attack); registerRow('berserkerDual.strike',strike)
  registerRow('berserkerDual.hurt',hit); registerRow('berserkerDual.down',death); registerRow('berserkerDual.victory',victory)
  assets.register('berserkerDual.down',death[death.length-1])
  assets.register('berserkerDual.run1',run[0]); assets.register('berserkerDual.run2',run[Math.min(2,run.length-1)])
  assets.register('berserkerDual.fire',cast[0])
  LOOPS['berserkerDual.idle']={key:'berserkerDual.idle',n:idle.length,fps:9}
  LOOPS['berserkerDual.run1']={key:'berserkerDual.run',n:run.length,fps:14}
  LOOPS['berserkerDual.run2']={key:'berserkerDual.run',n:run.length,fps:14}
  LOOPS['berserkerDual.dash']={key:'berserkerDual.dash',n:dash.length,fps:16}
  LOOPS['berserkerDual.fire']={key:'berserkerDual.cast',n:cast.length,fps:9}
  LOOPS['berserkerDual.channel']={key:'berserkerDual.channel',n:channel.length,fps:9}
  LOOPS['berserkerDual.jump']={key:'berserkerDual.jump',n:jump.length,fps:8}
  LOOPS['berserkerDual.fall']={key:'berserkerDual.fall',n:fall.length,fps:8}
  LOOPS['berserkerDual.hurt']={key:'berserkerDual.hurt',n:hit.length,fps:14}
}

export const NEN_ART = { scale: 1.0, crown: 148 }

/** Generated female nen master strips in `public/assets/nen-v2/` (192x160, anchor 96,156). */
async function installNen(): Promise<void> {
  const names = ['idle','run','dash','jump','fall','channel','cast','attack','strike','hit','death','victory','tiger-attack'] as const
  let sheets: HTMLImageElement[]
  try { sheets = await Promise.all(names.map((name) => loadImage(`/assets/nen-v2/${name}.png?v=3`))) } catch { return }
  const [idle,run,dash,jump,fall,channel,cast,attackImg,strike,hit,death,victory,tigerImg] = sheets
  const [idleS,runS,dashS,jumpS,fallS,channelS,castS,strikeS,hitS,deathS,victoryS] = [idle,run,dash,jump,fall,channel,cast,strike,hit,death,victory].map((img) => strip(img,192,img.width/192,{ax:96,ay:156},160))
  const attack = strip(attackImg,448,attackImg.width/448,{ax:120,ay:208},224)
  const tigerAttack = strip(tigerImg,448,tigerImg.width/448,{ax:120,ay:208},224)
  const [idle2,run2,dash2,jump2,fall2,channel2,cast2,strike2,hit2,death2,victory2] = [idleS,runS,dashS,jumpS,fallS,channelS,castS,strikeS,hitS,deathS,victoryS]
  registerRow('nen.idle',idle2); registerRow('nen.run',run2); registerRow('nen.dash',dash2)
  registerRow('nen.jump',jump2); registerRow('nen.fall',fall2); registerRow('nen.channel',channel2)
  registerRow('nen.cast',cast2); registerRow('nen.kick',attack); registerRow('nen.strike',strike2)
  registerRow('nen.hurt',hit2); registerRow('nen.down',death2); registerRow('nen.victory',victory2)
  assets.register('nen.down',death2[death2.length-1])
  registerRow('nenTiger.kick',tigerAttack)
  assets.register('nen.run1',run2[0]); assets.register('nen.run2',run2[Math.min(2,run2.length-1)])
  assets.register('nen.fire',cast2[0])
  const crown=Math.max(1,idle2[0].ay-idle2[0].top); NEN_ART.scale=148/crown; NEN_ART.crown=crown
  LOOPS['nen.idle']={key:'nen.idle',n:idle2.length,fps:8}
  LOOPS['nen.run1']={key:'nen.run',n:run2.length,fps:13}
  LOOPS['nen.run2']={key:'nen.run',n:run2.length,fps:13}
  LOOPS['nen.dash']={key:'nen.dash',n:dash2.length,fps:16}
  LOOPS['nen.fire']={key:'nen.cast',n:cast2.length,fps:9}
  LOOPS['nen.channel']={key:'nen.channel',n:channel2.length,fps:9}
  LOOPS['nen.jump']={key:'nen.jump',n:jump2.length,fps:8}
  LOOPS['nen.fall']={key:'nen.fall',n:fall2.length,fps:8}
  LOOPS['nen.hurt']={key:'nen.hurt',n:hit2.length,fps:14}
}

export function nenArt(): boolean {
  return profile.classId === 'nen' && assets.has('nen.idle.0')
}

export function berserkerArt(): boolean {
  return profile.classId === 'berserker' && assets.has('berserker.idle.0')
}

export function bodyKey(): 'player' | 'priest' | 'berserker' | 'nen' {
  if (nenArt()) return 'nen'
  if (berserkerArt()) return 'berserker'
  if (priestArt()) return 'priest'
  return 'player'
}

/** True when the priest is selected and the knight sheets loaded. */
export function priestArt(): boolean {
  return profile.classId === 'priest' && assets.has('priest.idle.0')
}

/** Launcher poses stay on player.*. The priest reads the matching knight sheet. */
export function bodyPose(base: string): string {
  const body = bodyKey()
  if (body === 'player' || !base.startsWith('player.')) return base
  return `${body}.${base.slice('player.'.length)}`
}

export function bodyScale(): number {
  return nenArt() ? NEN_ART.scale : berserkerArt() ? BERSERKER.scale : priestArt() ? PRIEST.scale : LAUNCHER.scale
}

export function rowLen(key: string): number {
  let n = 0
  while (assets.has(`${key}.${n}`)) n++
  return n
}

function strip(
  img: HTMLImageElement,
  frame: number,
  count: number,
  anchor?: { ax: number; ay: number },
  frameHeight = frame,
): Measured[] {
  const frames: Measured[] = []
  for (let i = 0; i < count; i++) {
    const canvas = document.createElement('canvas')
    canvas.width = frame
    canvas.height = frameHeight
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(img, i * frame, 0, frame, frameHeight, 0, 0, frame, frameHeight)
    const measured = measure(canvas)
    if (anchor) {
      measured.ax = anchor.ax
      measured.ay = anchor.ay
    }
    frames.push(measured)
  }
  return frames
}

/** Forward hand on an unarmed frame, in pixels right of the feet and above them. */
function handPoint(frame: Measured): { dx: number; dy: number } {
  const img = frame.image
  const ctx = img.getContext('2d')
  if (!ctx) return { dx: 46, dy: 98 }
  const { data, width, height } = ctx.getImageData(0, 0, img.width, img.height)
  let bx = 0
  const rows: number[] = []
  // The hands are the rightmost opaque pixels in the upper-middle band;
  // hair and coat tails sit further left, boots further down.
  for (let y = Math.floor(height * 0.22); y < Math.floor(height * 0.72); y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 20) continue
      if (x > bx) {
        bx = x
        rows.length = 0
        rows.push(y)
      } else if (x >= bx - 2) {
        rows.push(y)
      }
    }
  }
  const by = rows.length ? rows[rows.length >> 1] : Math.floor(height * 0.4)
  // Grip slightly inside the fingertips so the weapon body covers the hands.
  return { dx: bx - 4 - frame.ax, dy: frame.ay - by }
}

function installGunner(img: HTMLImageElement): void {
  const idle = row(img, 0, 5, GUN, false)
  const run = row(img, 1, 5, GUN, true)
  const fire = row(img, 5, 5, GUN, false)
  const duck = row(img, 7, 8, GUN, false)
  registerRow('player.idle', idle)
  registerRow('player.run', run)
  registerRow('player.fire', fire)
  registerRow('player.bare', fire.map(stripPistol))
  assets.register('player.run1', run[0])
  assets.register('player.run2', run[2])
  assets.register('player.jump', run[2])
  assets.register('player.kick', run[1])
  assets.register('player.dash', run[0])
  assets.register('player.channel', fire[0])
  assets.register('player.hurt', duck[3])
  assets.register('player.down', duck[5])

  const aim = fire[0]
  const stand = idle[0]
  LAUNCHER.scale = GUNNER_SCALE
  LAUNCHER.muzzleX = aim.right - aim.ax
  LAUNCHER.muzzleY = aim.ay - aim.rightY
  LAUNCHER.crown = stand.ay - stand.top
}

function installGoblins(img: HTMLImageElement): void {
  const green = row(img, 3, 8, GOBLIN, false)
  const blue = row(img, 1, 8, GOBLIN, false)
  const chief = row(img, 7, 8, GOBLIN, false)
  registerRow('enemy.spear', green)
  registerRow('enemy.gunner', blue)
  registerRow('enemy.boss_goblin', chief)
  fit('goblin_spear', green[0], GOBLIN_SCALE)
  fit('goblin_gun', blue[0], GOBLIN_SCALE)
  fit('boss_goblin', chief[0], BOSS_SCALE)
}

function fit(id: string, frame: Measured, scale: number): void {
  const def = ENEMIES[id]
  def.scale = scale
  def.height = Math.round((frame.ay - frame.top) * scale)
}

const MONSTER_W = 192
const MONSTER_H = 160
const MONSTER_AX = 96
const MONSTER_AY = 156

/**
 * Generated monster strips in `public/assets/enemies-v2/`.
 * Each strip is move x4, attack windup, attack strike, hurt, down.
 * All frames share a feet anchor; target is the on-screen move-frame height.
 */
async function installMonsters(): Promise<void> {
  const specs = [
    { file: 'spear', key: 'enemy.spear', id: 'goblin_spear', target: 112, radius: 20 },
    { file: 'gunner', key: 'enemy.gunner', id: 'goblin_gun', target: 108, radius: 19 },
    { file: 'minotaur', key: 'enemy.minotaur', id: 'minotaur', target: 154, radius: 30 },
    { file: 'boss-goblin', key: 'enemy.boss_goblin', id: 'boss_goblin', target: 150, radius: 36 },
    { file: 'suicide', key: 'enemy.suicide', id: 'suicide', target: 96, radius: 20 },
    { file: 'sentry', key: 'enemy.sentry', id: 'sentry', target: 104, radius: 24 },
    { file: 'guard', key: 'enemy.guard', id: 'mech_guard', target: 158, radius: 30 },
    { file: 'boss-mech', key: 'enemy.boss_mech', id: 'boss_mech', target: 196, radius: 42 },
    { file: 'bloom', key: 'enemy.bloom', id: 'poison_bloom', target: 132, radius: 24 },
    { file: 'assassin', key: 'enemy.assassin', id: 'shadow_assassin', target: 104, radius: 18 },
    { file: 'golem', key: 'enemy.golem', id: 'rock_golem', target: 168, radius: 34 },
    { file: 'drone', key: 'enemy.drone', id: 'arc_drone', target: 84, radius: 18 },
    { file: 'flamer', key: 'enemy.flamer', id: 'furnace_flamer', target: 150, radius: 28 },
    { file: 'aegis', key: 'enemy.aegis', id: 'aegis_mech', target: 150, radius: 30 },
    { file: 'goblin-leaper', key: 'enemy.leaper', id: 'goblin_leaper', target: 108, radius: 18 },
    { file: 'goblin-mortar', key: 'enemy.mortar', id: 'goblin_mortar', target: 110, radius: 18 },
    { file: 'goblin-shaman', key: 'enemy.shaman', id: 'goblin_shaman', target: 114, radius: 18 },
    { file: 'sentry-sniper', key: 'enemy.sniper', id: 'sentry_sniper', target: 104, radius: 22 },
    { file: 'mine-pod', key: 'enemy.mine', id: 'mine_pod', target: 92, radius: 18 },
    { file: 'repair-rig', key: 'enemy.repair', id: 'repair_rig', target: 100, radius: 18 },
    { file: 'frost-spear', key: 'enemy.frost_spear', id: 'frost_spear', target: 116, radius: 20 },
    { file: 'frost-archer', key: 'enemy.frost_archer', id: 'frost_archer', target: 112, radius: 18 },
    { file: 'frost-wolf', key: 'enemy.frost_wolf', id: 'frost_wolf', target: 96, radius: 20 },
    { file: 'frost-shaman', key: 'enemy.frost_shaman', id: 'frost_shaman', target: 116, radius: 18 },
    { file: 'frost-golem', key: 'enemy.frost_golem', id: 'frost_golem', target: 168, radius: 34 },
    { file: 'frost-assassin', key: 'enemy.frost_assassin', id: 'frost_assassin', target: 110, radius: 18 },
    { file: 'boss-frost', key: 'enemy.boss_frost', id: 'boss_frost', target: 172, radius: 36 },
    { file: 'ember-imp', key: 'enemy.ember_imp', id: 'ember_imp', target: 92, radius: 18 },
    { file: 'ember-gunner', key: 'enemy.ember_gunner', id: 'ember_gunner', target: 112, radius: 18 },
    { file: 'ember-brute', key: 'enemy.ember_brute', id: 'ember_brute', target: 156, radius: 30 },
    { file: 'ember-flamer', key: 'enemy.ember_flamer', id: 'ember_flamer', target: 150, radius: 28 },
    { file: 'ember-aegis', key: 'enemy.ember_aegis', id: 'ember_aegis', target: 152, radius: 30 },
    { file: 'ember-drone', key: 'enemy.ember_drone', id: 'ember_drone', target: 84, radius: 18 },
    { file: 'boss-ember', key: 'enemy.boss_ember', id: 'boss_ember', target: 192, radius: 42 },
    { file: 'anton-devour', key: 'enemy.anton_devour', id: 'anton_devour', target: 178, radius: 38 },
    { file: 'anton-creef', key: 'enemy.anton_creef', id: 'anton_creef', target: 160, radius: 28 },
    { file: 'anton-krat', key: 'enemy.anton_krat', id: 'anton_krat', target: 186, radius: 40 },
    { file: 'anton-pillar', key: 'enemy.anton_pillar', id: 'anton_pillar', target: 170, radius: 30 },
    { file: 'anton-matega', key: 'enemy.anton_matega', id: 'anton_matega', target: 204, radius: 44 },
    { file: 'anton-heart', key: 'enemy.anton_heart', id: 'anton_heart', target: 216, radius: 48 },
    { file: 'anton-taioli', key: 'enemy.anton_taioli', id: 'anton_taioli', target: 196, radius: 38 },
    { file: 'anton-egale', key: 'enemy.anton_egale', id: 'anton_egale', target: 196, radius: 42 },
    { file: 'anton-worm', key: 'enemy.anton_worm', id: 'anton_worm', target: 132, radius: 40 },
    { file: 'anton-turtle', key: 'enemy.anton_turtle', id: 'anton_turtle', target: 150, radius: 36 },
    { file: 'anton-zombie', key: 'enemy.anton_zombie', id: 'anton_zombie', target: 118, radius: 20 },
    { file: 'anton-orb', key: 'enemy.anton_orb', id: 'anton_orb', target: 84, radius: 26 },
    { file: 'anton-imp', key: 'enemy.anton_imp', id: 'anton_imp', target: 96, radius: 16 },
    { file: 'anton-gunner', key: 'enemy.anton_gunner', id: 'anton_gunner', target: 116, radius: 16 },
    { file: 'vine-binder', key: 'enemy.vine_binder', id: 'vine_binder', target: 118, radius: 18, version: 3 },
    { file: 'spore-hound', key: 'enemy.spore_hound', id: 'spore_hound', target: 96, radius: 18, version: 3 },
    { file: 'canopy-spearman', key: 'enemy.canopy_spearman', id: 'canopy_spearman', target: 118, radius: 18, version: 3 },
    { file: 'saw-runner', key: 'enemy.saw_runner', id: 'saw_runner', target: 96, radius: 20, version: 3 },
    { file: 'magnet-beacon', key: 'enemy.magnet_beacon', id: 'magnet_beacon', target: 112, radius: 22, version: 3 },
    { file: 'jet-hammer', key: 'enemy.jet_hammer', id: 'jet_hammer', target: 150, radius: 26, version: 3 },
    { file: 'frost-wraith', key: 'enemy.frost_wraith', id: 'frost_wraith', target: 118, radius: 18, version: 3 },
    { file: 'avalanche-bear', key: 'enemy.avalanche_bear', id: 'avalanche_bear', target: 164, radius: 32, version: 3 },
    { file: 'mirror-mage', key: 'enemy.mirror_mage', id: 'mirror_mage', target: 118, radius: 18, version: 3 },
    { file: 'ember-bat', key: 'enemy.ember_bat', id: 'ember_bat', target: 92, radius: 18, version: 3 },
    { file: 'lava-serpent', key: 'enemy.lava_serpent', id: 'lava_serpent', target: 138, radius: 28, version: 3 },
    { file: 'obsidian-executioner', key: 'enemy.obsidian_executioner', id: 'obsidian_executioner', target: 164, radius: 28, version: 3 },
  ] as const
  let sheets: HTMLImageElement[]
  try {
    sheets = await Promise.all(specs.map((spec) => loadImage(`/assets/enemies-v2/${spec.file}.png?v=${'version' in spec ? spec.version : 2}`)))
  } catch {
    return
  }
  specs.forEach((spec, i) => {
    const frames = strip(sheets[i], MONSTER_W, 8, { ax: MONSTER_AX, ay: MONSTER_AY }, MONSTER_H)
    const [move0, move1, move2, move3, windup, strike, hurt, down] = frames
    registerRow(`${spec.key}.move`, [move0, move1, move2, move3])
    registerRow(spec.key, [move0, move1, move2, move3])
    assets.register(`${spec.key}.windup`, windup)
    assets.register(`${spec.key}.strike`, strike)
    assets.register(`${spec.key}.hurt`, hurt)
    assets.register(`${spec.key}.down`, down)
    const def = ENEMIES[spec.id]
    const nativeHeight = Math.max(1, move0.ay - move0.top)
    def.scale = spec.target / nativeHeight
    def.height = spec.target
    def.radius = spec.radius
    // Variant species share the base sprite; keep their health-bar height
    // and collision radius in step with the new artwork too.
    for (const variant of Object.values(ENEMIES)) {
      if (variant.sprite !== spec.key || variant.id === spec.id) continue
      variant.scale = def.scale
      variant.height = spec.target
      variant.radius = spec.radius
    }
  })
}

interface Measured extends SpriteAsset {
  top: number
  right: number
  rightY: number
}

function registerRow(key: string, frames: Measured[]): void {
  frames.forEach((frame, i) => assets.register(`${key}.${i}`, frame))
  assets.register(key, frames[0])
}

function row(img: HTMLImageElement, index: number, count: number, size: number, flip: boolean): Measured[] {
  const frames: Measured[] = []
  for (let i = 0; i < count; i++) frames.push(measure(slice(img, i, index, size, flip)))
  return frames
}

function slice(img: HTMLImageElement, col: number, index: number, size: number, flip: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  ctx.save()
  if (flip) {
    ctx.translate(size, 0)
    ctx.scale(-1, 1)
  }
  ctx.drawImage(img, col * size, index * size, size, size, 0, 0, size, size)
  ctx.restore()
  return canvas
}

function measure(image: HTMLCanvasElement): Measured {
  const ctx = image.getContext('2d')!
  const { data, width, height } = ctx.getImageData(0, 0, image.width, image.height)
  let top = height
  let bottom = 0
  let right = 0
  let rightY = 0
  const foot: number[] = []
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 20) continue
      if (y < top) top = y
      if (y > bottom) {
        bottom = y
        foot.length = 0
      }
      if (y === bottom) foot.push(x)
      if (x > right) {
        right = x
        rightY = y
      }
    }
  }
  const ax = foot.length ? foot[foot.length >> 1] : (width / 2) | 0
  return { image, ax, ay: bottom + 1, top, right, rightY }
}

const LOOPS: Record<string, { key: string; n: number; fps: number }> = {
  'player.idle': { key: 'player.idle', n: 5, fps: 6 },
  'player.run1': { key: 'player.run', n: 5, fps: 10 },
  'player.run2': { key: 'player.run', n: 5, fps: 10 },
  'player.dash': { key: 'player.run', n: 5, fps: 16 },
  'player.fire': { key: 'player.fire', n: 5, fps: 14 },
  'player.bare': { key: 'player.bare', n: 5, fps: 14 },
  'player.bare0': { key: 'player.bare', n: 1, fps: 1 },
}

const HANDS = new Map<string, { dx: number; dy: number }>()

/** Hand grip on a bare aiming frame, in pixels right of the feet and above them. */
export function handOf(key: string): { dx: number; dy: number } | null {
  return HANDS.get(key) ?? null
}

const GUN_RGB = new Set(['9badb7', '847e87', '696a6a', 'fbf236'])
const SKIN_RGB = new Set(['eec39a', 'd9a066', '8f563b'])

function hex(r: number, g: number, b: number): string {
  return ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')
}

/** Drop only the baked pistol and its outline. The hand, arm, and clothes stay. */
function stripPistol(frame: Measured): Measured {
  const src = frame.image
  const canvas = document.createElement('canvas')
  canvas.width = src.width
  canvas.height = src.height
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(src, 0, 0)
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const { data, width, height } = image
  const gun: boolean[] = []
  const body: boolean[] = []
  const black: number[] = []
  for (let i = 0; i < width * height; i++) {
    const a = data[i * 4 + 3]
    if (a < 20) continue
    const color = hex(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])
    if (GUN_RGB.has(color)) gun[i] = true
    else if (color === '000000') black.push(i)
    else body[i] = true
  }
  const near = [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1]
  let changed = true
  while (changed) {
    changed = false
    for (let n = black.length - 1; n >= 0; n--) {
      const i = black[n]
      let touchGun = false
      let touchBody = false
      for (const d of near) {
        const j = i + d
        const x = i % width
        const nx = j % width
        if (j < 0 || j >= width * height || Math.abs(nx - x) > 1) continue
        if (gun[j]) touchGun = true
        if (body[j]) touchBody = true
      }
      if (touchGun && !touchBody) {
        gun[i] = true
        black.splice(n, 1)
        changed = true
      }
    }
  }
  for (let i = 0; i < gun.length; i++) {
    if (!gun[i]) continue
    data[i * 4 + 3] = 0
  }
  ctx.putImageData(image, 0, 0)
  const bare = measure(canvas)
  let gripX = 32
  let gripY = 21
  const ys: number[] = []
  for (let y = 0; y < height; y++) {
    for (let x = 30; x <= 36; x++) {
      const i = y * width + x
      const color = hex(data[i * 4], data[i * 4 + 1], data[i * 4 + 2])
      if (data[i * 4 + 3] > 20 && SKIN_RGB.has(color)) ys.push(y)
    }
  }
  if (ys.length) gripY = ys[ys.length >> 1]
  HANDS.set(`player.bare.${HANDS.size}`, { dx: gripX - bare.ax, dy: bare.ay - gripY })
  return bare
}

/** Pick a sheet frame when the CC0 rows are loaded. Otherwise keep the drawn sprite. */
export function frameKey(base: string, time: number): string {
  const key = bodyPose(base)
  const loop = LOOPS[key]
  if (!loop || !assets.has(`${loop.key}.0`)) return key
  return `${loop.key}.${Math.floor(time * loop.fps) % loop.n}`
}

const ENEMY_LOOPS = new Map<string, number>()

/** Walk cycle length for a sheet that is not the 8-frame goblin layout. */
export function setEnemyLoop(base: string, count: number): void {
  ENEMY_LOOPS.set(base, count)
}

export type EnemyPose = 'idle' | 'move' | 'windup' | 'strike' | 'hurt' | 'down'

export function enemyFrame(base: string, time: number, id: number, pose: EnemyPose): string {
  if (assets.has(`${base}.move.0`)) {
    if (pose === 'move') return `${base}.move.${Math.floor(time * 8 + id) % 4}`
    if (pose !== 'idle' && assets.has(`${base}.${pose}`)) return `${base}.${pose}`
    return `${base}.move.0`
  }
  const custom = ENEMY_LOOPS.get(base)
  if (custom) {
    if (!assets.has(`${base}.0`)) return base
    if (pose !== 'move' || custom < 2) return `${base}.0`
    return `${base}.${Math.floor(time * 8 + id) % custom}`
  }
  if (!assets.has(`${base}.1`)) return base
  if (pose !== 'move') return `${base}.0`
  return `${base}.${1 + (Math.floor(time * 10 + id) % 7)}`
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`图片加载失败 ${url}`))
    img.src = url
  })
}
