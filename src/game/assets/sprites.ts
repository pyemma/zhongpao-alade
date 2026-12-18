import { art, rect, type SpriteSink } from './pixel'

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
  scale: 2,
  muzzleX: 50,
  muzzleY: 24,
  crown: 47,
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

function px(ctx: CanvasRenderingContext2D, x: number, y: number, key: string): void {
  const col = PAL[key]
  if (!col) return
  ctx.fillStyle = col
  ctx.fillRect(x, y, 1, 1)
}

function cannon(ctx: CanvasRenderingContext2D, x: number, y: number, length: number, thick: number): void {
  for (let i = 0; i < length; i++) {
    const breech = i < 12
    const y0 = y - (breech ? 2 : 0)
    const y1 = y + thick + (breech ? 2 : 0)
    const span = y1 - y0
    for (let yy = y0; yy < y1; yy++) {
      const rel = yy - y0
      const key = rel === 0 ? 'M' : rel === 1 ? 'm' : rel >= span - 1 ? 'k' : rel >= span - 2 ? 'n' : 'm'
      px(ctx, x + i, yy, key)
    }
    if (!breech && i % 10 === 4) {
      for (let yy = y0; yy < y1; yy++) px(ctx, x + i, yy, 'n')
      px(ctx, x + i, y0 + 1, 'b')
    }
  }
  for (let i = 0; i < 11; i++) {
    for (let t = 0; t < 3; t++) px(ctx, x + 2 + i, y - 5 + t, t === 1 ? 'm' : 'n')
  }
  px(ctx, x + 6, y - 4, 'G')
  px(ctx, x + 7, y - 4, 'w')
  for (let i = 0; i < 4; i++) {
    for (let t = 0; t < 5; t++) px(ctx, x + 2 + i, y + thick + 1 + t, t < 3 ? 't' : 'u')
  }
  for (let i = 0; i < 5; i++) {
    px(ctx, x + 1 + i, y + thick, 's')
    px(ctx, x + 1 + i, y + thick + 1, 'S')
  }
  for (let i = 0; i < 4; i++) {
    px(ctx, x + 20 + i, y + thick, 's')
    px(ctx, x + 20 + i, y + thick + 1, 'S')
  }
  const mz = x + length
  for (let i = 0; i < 6; i++) {
    for (let t = -1; t < thick + 1; t++) {
      let key = t <= 0 ? 'y' : t >= thick - 1 ? 'B' : 'b'
      if ((i === 2 || i === 4) && t >= 1 && t <= thick - 2) key = 'k'
      px(ctx, mz + i, y + t, key)
    }
  }
  for (let t = 2; t < thick - 1; t++) px(ctx, mz + 5, y + t, 'k')
}

const UPPER = `
.............iiiii..........
...........iiHHHHiii........
..........iHHHHHHHHi........
.........iHHssssssHHi.......
.........iHsssssssHHi.......
.........iHssGGGsssHi.......
.........iHsGwGGsssHi.......
.........iHssssssssHi.......
..........iHssessssH........
.........iHHrrrrrrHH........
........rrrrrrrrrrrr........
.......rrrr......rrr........
......rrr.........Cc........
.....CCccccccccccccc........
....CCcccccaaccccccc........
....Cccccccaacccccccc.......
....Ccccccckcccccccccc......
....Ccccbbbkbbcccccccc......
....Ccccbbbbbbcccccccc......
....Ccccccccccccccccdd......
....Ccccccccccccccccdd......
....Ccccccccccccccccdd......
....Ccccccccccccccccdd......
....Ccccccccccccccccdd......
.....Cccccc...ccccccdd......
.....Ccccc.....cccccdd......
.....Cccc.......cccdd.......
.....Ccc.........ccd........
.....Cc...........c.........
.....c........................
`

const LEGS = `
....pppppp......ppppp.......
...pPPPppp.....pPPPpp.......
...ppppppp.....pppppp.......
...ppppppp.....pppppp.......
...ppppppp.....pppppp.......
...ppppppp.....pppppp.......
...ppppppp.....pppppp.......
...ppppppp.....pppppp.......
...ppppppp.....pppppp.......
...ppppppp.....pppppp.......
...ppppppp.....pppppp.......
..ttTTTTTt....ttTTTTTt......
..ttTTTTTt....ttTTTTTt......
..ttTTTTTt....ttTTTTTt......
..tttttttt....tttttttt......
..ttuuuuuu....ttuuuuuu......
...uuuuuu......uuuuuu.......
`

const LEG_ONE = `
....pppppp..
...pPPPppp..
...ppppppp..
...ppppppp..
...ppppppp..
...ppppppp..
...ppppppp..
...ppppppp..
...ppppppp..
...ppppppp..
...ppppppp..
..ttTTTTTt..
..ttTTTTTt..
..ttTTTTTt..
..tttttttt..
..ttuuuuuu..
...uuuuuu...
`

