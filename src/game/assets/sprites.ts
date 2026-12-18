import { capsule, ell, fig, type SpriteSink } from './pixel'

const P = {
  skin: '#f3c6a6',
  skinHi: '#ffe4d0',
  skinLo: '#d39a78',
  hair: '#5a3a2a',
  hairHi: '#7a5340',
  hairLo: '#2c1a12',
  coat: '#3e5c90',
  coatHi: '#8eafd6',
  coatLo: '#243656',
  pants: '#2c3448',
  pantsHi: '#4d5a74',
  pantsLo: '#1a2030',
  boot: '#6d4634',
  bootHi: '#a87858',
  bootLo: '#3a2418',
  metal: '#c5d0dc',
  metalHi: '#f4f7fb',
  metalLo: '#667484',
  brass: '#e6b15a',
  brassHi: '#ffe6a8',
  brassLo: '#8a5a22',
  glow: '#8fd8ff',
  red: '#d24b4b',
  redHi: '#f09090',
  redLo: '#8a2424',
  gold: '#ffd36a',
  green: '#62b04a',
  greenHi: '#b6e08a',
  greenLo: '#2a5424',
  ear: '#8ed26a',
  fur: '#a86b42',
  furHi: '#e0b088',
  furLo: '#5c3a22',
  horn: '#f3e6c4',
  hornHi: '#fff8ea',
  hornLo: '#c4b48a',
  snout: '#c48a62',
  mech: '#9aa6b4',
  mechHi: '#e4ebf2',
  mechLo: '#4e5a68',
  led: '#ff5a52',
  cyan: '#79e4ff',
  purple: '#c9a0ff',
  orange: '#ff9a3c',
  white: '#fff6e4',
}

type Pose = 'idle' | 'run1' | 'run2' | 'jump' | 'fire' | 'kick' | 'hurt' | 'channel' | 'dash' | 'down'

/** On-screen scale for the illustrated launcher, and where the muzzle sits in sprite space. */
export const LAUNCHER = {
  scale: 0.52,
  muzzleX: 206,
  muzzleY: 170,
  crown: 300,
}

function boot(ctx: CanvasRenderingContext2D, x: number, y: number, rot = 0): void {
  ell(ctx, x, y, 18, 12, rot, P.boot, P.bootHi, P.bootLo)
  ell(ctx, x + 6, y + 2, 8, 5, rot, '#c4a06a', '#efe0c0', '#8a6840')
}

function limb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r: number,
  mid: string,
  hi: string,
  lo: string,
): void {
  capsule(ctx, x1, y1, x2, y2, r, mid, hi, lo)
}

function head(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ell(ctx, x - 2, y - 2, 32, 34, 0, P.hair, P.hairHi, P.hairLo)
  ell(ctx, x + 2, y + 6, 24, 28, 0, P.skin, P.skinHi, P.skinLo)
  ell(ctx, x - 22, y + 8, 7, 9, 0.2, P.skinLo, P.skin, '#c48b6c')
  ell(ctx, x - 6, y - 16, 26, 16, -0.15, P.hair, P.hairHi, P.hairLo)
  ell(ctx, x - 20, y - 2, 9, 18, 0.35, P.hairLo, P.hair, '#24140e')
  ell(ctx, x + 16, y - 10, 8, 10, 0.4, P.hair, P.hairHi, P.hairLo)
  ell(ctx, x + 1, y + 2, 27, 10, 0, '#1a2430', '#3a4c60', '#101820')
  ell(ctx, x - 10, y + 2, 10, 8, 0, P.glow, '#f4fdff', '#3a90b0')
  ell(ctx, x + 11, y + 2, 10, 8, 0, P.glow, '#f4fdff', '#3a90b0')
  ell(ctx, x - 13, y, 3.2, 2.2, -0.4, '#fff', '#fff', '#e7f7ff')
  ell(ctx, x + 8, y, 3.2, 2.2, -0.4, '#fff', '#fff', '#e7f7ff')
  ell(ctx, x + 4, y + 24, 16, 8, 0.05, P.red, P.redHi, P.redLo)
}

