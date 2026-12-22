import { art, plate, rect, type SpriteSink } from './pixel'
import { registerProps } from './props'

const PAL: Record<string, string> = {
  i: '#966c4c',
  h: '#563a2a',
  H: '#301e16',
  s: '#f4ceb0',
  S: '#c48a6a',
  e: '#a86c52',
  G: '#6ecee6',
  w: '#fafefe',
  r: '#c84440',
  R: '#802424',
  c: '#3e609e',
  C: '#9ec4e4',
  d: '#1a2a4e',
  a: '#2a4270',
  b: '#e8b258',
  B: '#8c5c24',
  y: '#ffecb0',
  m: '#becad6',
  M: '#f6fafc',
  n: '#485862',
  p: '#262e44',
  P: '#526280',
  t: '#764c36',
  T: '#b88862',
  u: '#3e2418',
  k: '#0e0a10',
  o: '#5ca642',
  O: '#b2dc7c',
  q: '#1e4a1c',
  f: '#b07448',
  F: '#e6ba8e',
  z: '#603c24',
  l: '#ff5c50',
  x: '#78dcff',
  W: '#8a603a',
  V: '#d6b888',
  N: '#ece4ce',
}

/** Pixel scale for the launcher, and the muzzle measured from the sprite anchor. */
export const LAUNCHER = {
  scale: 1.6,
  muzzleX: 72,
  muzzleY: 31,
  crown: 91,
}

type Pose = 'idle' | 'run1' | 'run2' | 'jump' | 'fire' | 'kick' | 'hurt' | 'channel' | 'dash' | 'down'

function stamp(ctx: CanvasRenderingContext2D, src: string, x: number, y: number): void {
  const lines = src.replace(/^\n/, '').replace(/\s+$/, '').split('\n')
  for (let iy = 0; iy < lines.length; iy++) {
    const row = lines[iy]
    for (let ix = 0; ix < row.length; ix++) {
      const col = PAL[row[ix]]
      if (!col) continue
      ctx.fillStyle = col
      ctx.fillRect(x + ix, y + iy, 1, 1)
    }
  }
}

const PANTS = '#242040'
const PANTS_HI = '#464064'
const PANTS_LO = '#161228'
const BOOT = '#5c3a28'
const BOOT_HI = '#8c6044'
const BOOT_LO = '#301c14'
const BOOT_TRIM = '#b08c60'