const TUCK = `
..pppppp..
.pPPPppp..
.ppppppp..
ttTTTTTt..
ttuuuuu...
`

const KICK = `
pppppppp..ttTT
pPPPppppp.tttu
ppppppp....uuu
`

function drawGunner(pose: Pose) {
  return art(104, 80, 16, 53, (ctx) => {
    const bob = pose === 'run2' ? 1 : pose === 'jump' ? -3 : 0
    const lean = pose === 'hurt' ? -3 : pose === 'dash' ? 2 : pose === 'fire' ? 1 : 0
    const recoil = pose === 'fire' ? -4 : 0
    const y = 6 + bob
    const x = 4 + lean
    if (pose === 'down') {
      stamp(ctx, UPPER, 10, 18)
      stamp(ctx, LEG_ONE, 8, 44)
      stamp(ctx, LEG_ONE, 20, 46)
      cannon(ctx, 22, 32, 28, 7)
      return
    }
    stamp(ctx, UPPER, x, y)
    if (pose === 'jump') {
      stamp(ctx, TUCK, x + 2, y + 24)
      stamp(ctx, TUCK, x + 14, y + 22)
    } else if (pose === 'kick') {
      stamp(ctx, LEG_ONE, x, y + 30)
      stamp(ctx, KICK, x + 10, y + 34)
    } else if (pose === 'run1') {
      stamp(ctx, LEGS, x - 2, y + 31)
    } else if (pose === 'run2' || pose === 'dash') {
      stamp(ctx, LEGS, x + 2, y + 29)
    } else {
      stamp(ctx, LEGS, x, y + 30)
    }
    const gx = 24 + lean + recoil
    const gy = 26 + bob + (pose === 'channel' ? 2 : 0) + (pose === 'kick' ? -1 : 0)
    cannon(ctx, gx, gy, 36, 7)
    for (let i = 0; i < 8; i++) {
      px(ctx, 18 + lean + i, 34 + bob, 'c')
      px(ctx, 18 + lean + i, 35 + bob, 'a')
    }
    px(ctx, 25 + lean, 36 + bob, 's')
    px(ctx, 26 + lean, 36 + bob, 'S')
  })
}

const GOBLIN = `
........OOOOOOO.......
......OOOooooooOO.....
.....OOooooooooooO....
....OOOoowwwoowwwOO...
..q.OOooowkwoowkkkkO..
.OoOOOoooooooooooooO..
..q.OOooorrrrooooooO..
....OOoooooooooooo....
.....oooqqqqqqqqo.....
....oooqooooooooo.....
....ooqoooooooooo.....
.....ooooooooooo......
......oo......oo......
......tt......tt......
.....ttt......ttt.....
.....tuu......tuu.....
......uu.......uu.....
`

function goblin(kind: 'spear' | 'gun') {
  return art(44, 40, 14, 22, (ctx) => {
    stamp(ctx, GOBLIN, 2, 4)
    if (kind === 'gun') {
      for (let i = 0; i < 12; i++) {
        px(ctx, 18 + i, 13, 'n')
        px(ctx, 18 + i, 14, i > 8 ? 'b' : 'm')
        px(ctx, 18 + i, 15, 'n')
      }
      px(ctx, 29, 14, 'k')
      px(ctx, 30, 14, 'y')
      return
    }
    for (const [dx, key] of ['n', 'm', 'M', 'm', 'n'].entries()) px(ctx, 19 + dx, 1, key)
    for (const [dx, key] of ['n', 'M', 'M', 'M', 'M', 'n'].entries()) px(ctx, 18 + dx, 2, key)
    for (let i = 0; i < 16; i++) {
      px(ctx, 21, 3 + i, 'W')
      px(ctx, 22, 3 + i, 'V')
    }
  })
}

function minotaur() {
  return art(64, 72, 26, 62, (ctx) => {
    stamp(ctx, LEG_ONE, 8, 42)
    stamp(ctx, LEG_ONE, 24, 44)
    rect(ctx, 14, 28, 26, 20, PAL.f)
    rect(ctx, 16, 30, 8, 14, PAL.z)
    rect(ctx, 18, 44, 16, 3, PAL.b)
    rect(ctx, 16, 12, 22, 18, PAL.f)
    rect(ctx, 18, 14, 8, 10, PAL.z)
    rect(ctx, 18, 6, 4, 10, PAL.N)
    rect(ctx, 32, 4, 4, 12, PAL.N)
    rect(ctx, 20, 16, 4, 4, PAL.w)
    rect(ctx, 30, 16, 4, 4, '#ffd0c8')
    px(ctx, 21, 17, 'k')
    px(ctx, 31, 17, 'k')
    rect(ctx, 22, 24, 10, 4, PAL.F)
    px(ctx, 24, 25, 'k')
    px(ctx, 28, 25, 'k')
    rect(ctx, 40, 20, 16, 3, PAL.n)
    rect(ctx, 52, 12, 6, 16, PAL.m)
    rect(ctx, 54, 14, 2, 8, PAL.M)
    rect(ctx, 42, 22, 3, 16, PAL.W)
  })
}