function coat(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  const g = ctx.createLinearGradient(x - 40, y, x + 30, y + 130)
  g.addColorStop(0, P.coatHi)
  g.addColorStop(0.28, P.coat)
  g.addColorStop(1, P.coatLo)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(x - 48, y + 18)
  ctx.quadraticCurveTo(x - 62, y + 78, x - 36, y + 118)
  ctx.quadraticCurveTo(x - 16, y + 100, x - 4, y + 84)
  ctx.lineTo(x + 8, y + 84)
  ctx.quadraticCurveTo(x + 24, y + 104, x + 52, y + 122)
  ctx.quadraticCurveTo(x + 70, y + 70, x + 50, y + 16)
  ctx.quadraticCurveTo(x + 20, y - 8, x - 10, y + 2)
  ctx.quadraticCurveTo(x - 36, y - 2, x - 48, y + 18)
  ctx.closePath()
  ctx.fill()
  capsule(ctx, x, y + 30, x, y + 76, 3, '#2a4068', '#6e8cb8', '#1a2844')
  ell(ctx, x, y + 40, 3.5, 3.5, 0, P.gold, '#fff1c2', P.brassLo)
  ell(ctx, x, y + 56, 3.5, 3.5, 0, P.gold, '#fff1c2', P.brassLo)
  capsule(ctx, x - 26, y + 84, x + 30, y + 86, 5, P.brass, P.brassHi, P.brassLo)
}

function smallGun(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
  capsule(ctx, x1, y1, x2, y2, 8, P.metal, P.metalHi, P.metalLo)
  ell(ctx, x2, y2, 11, 11, 0, P.brass, P.brassHi, P.brassLo)
  ell(ctx, x2 + 4, y2, 4.5, 4.5, 0, '#24180e', '#4a3424', '#100c08')
}

function cannon(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
  limb(ctx, x1 - 16, y1 + 8, x1 + 8, y1 + 4, 12, P.coat, P.coatHi, P.coatLo)
  capsule(ctx, x1, y1, x2, y2, 20, P.metal, P.metalHi, P.metalLo)
  const ang = Math.atan2(y2 - y1, x2 - x1)
  const len = Math.hypot(x2 - x1, y2 - y1)
  ctx.save()
  ctx.translate(x1, y1)
  ctx.rotate(ang)
  ell(ctx, len * 0.42, -8, 36, 7, 0, 'rgba(255,255,255,0.55)', '#fff', 'rgba(255,255,255,0)')
  capsule(ctx, len * 0.28, -22, len * 0.62, -22, 7, P.metalLo, P.metal, '#3e4854')
  ell(ctx, len * 0.45, -22, 8, 6, 0, P.glow, '#f4fdff', '#3a90b0')
  ctx.restore()
  ell(ctx, x2, y2, 26, 26, ang, P.brass, P.brassHi, P.brassLo)
  ell(ctx, x2 + Math.cos(ang) * 8, y2 + Math.sin(ang) * 8, 12, 12, ang, '#24180e', '#4a3424', '#100c08')
  ell(ctx, x1 + 18, y1 + 2, 8, 8, 0, P.skin, P.skinHi, P.skinLo)
}