function drawGunner(pose: Pose) {
  return art(124, 124, 36, 109, (ctx) => {
    const bob = pose === 'run2' ? 1 : pose === 'jump' ? -4 : 0
    const lean = pose === 'hurt' ? -4 : pose === 'dash' ? 3 : pose === 'fire' ? 1 : 0
    const recoil = pose === 'fire' ? -5 : 0
    const y = 16 + bob
    const x = lean

    plate(ctx, 4 + x, 28 + y, 22, 8, '#30343c', '#5c626c', '#0c0a0e')
    plate(ctx, 2 + x, 36 + y, 20, 7, '#30343c', '#5c626c', '#0c0a0e')
    rect(ctx, 4 + x, 30 + y, 4, 4, '#0c0a0e')
    rect(ctx, 2 + x, 38 + y, 4, 3, '#0c0a0e')
    rect(ctx, 8 + x, 29 + y, 10, 1, '#d6dce4')

    if (pose === 'jump') {
      plate(ctx, 28 + x, 70 + y, 14, 8, PANTS, PANTS_HI, PANTS_LO)
      plate(ctx, 40 + x, 68 + y, 14, 8, PANTS, PANTS_HI, PANTS_LO)
      plate(ctx, 26 + x, 76 + y, 16, 8, BOOT, BOOT_HI, BOOT_LO)
      plate(ctx, 40 + x, 74 + y, 16, 8, BOOT, BOOT_HI, BOOT_LO)
    } else if (pose === 'kick') {
      plate(ctx, 26 + x, 64 + y, 10, 20, PANTS, PANTS_HI, PANTS_LO)
      plate(ctx, 24 + x, 82 + y, 12, 12, BOOT, BOOT_HI, BOOT_LO)
      plate(ctx, 40 + x, 70 + y, 22, 8, PANTS, PANTS_HI, PANTS_LO)
      plate(ctx, 58 + x, 64 + y, 12, 12, BOOT, BOOT_HI, BOOT_LO)
    } else if (pose === 'run1' || pose === 'run2' || pose === 'dash') {
      const shift = pose === 'run1' ? -3 : 3
      plate(ctx, 24 + x + shift, 64 + y, 10, 20, PANTS, PANTS_HI, PANTS_LO)
      plate(ctx, 22 + x + shift, 82 + y, 12, 12, BOOT, BOOT_HI, BOOT_LO)
      plate(ctx, 40 + x - shift, 62 + y, 10, 22, PANTS, PANTS_HI, PANTS_LO)
      plate(ctx, 40 + x - shift, 82 + y, 12, 12, BOOT, BOOT_HI, BOOT_LO)
    } else if (pose === 'down') {
      plate(ctx, 24 + x, 72 + y, 12, 12, PANTS, PANTS_HI, PANTS_LO)
      plate(ctx, 38 + x, 74 + y, 12, 10, PANTS, PANTS_HI, PANTS_LO)
      plate(ctx, 22 + x, 82 + y, 14, 10, BOOT, BOOT_HI, BOOT_LO)
      plate(ctx, 38 + x, 82 + y, 14, 10, BOOT, BOOT_HI, BOOT_LO)
    } else {
      plate(ctx, 24 + x, 64 + y, 11, 20, PANTS, PANTS_HI, PANTS_LO)
      plate(ctx, 23 + x, 82 + y, 13, 12, BOOT, BOOT_HI, BOOT_LO)
      rect(ctx, 25 + x, 84 + y, 4, 2, BOOT_TRIM)
      plate(ctx, 38 + x, 62 + y, 11, 22, PANTS, PANTS_HI, PANTS_LO)
      plate(ctx, 38 + x, 82 + y, 13, 12, BOOT, BOOT_HI, BOOT_LO)
      rect(ctx, 40 + x, 84 + y, 4, 2, BOOT_TRIM)
    }

    const hy = (pose === 'down' ? 46 : 34) + y
    plate(ctx, 20 + x, hy, 28, 32, '#c44876', '#f09cb8', '#7a2448')
    rect(ctx, 28 + x, hy + 2, 10, 14, '#183a4e')
    rect(ctx, 30 + x, hy + 4, 2, 10, '#102434')
    plate(ctx, 18 + x, hy + 24, 32, 6, '#8a5c34', '#ba8c56', '#5a3a20')
    rect(ctx, 30 + x, hy + 25, 6, 4, '#e8ba4e')
    plate(ctx, 42 + x, hy - 2, 12, 8, '#30343c', '#d6dce4', '#5c626c')
    rect(ctx, 44 + x, hy - 1, 8, 2, '#c44876')

    plate(ctx, 46 + x, hy + 6, 8, 16, '#e8b08a', '#f4ceb0', '#c48060')
    rect(ctx, 47 + x, hy + 8, 2, 10, '#965840')
    plate(ctx, 44 + x, hy + 20, 10, 8, '#4a3024', '#78523e', '#2a1a14')

    const fy = hy - 22
    rect(ctx, 30 + x, fy + 16, 10, 8, '#c48060')
    plate(ctx, 28 + x, fy + 4, 16, 16, '#e8b08a', '#f4d2b8', '#c48060')
    rect(ctx, 42 + x, fy + 10, 3, 3, '#e8b08a')
    rect(ctx, 43 + x, fy + 12, 2, 2, '#c48060')
    rect(ctx, 36 + x, fy + 9, 5, 3, '#281c24')
    rect(ctx, 37 + x, fy + 10, 2, 1, '#fafafc')
    plate(ctx, 33 + x, fy + 4, 8, 5, '#2ed278', '#b4ffdc', '#107846')
    rect(ctx, 35 + x, fy + 5, 2, 2, '#ffffff')
    plate(ctx, 24 + x, fy + 6, 18, 8, '#f2f0ea', '#ffffff', '#bab6ae')
    rect(ctx, 12 + x, fy + 8, 8, 4, '#bab6ae')
    rect(ctx, 14 + x, fy + 2, 4, 10, '#f2f0ea')
    rect(ctx, 18 + x, fy - 4, 3, 14, '#f2f0ea')
    rect(ctx, 22 + x, fy - 10, 3, 18, '#f2f0ea')
    rect(ctx, 26 + x, fy - 6, 3, 14, '#f2f0ea')
    rect(ctx, 30 + x, fy - 2, 3, 12, '#bab6ae')
    rect(ctx, 34 + x, fy + 1, 4, 8, '#f2f0ea')
    rect(ctx, 39 + x, fy + 4, 4, 6, '#6e6a64')

    const gy = hy + 22 + (pose === 'channel' ? 2 : 0) + (pose === 'kick' ? -6 : 0)
    const gx = 48 + x + recoil
    const length = pose === 'down' ? 28 : 34
    plate(ctx, gx, gy, 16, 14, '#30343c', '#d6dce4', '#0c0a0e')
    plate(ctx, gx + 14, gy + 2, length, 10, '#5c626c', '#d6dce4', '#30343c')
    rect(ctx, gx + 16, gy + 3, length - 6, 2, '#d6dce4')
    rect(ctx, gx + 22, gy + 2, 2, 10, '#30343c')
    rect(ctx, gx + 32, gy + 2, 2, 10, '#30343c')
    const mx = gx + 14 + length - 4
    plate(ctx, mx, gy - 2, 16, 16, '#30343c', '#d6dce4', '#0c0a0e')
    for (const [row, col] of [
      [2, 2],
      [2, 7],
      [2, 11],
      [7, 2],
      [7, 7],
      [7, 11],
    ]) {
      rect(ctx, mx + col, gy - 2 + row, 3, 3, '#0c0a0e')
    }
    rect(ctx, mx + 13, gy + 3, 3, 6, '#1c120e')
    rect(ctx, gx + 4, gy - 3, 12, 3, '#30343c')
    rect(ctx, gx + 6, gy - 2, 8, 1, '#d6dce4')
    plate(ctx, gx + 18, gy + 8, 8, 5, '#4a3024', '#78523e', '#2a1a14')
  })
}