function suicide() {
  return art(40, 40, 18, 36, (ctx) => {
    rect(ctx, 8, 24, 8, 6, PAL.n)
    rect(ctx, 22, 24, 8, 6, PAL.n)
    rect(ctx, 6, 10, 26, 16, PAL.n)
    rect(ctx, 10, 6, 18, 8, PAL.n)
    rect(ctx, 8, 12, 22, 3, PAL.m)
    rect(ctx, 12, 14, 14, 6, PAL.l)
    rect(ctx, 15, 15, 6, 3, PAL.y)
    rect(ctx, 10, 20, 18, 3, PAL.b)
    px(ctx, 14, 4, 'x')
    px(ctx, 22, 4, 'l')
  })
}

function sentry() {
  return art(56, 40, 24, 36, (ctx) => {
    rect(ctx, 6, 22, 40, 8, PAL.k)
    rect(ctx, 8, 24, 36, 3, PAL.n)
    rect(ctx, 10, 28, 6, 5, PAL.n)
    rect(ctx, 22, 28, 6, 5, PAL.n)
    rect(ctx, 34, 28, 6, 5, PAL.n)
    rect(ctx, 8, 12, 34, 12, PAL.n)
    rect(ctx, 10, 14, 30, 3, PAL.m)
    rect(ctx, 14, 4, 16, 10, PAL.n)
    rect(ctx, 16, 6, 12, 3, PAL.m)
    rect(ctx, 17, 9, 8, 3, PAL.x)
    rect(ctx, 28, 6, 16, 4, PAL.n)
    rect(ctx, 42, 7, 4, 2, PAL.l)
    rect(ctx, 18, 1, 2, 4, PAL.n)
    px(ctx, 18, 1, 'b')
  })
}

function guard() {
  return art(72, 68, 28, 62, (ctx) => {
    stamp(ctx, LEG_ONE, 10, 40)
    stamp(ctx, LEG_ONE, 26, 42)
    rect(ctx, 12, 22, 28, 22, PAL.n)
    rect(ctx, 14, 24, 10, 12, PAL.k)
    rect(ctx, 16, 40, 18, 3, PAL.b)
    rect(ctx, 16, 8, 16, 16, PAL.n)
    rect(ctx, 18, 12, 12, 4, PAL.l)
    px(ctx, 20, 13, 'w')
    rect(ctx, 6, 24, 8, 10, PAL.n)
    cannon(ctx, 32, 26, 22, 7)
  })
}

function bossGoblin() {
  return art(88, 72, 30, 66, (ctx) => {
    stamp(ctx, LEG_ONE, 12, 44)
    stamp(ctx, LEG_ONE, 28, 46)
    rect(ctx, 6, 30, 12, 20, PAL.r)
    rect(ctx, 14, 26, 34, 24, PAL.o)
    rect(ctx, 16, 28, 10, 14, PAL.q)
    rect(ctx, 18, 46, 22, 3, PAL.b)
    rect(ctx, 18, 10, 26, 18, PAL.o)
    rect(ctx, 10, 14, 8, 6, PAL.O)
    rect(ctx, 40, 14, 8, 6, PAL.O)
    rect(ctx, 22, 16, 5, 5, PAL.w)
    rect(ctx, 32, 16, 5, 5, '#ffd0c8')
    px(ctx, 23, 18, 'k')
    px(ctx, 34, 18, 'k')
    rect(ctx, 24, 24, 12, 3, PAL.y)
    rect(ctx, 22, 4, 18, 6, PAL.b)
    px(ctx, 26, 4, 'r')
    px(ctx, 32, 4, 'r')
    cannon(ctx, 42, 30, 30, 8)
  })
}

function bossMech() {
  return art(108, 80, 44, 74, (ctx) => {
    stamp(ctx, LEG_ONE, 22, 50)
    stamp(ctx, LEG_ONE, 40, 52)
    rect(ctx, 16, 24, 52, 30, PAL.n)
    rect(ctx, 20, 26, 16, 16, PAL.k)
    rect(ctx, 22, 48, 40, 4, PAL.b)
    rect(ctx, 28, 10, 26, 16, PAL.n)
    rect(ctx, 32, 14, 18, 6, PAL.l)
    rect(ctx, 34, 15, 6, 3, PAL.w)
    cannon(ctx, 4, 30, 22, 7)
    cannon(ctx, 60, 26, 30, 8)
    rect(ctx, 36, 2, 4, 10, PAL.x)
    rect(ctx, 50, 0, 4, 12, PAL.y)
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
  sink.register('skill.grenade', icon(`
......nn......
....oooooo....
...oooooooo...
....oooooo....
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
    ring: `
....bbbbbb....
...bb....bb...
...bb....bb...
....bbbbbb....
`,
  }
  for (const [slot, src] of Object.entries(slots)) sink.register(`slot.${slot}`, icon(src))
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