function legs(ctx: CanvasRenderingContext2D, pose: Pose, hipX: number, hipY: number): void {
  const draw = (x1: number, y1: number, x2: number, y2: number, rot = 0) => {
    limb(ctx, x1, y1, x2, y2, 16, P.pants, P.pantsHi, P.pantsLo)
    boot(ctx, x2, y2, rot)
  }
  if (pose === 'jump') {
    draw(hipX - 8, hipY, hipX - 36, hipY + 18, -0.6)
    draw(hipX + 16, hipY, hipX + 48, hipY + 10, 0.5)
    return
  }
  if (pose === 'kick') {
    draw(hipX - 6, hipY, hipX - 4, hipY + 104, 0.05)
    limb(ctx, hipX + 10, hipY - 4, hipX + 118, hipY - 6, 16, P.pants, P.pantsHi, P.pantsLo)
    boot(ctx, hipX + 124, hipY - 8, -0.15)
    ell(ctx, hipX + 138, hipY - 16, 10, 6, 0, P.white, '#fff', '#efe7d6')
    return
  }
  if (pose === 'run1') {
    draw(hipX - 4, hipY, hipX - 28, hipY + 86, -0.3)
    draw(hipX + 12, hipY + 4, hipX + 36, hipY + 108, 0.25)
    return
  }
  if (pose === 'run2') {
    draw(hipX + 8, hipY, hipX + 30, hipY + 82, 0.35)
    draw(hipX - 10, hipY + 6, hipX - 24, hipY + 108, -0.1)
    return
  }
  if (pose === 'dash') {
    draw(hipX, hipY, hipX - 34, hipY + 96, -0.45)
    draw(hipX + 14, hipY + 6, hipX - 8, hipY + 108, -0.2)
    return
  }
  draw(hipX - 16, hipY, hipX - 18, hipY + 108)
  draw(hipX + 14, hipY, hipX + 18, hipY + 108)
}

function drawGunner(pose: Pose) {
  return fig(390, 310, 142, 292, (ctx) => {
    if (pose === 'down') {
      limb(ctx, 70, 188, 210, 176, 28, P.coat, P.coatHi, P.coatLo)
      ell(ctx, 214, 168, 26, 24, 0.2, P.skin, P.skinHi, P.skinLo)
      ell(ctx, 206, 158, 22, 10, 0.2, '#1a2430', '#3a4c60', '#101820')
      ell(ctx, 198, 158, 8, 6, 0.2, P.glow, '#f4fdff', '#3a90b0')
      cannon(ctx, 40, 196, 250, 186)
      boot(ctx, 120, 214, 0.4)
      return
    }
    const lean = pose === 'hurt' ? -16 : pose === 'dash' ? 14 : pose === 'fire' ? 5 : 0
    const bob = pose === 'run2' ? 4 : pose === 'jump' ? -18 : 0
    const hipX = 138 + lean
    const hipY = 176 + bob
    legs(ctx, pose, hipX, hipY)
    limb(ctx, hipX - 36, hipY - 20, hipX - 48, hipY + 28, 12, P.coat, P.coatHi, P.coatLo)
    ell(ctx, hipX - 4, hipY - 96, 12, 16, 0, P.skin, P.skinHi, P.skinLo)
    coat(ctx, hipX, hipY - 86)
    head(ctx, hipX - 6, 64 + bob * 0.45 + (pose === 'hurt' ? 8 : 0))
    const recoil = pose === 'fire' ? -14 : pose === 'dash' ? 12 : 0
    const gunY = 128 + bob * 0.35 + (pose === 'channel' ? 12 : 0) + (pose === 'kick' ? -10 : 0)
    cannon(ctx, hipX + 8 + recoil, gunY, 348 + recoil * 0.3, gunY - 6)
  })
}