function goblin(kind: 'spear' | 'gun') {
  return art(68, 64, 26, 56, (ctx) => {
    const g = '#5cb040'
    const hi = '#96d660'
    const lo = '#245c20'
    const ear = '#7ec44e'
    plate(ctx, 16, 46, 8, 10, '#462e20', '#78523a', '#241610')
    plate(ctx, 28, 46, 8, 10, '#462e20', '#78523a', '#241610')
    plate(ctx, 16, 30, 20, 18, g, hi, lo)
    rect(ctx, 18, 40, 16, 4, '#5c3a20')
    rect(ctx, 10, 18, 6, 6, ear)
    rect(ctx, 6, 16, 5, 4, ear)
    rect(ctx, 2, 14, 5, 3, ear)
    rect(ctx, 34, 18, 6, 6, ear)
    rect(ctx, 39, 16, 5, 4, ear)
    rect(ctx, 43, 14, 5, 3, ear)
    plate(ctx, 14, 12, 22, 20, g, hi, lo)
    rect(ctx, 18, 18, 5, 5, '#fafaf8')
    rect(ctx, 28, 18, 5, 5, '#fafaf8')
    rect(ctx, 20, 20, 2, 2, '#0c0a0e')
    rect(ctx, 30, 20, 2, 2, '#0c0a0e')
    rect(ctx, 22, 26, 8, 3, '#c44040')
    rect(ctx, 24, 25, 3, 2, '#ffdcc8')
    if (kind === 'spear') {
      rect(ctx, 48, 14, 3, 34, '#6e4a2a')
      rect(ctx, 49, 16, 1, 28, '#c49c60')
      rect(ctx, 49, 2, 2, 4, '#d6dce4')
      rect(ctx, 47, 5, 6, 3, '#5c626c')
      rect(ctx, 45, 8, 10, 3, '#30343c')
      rect(ctx, 47, 11, 6, 3, '#5c626c')
      rect(ctx, 42, 30, 8, 5, hi)
      return
    }
    plate(ctx, 40, 28, 16, 7, '#30343c', '#5c626c', '#0c0a0e')
    plate(ctx, 52, 27, 7, 9, '#e8ba4e', '#ffdc8c', '#784818')
    rect(ctx, 57, 30, 3, 3, '#0c0a0e')
  })
}