function goblin(kind: 'spear' | 'gun') {
  return fig(230, 210, 96, 196, (ctx) => {
    limb(ctx, 78, 128, 70, 178, 10, P.greenLo, P.green, '#1e3a16')
    limb(ctx, 112, 128, 120, 178, 10, P.greenLo, P.green, '#1e3a16')
    boot(ctx, 68, 184, -0.1)
    boot(ctx, 122, 184, 0.1)
    ell(ctx, 96, 118, 32, 28, 0, P.green, P.greenHi, P.greenLo)
    capsule(ctx, 76, 126, 116, 128, 5, '#8a5a22', '#e6c07a', '#5a3814')
    limb(ctx, 118, 112, 138, 96, 7, P.green, P.greenHi, P.greenLo)
    ell(ctx, 96, 62, 30, 28, 0, P.green, P.greenHi, P.greenLo)
    ell(ctx, 62, 58, 16, 10, -0.4, P.ear, '#d4f4b0', P.green)
    ell(ctx, 130, 58, 16, 10, 0.4, P.ear, '#d4f4b0', P.green)
    ell(ctx, 84, 58, 8, 9, 0, P.white, '#fff', '#efe7d6')
    ell(ctx, 108, 58, 8, 9, 0, P.white, '#fff', '#efe7d6')
    ell(ctx, 84, 60, 3.5, 4, 0, '#1a120c', '#1a120c', '#1a120c')
    ell(ctx, 108, 60, 3.5, 4, 0, '#1a120c', '#1a120c', '#1a120c')
    ell(ctx, 96, 76, 10, 5, 0, P.red, P.redHi, P.redLo)
    if (kind === 'spear') {
      capsule(ctx, 128, 140, 156, 36, 3.5, '#8a6844', '#e6d2a8', '#5a4030')
      ctx.fillStyle = P.metalHi
      ctx.beginPath()
      ctx.moveTo(156, 12)
      ctx.lineTo(168, 34)
      ctx.lineTo(156, 42)
      ctx.lineTo(144, 34)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.moveTo(156, 18)
      ctx.lineTo(162, 34)
      ctx.lineTo(156, 38)
      ctx.closePath()
      ctx.fill()
    } else {
      smallGun(ctx, 124, 108, 198, 102)
    }
  })
}

function minotaur() {
  return fig(280, 270, 120, 254, (ctx) => {
    limb(ctx, 96, 160, 88, 230, 16, P.furLo, P.fur, '#3a2416')
    limb(ctx, 140, 160, 148, 230, 16, P.furLo, P.fur, '#3a2416')
    boot(ctx, 86, 238)
    boot(ctx, 152, 238)
    ell(ctx, 118, 145, 48, 40, 0, P.fur, P.furHi, P.furLo)
    ell(ctx, 118, 168, 22, 8, 0, P.brass, P.brassHi, P.brassLo)
    ell(ctx, 118, 78, 32, 30, 0, P.fur, P.furHi, P.furLo)
    capsule(ctx, 96, 70, 78, 18, 6, P.horn, P.hornHi, P.hornLo)
    capsule(ctx, 140, 70, 160, 16, 6, P.horn, P.hornHi, P.hornLo)
    ell(ctx, 104, 74, 7, 7, 0, P.white, '#fff', '#efe7d6')
    ell(ctx, 132, 74, 7, 7, 0, '#ffd0c8', '#fff', P.red)
    ell(ctx, 104, 75, 3, 3.5, 0, '#1a120c', '#1a120c', '#1a120c')
    ell(ctx, 132, 75, 3, 3.5, 0, '#6a1010', '#6a1010', '#6a1010')
    ell(ctx, 118, 96, 16, 12, 0, P.snout, '#f0c8a4', '#8a5a3c')
    ell(ctx, 112, 98, 3, 3, 0, '#1a120c', '#1a120c', '#1a120c')
    ell(ctx, 124, 98, 3, 3, 0, '#1a120c', '#1a120c', '#1a120c')
    capsule(ctx, 160, 120, 230, 70, 8, '#9aa4b0', '#eef3f8', '#5c6774')
    ell(ctx, 236, 62, 16, 18, 0.4, P.metal, P.metalHi, P.metalLo)
    capsule(ctx, 168, 150, 214, 168, 5, '#6a5030', '#c4a06a', '#3a2818')
  })
}

function suicide() {
  return fig(180, 160, 86, 148, (ctx) => {
    ell(ctx, 58, 118, 16, 12, 0, P.mechLo, P.mech, '#2a3138')
    ell(ctx, 114, 118, 16, 12, 0, P.mechLo, P.mech, '#2a3138')
    ell(ctx, 86, 78, 48, 40, 0, P.mech, P.mechHi, P.mechLo)
    ell(ctx, 86, 96, 36, 8, 0, '#e6b15a', '#ffe0a0', '#8a6230')
    ell(ctx, 86, 108, 34, 6, 0, '#1c1c1c', '#333', '#111')
    ell(ctx, 86, 62, 16, 12, 0, P.led, '#ffd0c8', '#a02020')
    ell(ctx, 82, 58, 5, 3, 0, P.white, '#fff', '#ffe')
    ell(ctx, 64, 36, 6, 12, 0, P.mechLo, P.mech, '#2a3138')
    ell(ctx, 108, 36, 6, 12, 0, P.mechLo, P.mech, '#2a3138')
  })
}