function minotaur() {
  return art(78, 84, 32, 78, (ctx) => {
    plate(ctx, 16, 48, 12, 18, '#5c3a22', '#8d5a34', '#3a2416')
    plate(ctx, 32, 50, 12, 16, '#5c3a22', '#8d5a34', '#3a2416')
    plate(ctx, 14, 64, 14, 12, '#5c3a28', '#8c6044', '#301c14')
    plate(ctx, 32, 64, 14, 12, '#5c3a28', '#8c6044', '#301c14')
    plate(ctx, 12, 28, 34, 24, '#8d5a34', '#b88458', '#5c3a22')
    rect(ctx, 16, 32, 8, 14, '#5c3a22')
    plate(ctx, 16, 48, 26, 5, '#8a5c34', '#ba8c56', '#5a3a20')
    rect(ctx, 26, 49, 5, 3, '#e8ba4e')
    plate(ctx, 18, 12, 22, 18, '#8d5a34', '#b88458', '#5c3a22')
    rect(ctx, 16, 4, 5, 14, '#f0ddb4')
    rect(ctx, 36, 2, 5, 16, '#f0ddb4')
    rect(ctx, 17, 2, 3, 4, '#fff6e4')
    rect(ctx, 37, 2, 3, 4, '#fff6e4')
    rect(ctx, 22, 18, 5, 5, '#fffaf4')
    rect(ctx, 32, 18, 5, 5, '#ffd0c8')
    rect(ctx, 24, 20, 2, 2, '#0c0a0e')
    rect(ctx, 34, 20, 2, 2, '#6a1010')
    plate(ctx, 22, 26, 14, 6, '#c48a62', '#e0b08a', '#8a5a3c')
    rect(ctx, 26, 28, 2, 2, '#0c0a0e')
    rect(ctx, 32, 28, 2, 2, '#0c0a0e')
    plate(ctx, 46, 18, 8, 22, '#6a5030', '#c4a06a', '#3a2416')
    plate(ctx, 50, 8, 16, 22, '#9aa4b0', '#d5dde6', '#5c6774')
    rect(ctx, 54, 4, 6, 6, '#d6dce4')
  })
}

function suicide() {
  return art(44, 44, 20, 40, (ctx) => {
    plate(ctx, 8, 28, 8, 8, '#3a4450', '#55616e', '#22282e')
    plate(ctx, 26, 28, 8, 8, '#3a4450', '#55616e', '#22282e')
    plate(ctx, 6, 12, 30, 18, '#8b97a4', '#c5d0dc', '#55616e')
    rect(ctx, 10, 8, 8, 6, '#55616e')
    rect(ctx, 24, 8, 8, 6, '#55616e')
    rect(ctx, 12, 6, 4, 3, '#79e4ff')
    rect(ctx, 26, 6, 4, 3, '#ff4d45')
    rect(ctx, 14, 16, 14, 6, '#ff4d45')
    rect(ctx, 17, 17, 6, 3, '#fff6e4')
    rect(ctx, 8, 26, 26, 3, '#e6b15a')
  })
}

function sentry() {
  return art(58, 42, 24, 38, (ctx) => {
    plate(ctx, 4, 22, 44, 8, '#3a4450', '#55616e', '#22282e')
    rect(ctx, 6, 28, 7, 6, '#22282e')
    rect(ctx, 20, 28, 7, 6, '#22282e')
    rect(ctx, 34, 28, 7, 6, '#22282e')
    plate(ctx, 10, 10, 24, 14, '#8b97a4', '#c5d0dc', '#55616e')
    rect(ctx, 14, 14, 16, 4, '#79e4ff')
    rect(ctx, 16, 15, 4, 2, '#fff6e4')
    plate(ctx, 32, 12, 18, 5, '#3a4450', '#8b97a4', '#22282e')
    rect(ctx, 48, 13, 5, 3, '#ff4d45')
    rect(ctx, 18, 4, 3, 7, '#55616e')
    rect(ctx, 18, 3, 3, 2, '#e6b15a')
  })
}