function sentry() {
  return fig(230, 170, 100, 156, (ctx) => {
    capsule(ctx, 36, 112, 176, 112, 18, P.mechLo, P.mech, '#2a3138')
    ell(ctx, 48, 132, 12, 10, 0, '#2c333b', P.mechLo, '#1a1e24')
    ell(ctx, 100, 134, 12, 10, 0, '#2c333b', P.mechLo, '#1a1e24')
    ell(ctx, 152, 132, 12, 10, 0, '#2c333b', P.mechLo, '#1a1e24')
    ell(ctx, 96, 78, 28, 26, 0, P.mech, P.mechHi, P.mechLo)
    ell(ctx, 96, 76, 16, 10, 0, P.cyan, '#f4fdff', '#2a7a96')
    capsule(ctx, 112, 78, 196, 70, 8, P.mech, P.mechHi, P.mechLo)
    ell(ctx, 202, 68, 8, 8, 0, P.led, '#ffd0c8', '#a02020')
    ell(ctx, 70, 48, 6, 14, 0, P.mechLo, P.mech, '#2a3138')
    ell(ctx, 70, 34, 5, 5, 0, P.gold, '#fff1c2', P.brassLo)
  })
}

function guard() {
  return fig(260, 240, 110, 226, (ctx) => {
    limb(ctx, 90, 150, 82, 204, 13, P.mechLo, P.mech, '#2a3138')
    limb(ctx, 132, 150, 140, 204, 13, P.mechLo, P.mech, '#2a3138')
    boot(ctx, 80, 210)
    boot(ctx, 144, 210)
    ell(ctx, 112, 132, 42, 36, 0, P.mech, P.mechHi, P.mechLo)
    ell(ctx, 112, 154, 24, 8, 0, P.brass, P.brassHi, P.brassLo)
    ell(ctx, 112, 72, 24, 22, 0, P.mechLo, P.mech, '#2a3138')
    ell(ctx, 112, 70, 16, 8, 0, P.led, '#ffd0c8', '#a02020')
    ell(ctx, 108, 68, 5, 3, 0, P.white, '#fff', '#ffe')
    limb(ctx, 70, 118, 48, 150, 10, P.mechLo, P.mech, '#2a3138')
    smallGun(ctx, 146, 124, 228, 116)
  })
}

function bossGoblin() {
  return fig(340, 280, 130, 264, (ctx) => {
    limb(ctx, 100, 168, 92, 236, 16, P.greenLo, P.green, '#1e3a16')
    limb(ctx, 156, 168, 164, 236, 16, P.greenLo, P.green, '#1e3a16')
    boot(ctx, 90, 244)
    boot(ctx, 168, 244)
    ell(ctx, 70, 150, 22, 36, 0.15, P.red, P.redHi, P.redLo)
    ell(ctx, 128, 160, 52, 42, 0, P.green, P.greenHi, P.greenLo)
    ell(ctx, 128, 176, 28, 8, 0, P.brass, P.brassHi, P.brassLo)
    ell(ctx, 128, 78, 36, 34, 0, P.green, P.greenHi, P.greenLo)
    ell(ctx, 86, 74, 18, 12, -0.3, P.ear, '#d4f4b0', P.green)
    ell(ctx, 170, 74, 18, 12, 0.3, P.ear, '#d4f4b0', P.green)
    ell(ctx, 112, 74, 9, 10, 0, P.white, '#fff', '#efe7d6')
    ell(ctx, 144, 74, 9, 10, 0, '#ffd0c8', '#fff', P.red)
    ell(ctx, 112, 76, 4, 5, 0, '#1a120c', '#1a120c', '#1a120c')
    ell(ctx, 144, 76, 4, 5, 0, '#6a1010', '#6a1010', '#6a1010')
    ell(ctx, 128, 98, 14, 6, 0, P.gold, '#fff1c2', P.brassLo)
    ell(ctx, 128, 40, 26, 12, 0, P.gold, '#fff6c4', P.brassLo)
    ell(ctx, 116, 30, 5, 6, 0, P.red, P.redHi, P.redLo)
    ell(ctx, 140, 30, 5, 6, 0, P.red, P.redHi, P.redLo)
    cannon(ctx, 160, 150, 312, 136)
  })
}