function guard() {
  return art(86, 78, 30, 72, (ctx) => {
    plate(ctx, 16, 46, 10, 16, '#2a3140', '#55616e', '#1a2030')
    plate(ctx, 30, 48, 10, 14, '#2a3140', '#55616e', '#1a2030')
    plate(ctx, 14, 60, 12, 10, '#3a4450', '#55616e', '#22282e')
    plate(ctx, 30, 60, 12, 10, '#3a4450', '#55616e', '#22282e')
    plate(ctx, 12, 24, 32, 26, '#8b97a4', '#c5d0dc', '#55616e')
    rect(ctx, 16, 28, 10, 14, '#3a4450')
    plate(ctx, 16, 44, 24, 4, '#8a5c34', '#e8ba4e', '#5a3a20')
    plate(ctx, 18, 8, 18, 18, '#3a4450', '#8b97a4', '#22282e')
    rect(ctx, 22, 14, 10, 5, '#ff4d45')
    rect(ctx, 24, 15, 4, 2, '#fff6e4')
    plate(ctx, 40, 30, 28, 10, '#5c626c', '#d6dce4', '#30343c')
    plate(ctx, 64, 28, 12, 14, '#30343c', '#d6dce4', '#0c0a0e')
    rect(ctx, 68, 32, 3, 3, '#0c0a0e')
    rect(ctx, 72, 32, 3, 3, '#0c0a0e')
  })
}

function bossGoblin() {
  return art(96, 80, 34, 74, (ctx) => {
    const g = '#5cb040'
    const hi = '#96d660'
    const lo = '#245c20'
    plate(ctx, 18, 52, 12, 14, '#462e20', '#78523a', '#241610')
    plate(ctx, 34, 54, 12, 12, '#462e20', '#78523a', '#241610')
    plate(ctx, 8, 36, 14, 22, '#c44040', '#e07070', '#802424')
    plate(ctx, 16, 32, 36, 26, g, hi, lo)
    rect(ctx, 20, 50, 24, 4, '#e8ba4e')
    rect(ctx, 12, 18, 8, 8, hi)
    rect(ctx, 44, 18, 8, 8, hi)
    plate(ctx, 20, 12, 28, 22, g, hi, lo)
    rect(ctx, 26, 18, 6, 6, '#fafaf8')
    rect(ctx, 38, 18, 6, 6, '#ffd0c8')
    rect(ctx, 28, 20, 2, 3, '#0c0a0e')
    rect(ctx, 40, 20, 2, 3, '#6a1010')
    rect(ctx, 28, 28, 14, 3, '#e8ba4e')
    plate(ctx, 24, 4, 20, 8, '#e8ba4e', '#fff0b0', '#8a5c24')
    rect(ctx, 30, 4, 3, 3, '#c44040')
    rect(ctx, 38, 4, 3, 3, '#c44040')
    plate(ctx, 48, 36, 32, 12, '#5c626c', '#d6dce4', '#30343c')
    plate(ctx, 76, 34, 12, 16, '#30343c', '#d6dce4', '#0c0a0e')
    rect(ctx, 80, 38, 3, 3, '#0c0a0e')
    rect(ctx, 84, 38, 3, 3, '#0c0a0e')
  })
}

function bossMech() {
  return art(112, 88, 46, 82, (ctx) => {
    plate(ctx, 28, 56, 12, 16, '#2a3140', '#55616e', '#1a2030')
    plate(ctx, 46, 58, 12, 14, '#2a3140', '#55616e', '#1a2030')
    plate(ctx, 26, 70, 14, 10, '#3a4450', '#55616e', '#22282e')
    plate(ctx, 46, 70, 14, 10, '#3a4450', '#55616e', '#22282e')
    plate(ctx, 18, 28, 56, 32, '#8b97a4', '#c5d0dc', '#55616e')
    rect(ctx, 24, 32, 14, 18, '#3a4450')
    plate(ctx, 24, 54, 42, 5, '#8a5c34', '#e8ba4e', '#5a3a20')
    plate(ctx, 32, 10, 28, 20, '#3a4450', '#8b97a4', '#22282e')
    rect(ctx, 38, 16, 16, 7, '#ff4d45')
    rect(ctx, 42, 18, 6, 3, '#fff6e4')
    plate(ctx, 2, 34, 22, 10, '#5c626c', '#d6dce4', '#30343c')
    plate(ctx, 68, 30, 30, 12, '#5c626c', '#d6dce4', '#30343c')
    plate(ctx, 94, 28, 12, 16, '#30343c', '#d6dce4', '#0c0a0e')
    rect(ctx, 98, 32, 3, 3, '#0c0a0e')
    rect(ctx, 102, 32, 3, 3, '#0c0a0e')
    rect(ctx, 36, 2, 4, 10, '#79e4ff')
    rect(ctx, 52, 0, 4, 12, '#e8ba4e')
  })
}