function bossMech() {
  return fig(400, 280, 170, 264, (ctx) => {
    limb(ctx, 130, 170, 118, 240, 18, P.mechLo, P.mech, '#22282e')
    limb(ctx, 210, 170, 222, 240, 18, P.mechLo, P.mech, '#22282e')
    ell(ctx, 116, 250, 28, 12, 0, P.mechLo, P.mech, '#22282e')
    ell(ctx, 224, 250, 28, 12, 0, P.mechLo, P.mech, '#22282e')
    ell(ctx, 170, 150, 70, 52, 0, P.mech, P.mechHi, P.mechLo)
    ell(ctx, 170, 176, 36, 10, 0, P.brass, P.brassHi, P.brassLo)
    ell(ctx, 170, 78, 36, 30, 0, P.mechLo, P.mech, '#22282e')
    ell(ctx, 170, 78, 24, 12, 0, P.led, '#ffd0c8', '#a02020')
    ell(ctx, 162, 74, 8, 5, 0, P.white, '#fff', '#ffe')
    cannon(ctx, 40, 132, 118, 124)
    cannon(ctx, 220, 128, 360, 112)
    ell(ctx, 150, 36, 10, 14, 0, P.cyan, '#f4fdff', '#2a7a96')
    ell(ctx, 190, 28, 12, 18, 0, P.gold, '#fff6c4', P.brassLo)
  })
}

function icon(draw: (ctx: CanvasRenderingContext2D) => void) {
  return fig(64, 64, 32, 32, draw, 2)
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

  sink.register(
    'skill.basic',
    icon((ctx) => {
      capsule(ctx, 8, 34, 48, 30, 7, P.metal, P.metalHi, P.metalLo)
      ell(ctx, 52, 29, 8, 8, 0, P.brass, P.brassHi, P.brassLo)
    }),
  )
  sink.register(
    'skill.kick',
    icon((ctx) => {
      capsule(ctx, 10, 40, 30, 28, 7, P.pants, P.pantsHi, P.pantsLo)
      ell(ctx, 40, 24, 14, 12, -0.4, P.boot, P.bootHi, P.bootLo)
    }),
  )
  sink.register(
    'skill.gatling',
    icon((ctx) => {
      capsule(ctx, 8, 22, 46, 22, 4, P.metal, P.metalHi, P.metalLo)
      capsule(ctx, 8, 32, 46, 32, 4, P.metalLo, P.metal, '#3e4854')
      capsule(ctx, 8, 42, 46, 42, 4, P.metal, P.metalHi, P.metalLo)
      ell(ctx, 52, 32, 7, 12, 0, P.brass, P.brassHi, P.brassLo)
    }),
  )
  sink.register(
    'skill.laser',
    icon((ctx) => {
      capsule(ctx, 6, 32, 58, 32, 5, P.glow, '#f4fdff', '#3a90b0')
      ell(ctx, 50, 32, 8, 10, 0, P.white, '#fff', P.glow)
    }),
  )
  sink.register(
    'skill.grenade',
    icon((ctx) => {
      ell(ctx, 32, 36, 16, 16, 0, P.green, P.greenHi, P.greenLo)
      capsule(ctx, 32, 18, 32, 28, 4, P.metal, P.metalHi, P.metalLo)
    }),
  )
  sink.register(
    'skill.flame',
    icon((ctx) => {
      ell(ctx, 22, 40, 12, 10, 0, P.orange, '#ffe0a0', '#c45a18')
      ell(ctx, 36, 30, 14, 16, 0, P.red, P.orange, P.redLo)
      ell(ctx, 46, 22, 8, 10, 0, P.gold, '#fff6c4', P.orange)
    }),
  )
  sink.register(
    'skill.nuke',
    icon((ctx) => {
      capsule(ctx, 32, 14, 32, 50, 8, P.mech, P.mechHi, P.mechLo)
      ell(ctx, 32, 16, 6, 8, 0, P.led, '#ffd0c8', '#a02020')
      capsule(ctx, 16, 36, 48, 36, 3, P.gold, '#fff1c2', P.brassLo)
    }),
  )
  sink.register(
    'skill.orb',
    icon((ctx) => {
      ell(ctx, 32, 32, 18, 18, 0, P.purple, '#f4e8ff', '#6a48a0')
      ell(ctx, 26, 26, 6, 4, -0.4, '#fff', '#fff', '#f4e8ff')
    }),
  )
  sink.register(
    'skill.satellite',
    icon((ctx) => {
      ell(ctx, 32, 14, 10, 6, 0, P.metal, P.metalHi, P.metalLo)
      capsule(ctx, 32, 18, 32, 52, 4, P.gold, '#fff6c4', P.orange)
      ell(ctx, 32, 50, 12, 5, 0, P.orange, P.gold, P.redLo)
    }),
  )
  sink.register(
    'skill.buff',
    icon((ctx) => {
      capsule(ctx, 32, 10, 32, 54, 5, P.gold, '#fff6c4', P.brassLo)
      capsule(ctx, 10, 32, 54, 32, 5, P.gold, '#fff6c4', P.brassLo)
    }),
  )

  const slots: Record<string, (ctx: CanvasRenderingContext2D) => void> = {
    weapon: (ctx) => {
      capsule(ctx, 8, 36, 48, 28, 6, P.metal, P.metalHi, P.metalLo)
      ell(ctx, 52, 26, 8, 8, 0, P.brass, P.brassHi, P.brassLo)
    },
    top: (ctx) => {
      ell(ctx, 32, 34, 18, 20, 0, P.coat, P.coatHi, P.coatLo)
      ell(ctx, 32, 22, 8, 6, 0, P.red, P.redHi, P.redLo)
    },
    bottom: (ctx) => {
      ell(ctx, 32, 24, 16, 10, 0, P.pants, P.pantsHi, P.pantsLo)
      capsule(ctx, 24, 28, 22, 52, 6, P.pants, P.pantsHi, P.pantsLo)
      capsule(ctx, 40, 28, 42, 52, 6, P.pants, P.pantsHi, P.pantsLo)
    },
    shoes: (ctx) => {
      ell(ctx, 20, 40, 12, 10, -0.2, P.boot, P.bootHi, P.bootLo)
      ell(ctx, 44, 40, 12, 10, 0.2, P.boot, P.bootHi, P.bootLo)
    },
    bracelet: (ctx) => {
      ell(ctx, 32, 32, 16, 20, 0, P.brass, P.brassHi, P.brassLo)
      ell(ctx, 32, 32, 7, 7, 0, P.gold, '#fff1c2', P.brass)
    },
    necklace: (ctx) => {
      capsule(ctx, 16, 22, 48, 22, 3, P.gold, '#fff6c4', P.brassLo)
      ell(ctx, 32, 40, 8, 10, 0, P.cyan, '#f4fdff', '#2a7a96')
    },
    ring: (ctx) => {
      ell(ctx, 32, 32, 16, 16, 0, P.gold, '#fff6c4', P.brassLo)
      ell(ctx, 32, 32, 7, 7, 0, '#1a120c', '#3a2a18', '#100c08')
    },
  }
  for (const [slot, draw] of Object.entries(slots)) sink.register(`slot.${slot}`, icon(draw))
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