function icon(src: string) {
  return art(16, 16, 8, 8, (ctx) => stamp(ctx, src, 0, 0))
}

export function registerSprites(sink: SpriteSink): void {
  const poses: Pose[] = ['idle', 'run1', 'run2', 'jump', 'fire', 'kick', 'hurt', 'channel', 'dash', 'down']
  for (const pose of poses) sink.register(`player.${pose}`, drawGunner(pose))
  sink.register('enemy.spear', goblin('spear'))
  sink.register('enemy.gunner', goblin('gun'))
  sink.register('enemy.minotaur', minotaur())
  sink.register('enemy.suicide', suicide())
  sink.register('enemy.sentry', sentry())
  sink.register('enemy.guard', guard())
  sink.register('enemy.boss_goblin', bossGoblin())
  sink.register('enemy.boss_mech', bossMech())

  sink.register('skill.basic', icon(`
......nnnnnn..
....nnMMMMMnn.
...nMmmmmmmMn.
...nmmmmmmmMn.
....nnnnnnnn..
`))
  sink.register('skill.kick', icon(`
....pppp......
...ppppppp....
..ttTTTTTt....
..ttuuuuuu....
`))
  sink.register('skill.gatling', icon(`
..nnMMMMMnn...
..nnMMMMMnn...
..nnMMMMMnn...
....bbbb......
`))
  sink.register('skill.laser', icon(`
....GGGGGGGG..
...GGwwwwwwGG.
....GGGGGGGG..
`))
  sink.register('skill.cannon', icon(`
......rrrr....
...nnnnnnrr...
..nnMMMMnnr...
...nnnnnn.....
`))
  sink.register('skill.flame', icon(`
......yy......
.....yrrry....
....yrrrrry...
.....rrrrr....
`))
  sink.register('skill.nuke', icon(`
......ll......
.....nnnn.....
....nmmmmn....
...bbbbbbbb...
`))
  sink.register('skill.orb', icon(`
....xxxxxxxx..
...xxwwwwxx...
...xxxxxxxx...
....xxxxxx....
`))
  sink.register('skill.satellite', icon(`
......nn......
......bb......
......bb......
....bbbbbb....
`))
  sink.register('skill.buff', icon(`
......bb......
......bb......
...bbbbbbbb...
......bb......
......bb......
`))
  sink.register('skill.hbasic', icon(`
......bb......
...bbbbbbbb...
......bb......
.....bbbb.....
`))
  sink.register('skill.hstrike', icon(`
....bbbbbb....
...bbwwwwbb...
....bbbbbb....
......bb......
`))
  sink.register('skill.hpillar', icon(`
......ww......
......bb......
......bb......
....bbbbbb....
`))
  sink.register('skill.hbless', icon(`
.....bbbb.....
....bbwwbb....
...bbwwwwbb...
....bbbbbb....
`))
  sink.register('skill.hheal', icon(`
......GG......
...GGGGGGGG...
......GG......
......GG......
`))
  sink.register('skill.hguard', icon(`
....bbbbbb....
...bb....bb...
...bb....bb...
....bbbbbb....
`))
  sink.register('skill.hfort', icon(`
....nnnnnn....
...nbbbbbbn...
...nbbwwbbn...
....nnnnnn....
`))
  sink.register('skill.hswift', icon(`
.....yy.......
....yyyyyy....
...yyyyyyyy...
......yy......
`))
  sink.register('skill.hmight', icon(`
......rr......
...rrrrrrrr...
......rr......
.....rrrr.....
`))
  sink.register('skill.hcross', icon(`
......ww......
......bb......
...bbbbbbbb...
......bb......
......bb......
`))
  sink.register('skill.horb', icon(`
....yyyyyy....
...yywwwwyy...
...yywwwwyy...
....yyyyyy....
`))
  sink.register('skill.hhonor', icon(`
......yy......
.....yyyy.....
....yywwyy....
...yyyyyyyy...
......yy......
.....y..y.....
`))
  sink.register('skill.haura', icon(`
...ww....ww...
....wwwwww....
...wwwwwwww...
....wwwwww....
`))

  for (const id of ['bbasic','bmountain','bcross','bhand','brage','bblade','bfury','bfrenzy','bblood','bdeath','bcrash']) {
    sink.register(`skill.${id}`, icon(`
......rr......
...rrrrrrrr...
..rrwwwwwwrr..
...rrrrrrrr...
......rr......
`))
  }

  const slots: Record<string, string> = {
    weapon: `
....nnMMMMnn..
...nmmmmmmmnb.
....nnnnnnnb..
`,
    top: `
....cccccc....
...cccccccc...
...ccrrcc.....
....cccc......
`,
    bottom: `
....pppppp....
...pp....pp...
...pp....pp...
...tt....tt...
`,
    shoes: `
..ttTT..ttTT..
..ttuu..ttuu..
`,
    bracelet: `
....bbbbbb....
...bbbyyybb...
....bbbbbb....
`,
    necklace: `
...bbbbbbbb...
......xx......
.....xxxx.....
......xx......
`,
    shoulder: `
..cc......cc..
.cccc....cccc.
.cccc....cccc.
`,
    belt: `
.bbbbbbbbbb.
.bb..yy..bb.
.bbbbbbbbbb.
`,
    sub: `
....bbbb....
...bxxxxb...
...bxxxxb...
....bbbb....
`,
    ring: `
....bbbbbb....
...bb....bb...
...bb....bb...
....bbbbbb....
`,
  }
  for (const [slot, src] of Object.entries(slots)) sink.register(`slot.${slot}`, icon(src))
  registerProps(sink)
}

export function drawPortrait(ctx: CanvasRenderingContext2D, w: number, h: number, time: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#141c30')
  g.addColorStop(0.42, '#2a3c58')
  g.addColorStop(0.7, '#5a6248')
  g.addColorStop(1, '#2a241c')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  const moon = ctx.createRadialGradient(w * 0.78, 22, 2, w * 0.78, 22, 28)
  moon.addColorStop(0, 'rgba(255, 244, 214, 0.9)')
  moon.addColorStop(1, 'rgba(255, 244, 214, 0)')
  ctx.fillStyle = moon
  ctx.fillRect(w * 0.78 - 30, 0, 60, 56)
  ctx.fillStyle = '#f4ecd4'
  ctx.beginPath()
  ctx.arc(w * 0.78, 22, 8, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#141c30'
  ctx.beginPath()
  ctx.arc(w * 0.78 + 4, 20, 7, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#1a2a22'
  for (let i = 0; i < 6; i++) {
    const x = ((i * 42 - time * 0.01) % (w + 50)) - 20
    ctx.beginPath()
    ctx.moveTo(x, h * 0.72)
    ctx.lineTo(x + 10, h * 0.38)
    ctx.lineTo(x + 20, h * 0.72)
    ctx.fill()
  }
  const ground = h * 0.72
  const groundPaint = ctx.createLinearGradient(0, ground, 0, h)
  groundPaint.addColorStop(0, '#4a5644')
  groundPaint.addColorStop(1, '#2a241c')
  ctx.fillStyle = groundPaint
  ctx.fillRect(0, ground, w, h - ground)
  const flicker = 0.35 + Math.sin(time / 160) * 0.2
  const lamp = ctx.createRadialGradient(w - 18, ground - 4, 1, w - 18, ground - 4, 36)
  lamp.addColorStop(0, `rgba(255, 196, 110, ${flicker})`)
  lamp.addColorStop(1, 'rgba(255, 196, 110, 0)')
  ctx.fillStyle = lamp
  ctx.fillRect(w - 56, ground - 36, 56, 48)
}
