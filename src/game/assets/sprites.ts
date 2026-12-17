import { art, box, plate, rect, sprite, type SpriteSink } from './pixel'

const P = {
  skin: '#f3c6a6',
  skin2: '#e0a888',
  hair: '#5a3a2a',
  hair2: '#3a2418',
  coat: '#3e5684',
  coat2: '#2a3c60',
  coat3: '#7f9ac4',
  pants: '#2c3140',
  boot: '#6d4634',
  boot2: '#4a2e22',
  metal: '#d5dde6',
  metal2: '#8e9bab',
  metal3: '#5c6774',
  brass: '#e6a84a',
  brass2: '#a86c22',
  glow: '#8fd8ff',
  goggle: '#1b2633',
  red: '#d24b4b',
  gold: '#ffd36a',
  green: '#6aaa45',
  green2: '#3d7a32',
  green3: '#2a5424',
  ear: '#7dba55',
  fur: '#8d5a34',
  fur2: '#5c3a22',
  horn: '#f0ddb4',
  snout: '#c48a62',
  mech: '#8b97a4',
  mech2: '#55616e',
  mech3: '#3a4450',
  led: '#ff4d45',
  cyan: '#79e4ff',
  purple: '#c9a0ff',
  orange: '#ff9a3c',
  white: '#fff6e4',
}

type Pose = 'idle' | 'run1' | 'run2' | 'jump' | 'fire' | 'kick' | 'hurt' | 'channel' | 'dash' | 'down'

function drawGunner(pose: Pose) {
  return art(92, 66, 28, 58, (ctx) => {
    if (pose === 'down') {
      plate(ctx, 8, 36, 34, 12, P.coat, P.coat3, P.coat2)
      plate(ctx, 40, 34, 14, 10, P.skin, '#f7d3b8', P.skin2)
      plate(ctx, 6, 40, 28, 8, P.metal2, P.metal, P.metal3)
      rect(ctx, 44, 37, 8, 3, P.goggle)
      rect(ctx, 46, 38, 4, 1, P.glow)
      return
    }
    const bob = pose === 'run2' ? 1 : 0
    const fire = pose === 'fire' || pose === 'dash'
    const hurt = pose === 'hurt'
    const lean = hurt ? -4 : pose === 'dash' ? 3 : fire ? 1 : 0
    const y = bob + (pose === 'jump' ? -2 : 0)

    if (pose === 'jump') {
      plate(ctx, 16 + lean, 38 + y, 12, 8, P.pants, '#3a4258', '#1c2230')
      plate(ctx, 14 + lean, 44 + y, 16, 7, P.boot, '#8a6248', P.boot2)
    } else if (pose === 'kick') {
      plate(ctx, 14 + lean, 36 + y, 8, 14, P.pants, '#3a4258', '#1c2230')
      plate(ctx, 12 + lean, 48 + y, 10, 8, P.boot, '#8a6248', P.boot2)
      plate(ctx, 24, 40, 20, 6, P.pants, '#3a4258', '#1c2230')
      plate(ctx, 42, 36, 10, 9, P.boot, '#8a6248', P.boot2)
      rect(ctx, 48, 38, 4, 2, P.white)
    } else if (pose === 'run1') {
      plate(ctx, 12 + lean, 36 + y, 8, 14, P.pants, '#3a4258', '#1c2230')
      plate(ctx, 10 + lean, 48 + y, 10, 8, P.boot, '#8a6248', P.boot2)
      plate(ctx, 26 + lean, 34 + y, 8, 16, P.pants, '#3a4258', '#1c2230')
      plate(ctx, 26 + lean, 48 + y, 10, 8, P.boot, '#8a6248', P.boot2)
    } else if (pose === 'run2') {
      plate(ctx, 24 + lean, 36 + y, 8, 14, P.pants, '#3a4258', '#1c2230')
      plate(ctx, 24 + lean, 48 + y, 10, 8, P.boot, '#8a6248', P.boot2)
      plate(ctx, 14 + lean, 38 + y, 8, 12, P.pants, '#3a4258', '#1c2230')
      plate(ctx, 12 + lean, 48 + y, 10, 8, P.boot, '#8a6248', P.boot2)
    } else {
      plate(ctx, 14 + lean, 36 + y, 9, 14, P.pants, '#3a4258', '#1c2230')
      plate(ctx, 13 + lean, 48 + y, 11, 9, P.boot, '#8a6248', P.boot2)
      rect(ctx, 15 + lean, 50 + y, 3, 2, '#c4a06a')
      plate(ctx, 25 + lean, 36 + y, 9, 14, P.pants, '#3a4258', '#1c2230')
      plate(ctx, 25 + lean, 48 + y, 11, 9, P.boot, '#8a6248', P.boot2)
      rect(ctx, 27 + lean, 50 + y, 3, 2, '#c4a06a')
    }

    plate(ctx, 12 + lean, 22 + y, 24, 18, P.coat, P.coat3, P.coat2)
    rect(ctx, 14 + lean, 24 + y, 4, 12, '#9eb6dc')
    rect(ctx, 22 + lean, 26 + y, 8, 8, '#314872')
    rect(ctx, 12 + lean, 36 + y, 24, 4, P.brass)
    rect(ctx, 21 + lean, 36 + y, 5, 4, P.brass2)
    rect(ctx, 22 + lean, 37 + y, 3, 2, P.gold)
    rect(ctx, 11 + lean, 38 + y, 6, 7, P.coat2)
    rect(ctx, 31 + lean, 38 + y, 6, 7, P.coat)
    rect(ctx, 12 + lean, 42 + y, 4, 3, '#1c2c4c')
    rect(ctx, 32 + lean, 42 + y, 4, 3, '#243656')
    plate(ctx, 4 + lean, 24 + y, 9, 12, P.coat2, P.coat, '#1c2c4c')
    rect(ctx, 5 + lean, 26 + y, 7, 2, P.brass)
    rect(ctx, 6 + lean, 30 + y, 6, 2, P.metal)

    plate(ctx, 16 + lean, 6 + y, 16, 16, P.skin, '#f7d3b8', P.skin2)
    rect(ctx, 15 + lean, 3 + y, 18, 6, P.hair)
    rect(ctx, 14 + lean, 7 + y, 5, 10, P.hair2)
    rect(ctx, 28 + lean, 5 + y, 6, 4, P.hair2)
    rect(ctx, 17 + lean, 11 + y, 14, 5, P.goggle)
    rect(ctx, 18 + lean, 12 + y, 6, 3, P.glow)
    rect(ctx, 25 + lean, 12 + y, 5, 3, '#d7f6ff')
    rect(ctx, 19 + lean, 13 + y, 2, 1, P.white)
    rect(ctx, 26 + lean, 13 + y, 2, 1, P.white)
    rect(ctx, 27 + lean, 17 + y, 3, 2, P.skin2)
    rect(ctx, 17 + lean, 19 + y, 13, 3, P.red)

    plate(ctx, 30 + lean, 24 + y, 8, 7, P.coat, P.coat3, P.coat2)
    rect(ctx, 35 + lean, 26 + y, 4, 4, P.skin)

    const gx = (pose === 'dash' ? 30 : fire ? 28 : 26) + lean
    const gy = 20 + y + (pose === 'channel' ? 3 : pose === 'kick' ? -1 : 0)
    plate(ctx, gx - 4, gy + 2, 10, 9, P.coat2, P.coat, '#1c2c4c')
    plate(ctx, gx + 4, gy, 36, 13, P.metal2, P.metal, P.metal3)
    rect(ctx, gx + 8, gy + 2, 22, 3, '#eef3f8')
    rect(ctx, gx + 10, gy + 7, 16, 3, P.metal3)
    rect(ctx, gx + 14, gy - 4, 10, 4, P.metal)
    rect(ctx, gx + 16, gy - 3, 6, 2, P.glow)
    rect(ctx, gx + 6, gy + 5, 4, 4, '#7aa0c8')
    plate(ctx, gx + 34, gy - 1, 10, 15, P.brass, '#f6d48a', P.brass2)
    rect(ctx, gx + 40, gy + 3, 6, 7, '#1a120c')
    rect(ctx, gx + 41, gy + 5, 3, 3, '#3a2a18')
    if (pose === 'channel') plate(ctx, gx + 6, gy + 11, 26, 5, P.metal3, P.metal2, '#2c343c')
    if (fire) {
      rect(ctx, gx + 46, gy + 3, 8, 2, P.white)
      rect(ctx, gx + 46, gy + 6, 12, 2, P.gold)
      rect(ctx, gx + 52, gy + 4, 6, 4, '#fff6c8')
    }
  })
}

function goblin(kind: 'spear' | 'gun') {
  return art(46, 44, 18, 42, (ctx) => {
    plate(ctx, 8, 26, 8, 10, P.green3, P.green2, '#1e3a16')
    plate(ctx, 18, 26, 8, 10, P.green3, P.green2, '#1e3a16')
    plate(ctx, 8, 34, 8, 6, P.boot2, '#6a4030', '#2a1810')
    plate(ctx, 18, 34, 8, 6, P.boot2, '#6a4030', '#2a1810')
    plate(ctx, 8, 14, 18, 14, P.green, '#8ed26a', P.green2)
    rect(ctx, 10, 16, 4, 8, P.green3)
    rect(ctx, 10, 24, 14, 3, P.brass2)
    plate(ctx, 10, 3, 16, 13, P.green, '#8ed26a', P.green2)
    rect(ctx, 2, 8, 8, 5, P.ear)
    rect(ctx, 26, 8, 8, 5, P.ear)
    rect(ctx, 4, 9, 4, 2, '#b6e89a')
    rect(ctx, 13, 7, 4, 4, P.white)
    rect(ctx, 20, 7, 4, 4, P.white)
    rect(ctx, 14, 8, 2, 2, '#1a120c')
    rect(ctx, 21, 8, 2, 2, '#1a120c')
    rect(ctx, 16, 13, 6, 2, P.red)
    rect(ctx, 15, 12, 2, 1, P.white)
    if (kind === 'spear') {
      rect(ctx, 28, 6, 3, 28, '#6a4a2c')
      rect(ctx, 29, 8, 1, 22, '#c4a06a')
      plate(ctx, 25, 4, 9, 6, P.metal, '#eef3f8', P.metal2)
      rect(ctx, 28, 1, 3, 4, P.metal2)
    } else {
      plate(ctx, 26, 16, 16, 7, P.metal2, P.metal, P.metal3)
      rect(ctx, 38, 17, 6, 5, P.brass)
      rect(ctx, 42, 19, 3, 2, '#1a120c')
      rect(ctx, 28, 18, 8, 2, '#eef3f8')
    }
  })
}

function minotaur() {
  return art(56, 60, 24, 58, (ctx) => {
    plate(ctx, 12, 36, 10, 14, P.fur2, P.fur, '#3a2416')
    plate(ctx, 26, 36, 10, 14, P.fur2, P.fur, '#3a2416')
    plate(ctx, 11, 48, 12, 8, P.boot, '#8a6248', P.boot2)
    plate(ctx, 26, 48, 12, 8, P.boot, '#8a6248', P.boot2)
    plate(ctx, 8, 20, 28, 18, P.fur, '#b88458', P.fur2)
    rect(ctx, 10, 22, 6, 12, P.fur2)
    rect(ctx, 14, 32, 18, 4, P.brass)
    rect(ctx, 20, 33, 4, 2, P.gold)
    plate(ctx, 14, 8, 18, 14, P.fur, '#b88458', P.fur2)
    rect(ctx, 16, 2, 4, 10, P.horn)
    rect(ctx, 28, 2, 4, 10, P.horn)
    rect(ctx, 17, 0, 3, 4, '#fff6e4')
    rect(ctx, 29, 0, 3, 4, '#fff6e4')
    rect(ctx, 18, 12, 4, 4, P.white)
    rect(ctx, 26, 12, 4, 4, '#ffd0c8')
    rect(ctx, 19, 13, 2, 2, '#1a120c')
    rect(ctx, 27, 13, 2, 2, '#6a1010')
    plate(ctx, 18, 17, 12, 6, P.snout, '#e0b08a', '#8a5a3c')
    rect(ctx, 21, 19, 2, 2, '#1a120c')
    rect(ctx, 26, 19, 2, 2, '#1a120c')
    plate(ctx, 34, 22, 8, 10, P.fur2, P.fur, '#3a2416')
    plate(ctx, 38, 8, 12, 20, '#9aa4b0', '#d5dde6', '#5c6774')
    rect(ctx, 42, 4, 4, 6, P.metal)
    rect(ctx, 36, 26, 14, 3, '#6a5030')
  })
}

function suicide() {
  return art(36, 36, 17, 34, (ctx) => {
    plate(ctx, 8, 24, 7, 7, P.mech3, P.mech2, '#22282e')
    plate(ctx, 20, 24, 7, 7, P.mech3, P.mech2, '#22282e')
    plate(ctx, 5, 8, 24, 18, P.mech, '#c5d0dc', P.mech2)
    rect(ctx, 7, 16, 20, 4, '#e6b15a')
    rect(ctx, 7, 20, 20, 3, '#1c1c1c')
    rect(ctx, 12, 10, 10, 5, P.led)
    rect(ctx, 14, 11, 4, 2, P.white)
    rect(ctx, 10, 3, 4, 6, P.mech2)
    rect(ctx, 20, 3, 4, 6, P.mech2)
    rect(ctx, 11, 2, 2, 2, P.cyan)
    rect(ctx, 21, 2, 2, 2, P.led)
  })
}

function sentry() {
  return art(48, 40, 20, 38, (ctx) => {
    plate(ctx, 4, 24, 36, 8, P.mech3, P.mech2, '#22282e')
    rect(ctx, 6, 30, 6, 5, P.mech2)
    rect(ctx, 18, 30, 6, 5, P.mech2)
    rect(ctx, 30, 30, 6, 5, P.mech2)
    plate(ctx, 12, 10, 18, 16, P.mech, '#c5d0dc', P.mech2)
    rect(ctx, 15, 14, 12, 5, P.cyan)
    rect(ctx, 17, 15, 4, 2, P.white)
    plate(ctx, 26, 12, 16, 6, P.mech2, P.mech, P.mech3)
    rect(ctx, 40, 13, 5, 4, P.led)
    rect(ctx, 8, 6, 5, 8, P.mech2)
    rect(ctx, 9, 5, 3, 2, P.gold)
  })
}

function guard() {
  return art(54, 56, 22, 54, (ctx) => {
    plate(ctx, 12, 34, 9, 12, P.mech3, P.mech2, '#22282e')
    plate(ctx, 26, 34, 9, 12, P.mech3, P.mech2, '#22282e')
    plate(ctx, 10, 44, 12, 8, P.mech2, P.mech, P.mech3)
    plate(ctx, 25, 44, 12, 8, P.mech2, P.mech, P.mech3)
    rect(ctx, 11, 48, 10, 2, '#d6b13a')
    rect(ctx, 26, 48, 10, 2, '#d6b13a')
    plate(ctx, 8, 16, 28, 20, P.mech, '#c5d0dc', P.mech2)
    rect(ctx, 12, 18, 6, 12, P.mech3)
    rect(ctx, 14, 30, 18, 4, P.brass)
    plate(ctx, 16, 5, 16, 13, P.mech2, P.mech, P.mech3)
    rect(ctx, 18, 10, 12, 4, P.led)
    rect(ctx, 20, 11, 4, 2, P.white)
    plate(ctx, 2, 18, 8, 12, P.mech3, P.mech2, '#22282e')
    plate(ctx, 34, 16, 10, 12, P.mech3, P.mech2, '#22282e')
    plate(ctx, 38, 20, 14, 6, P.metal2, P.metal, P.metal3)
    rect(ctx, 48, 21, 4, 4, P.led)
  })
}

function bossGoblin() {
  return art(80, 72, 32, 70, (ctx) => {
    plate(ctx, 16, 46, 14, 16, P.green3, P.green2, '#1e3a16')
    plate(ctx, 36, 46, 14, 16, P.green3, P.green2, '#1e3a16')
    plate(ctx, 14, 60, 16, 8, P.boot, '#8a6248', P.boot2)
    plate(ctx, 36, 60, 16, 8, P.boot, '#8a6248', P.boot2)
    plate(ctx, 12, 26, 40, 22, P.green, '#8ed26a', P.green2)
    rect(ctx, 16, 28, 8, 14, P.green3)
    rect(ctx, 18, 42, 28, 5, P.brass)
    rect(ctx, 28, 43, 6, 3, P.gold)
    plate(ctx, 6, 30, 10, 16, P.red, '#f09090', '#8a2424')
    plate(ctx, 22, 8, 24, 18, P.green, '#8ed26a', P.green2)
    rect(ctx, 16, 12, 8, 7, P.ear)
    rect(ctx, 44, 12, 8, 7, P.ear)
    rect(ctx, 26, 14, 5, 5, P.white)
    rect(ctx, 36, 14, 5, 5, '#ffd0c8')
    rect(ctx, 27, 15, 2, 3, '#1a120c')
    rect(ctx, 37, 15, 2, 3, '#6a1010')
    rect(ctx, 28, 22, 12, 3, P.gold)
    plate(ctx, 24, 1, 20, 8, P.gold, '#fff0b0', P.brass2)
    rect(ctx, 28, 0, 4, 3, P.red)
    rect(ctx, 36, 0, 4, 3, P.red)
    plate(ctx, 44, 30, 28, 12, P.metal2, P.metal, P.metal3)
    rect(ctx, 50, 32, 16, 3, '#eef3f8')
    plate(ctx, 68, 28, 10, 16, P.brass, '#f6d48a', P.brass2)
    rect(ctx, 74, 32, 5, 8, '#1a120c')
  })
}

function bossMech() {
  return art(96, 78, 42, 76, (ctx) => {
    plate(ctx, 18, 48, 16, 16, P.mech3, P.mech2, '#22282e')
    plate(ctx, 52, 48, 16, 16, P.mech3, P.mech2, '#22282e')
    plate(ctx, 14, 62, 22, 10, P.mech2, P.mech, P.mech3)
    plate(ctx, 50, 62, 22, 10, P.mech2, P.mech, P.mech3)
    rect(ctx, 16, 68, 18, 3, '#e6b15a')
    rect(ctx, 52, 68, 18, 3, '#e6b15a')
    plate(ctx, 18, 24, 48, 28, P.mech, '#c5d0dc', P.mech2)
    rect(ctx, 24, 28, 12, 16, P.mech3)
    rect(ctx, 26, 44, 34, 5, P.brass)
    rect(ctx, 38, 45, 8, 3, P.gold)
    plate(ctx, 30, 8, 28, 18, P.mech2, P.mech, P.mech3)
    rect(ctx, 34, 14, 20, 6, P.led)
    rect(ctx, 36, 15, 8, 3, P.white)
    rect(ctx, 48, 16, 4, 2, '#ffd0c8')
    plate(ctx, 4, 20, 18, 16, P.mech3, P.mech2, '#22282e')
    plate(ctx, 64, 18, 18, 16, P.mech3, P.mech2, '#22282e')
    plate(ctx, 2, 26, 26, 8, P.metal2, P.metal, P.metal3)
    plate(ctx, 62, 24, 28, 8, P.metal2, P.metal, P.metal3)
    rect(ctx, 0, 27, 6, 6, P.led)
    rect(ctx, 86, 25, 8, 6, P.cyan)
    rect(ctx, 88, 26, 4, 3, P.white)
    rect(ctx, 34, 2, 8, 8, P.cyan)
    rect(ctx, 48, 0, 8, 10, P.gold)
    rect(ctx, 50, 2, 4, 4, P.white)
  })
}

function skillIcon(draw: (ctx: CanvasRenderingContext2D) => void) {
  return sprite(16, 16, 8, 8, draw)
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
    skillIcon((ctx) => {
      box(ctx, 2, 7, 10, 4, P.metal2)
      rect(ctx, 11, 8, 3, 2, P.brass)
      rect(ctx, 13, 6, 2, 2, P.gold)
    }),
  )
  sink.register(
    'skill.kick',
    skillIcon((ctx) => {
      box(ctx, 2, 8, 7, 4, P.pants)
      box(ctx, 8, 6, 5, 5, P.boot)
    }),
  )
  sink.register(
    'skill.gatling',
    skillIcon((ctx) => {
      rect(ctx, 2, 4, 10, 2, P.metal)
      rect(ctx, 2, 7, 10, 2, P.metal2)
      rect(ctx, 2, 10, 10, 2, P.metal)
      rect(ctx, 12, 6, 3, 4, P.brass)
    }),
  )
  sink.register(
    'skill.laser',
    skillIcon((ctx) => {
      rect(ctx, 1, 7, 14, 2, P.glow)
      rect(ctx, 4, 6, 8, 4, '#dff6ff')
      rect(ctx, 12, 5, 3, 6, P.white)
    }),
  )
  sink.register(
    'skill.grenade',
    skillIcon((ctx) => {
      box(ctx, 4, 5, 8, 8, P.green2)
      rect(ctx, 6, 3, 4, 3, P.metal)
      rect(ctx, 7, 7, 2, 2, P.gold)
    }),
  )
  sink.register(
    'skill.flame',
    skillIcon((ctx) => {
      rect(ctx, 2, 8, 5, 4, P.metal2)
      rect(ctx, 6, 6, 4, 4, P.orange)
      rect(ctx, 9, 4, 4, 5, P.red)
      rect(ctx, 11, 7, 3, 3, P.gold)
    }),
  )
  sink.register(
    'skill.nuke',
    skillIcon((ctx) => {
      box(ctx, 5, 6, 6, 7, P.mech2)
      rect(ctx, 7, 3, 2, 4, P.led)
      rect(ctx, 3, 8, 10, 2, P.gold)
    }),
  )
  sink.register(
    'skill.orb',
    skillIcon((ctx) => {
      box(ctx, 4, 4, 8, 8, P.purple)
      rect(ctx, 6, 6, 4, 4, '#f4e8ff')
      rect(ctx, 1, 7, 3, 2, P.glow)
      rect(ctx, 12, 7, 3, 2, P.glow)
    }),
  )
  sink.register(
    'skill.satellite',
    skillIcon((ctx) => {
      rect(ctx, 6, 1, 4, 3, P.metal)
      rect(ctx, 7, 4, 2, 10, P.gold)
      rect(ctx, 4, 12, 8, 2, P.orange)
    }),
  )
  sink.register(
    'skill.buff',
    skillIcon((ctx) => {
      rect(ctx, 7, 2, 2, 12, P.gold)
      rect(ctx, 2, 7, 12, 2, P.gold)
      rect(ctx, 5, 5, 6, 6, P.brass)
    }),
  )

  const slots: Record<string, (ctx: CanvasRenderingContext2D) => void> = {
    weapon: (ctx) => {
      box(ctx, 1, 6, 12, 5, P.metal2)
      rect(ctx, 11, 7, 4, 3, P.brass)
    },
    top: (ctx) => {
      box(ctx, 3, 3, 10, 10, P.coat)
      rect(ctx, 6, 3, 4, 3, P.red)
    },
    bottom: (ctx) => {
      box(ctx, 4, 2, 8, 6, P.pants)
      rect(ctx, 4, 8, 3, 6, P.pants)
      rect(ctx, 9, 8, 3, 6, P.pants)
    },
    shoes: (ctx) => {
      box(ctx, 2, 8, 5, 5, P.boot)
      box(ctx, 9, 8, 5, 5, P.boot)
    },
    bracelet: (ctx) => {
      box(ctx, 4, 3, 8, 10, P.brass)
      rect(ctx, 6, 6, 4, 4, P.gold)
    },
    necklace: (ctx) => {
      rect(ctx, 4, 3, 8, 2, P.gold)
      box(ctx, 6, 6, 4, 6, P.cyan)
    },
    ring: (ctx) => {
      box(ctx, 4, 4, 8, 8, P.gold)
      rect(ctx, 6, 6, 4, 4, '#1a120c')
    },
  }
  for (const [slot, draw] of Object.entries(slots)) {
    sink.register(`slot.${slot}`, skillIcon(draw))
  }
}

export function drawPortrait(ctx: CanvasRenderingContext2D, w: number, h: number, time: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, '#141c30')
  g.addColorStop(0.42, '#2a3c58')
  g.addColorStop(0.7, '#5a6248')
  g.addColorStop(1, '#2a241c')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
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
  ctx.fillStyle = '#3a342c'
  ctx.fillRect(0, ground, w, h - ground)
  ctx.fillStyle = '#4e6240'
  ctx.fillRect(0, ground, w, 3)
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#322c26' : '#443c34'
    ctx.fillRect(i * (w / 5), ground + 8, w / 5 - 1, h - ground - 8)
  }
  const flicker = 0.35 + Math.sin(time / 160) * 0.2
  const lamp = ctx.createRadialGradient(w - 18, ground - 4, 1, w - 18, ground - 4, 28)
  lamp.addColorStop(0, `rgba(255, 196, 110, ${flicker})`)
  lamp.addColorStop(1, 'rgba(255, 196, 110, 0)')
  ctx.fillStyle = lamp
  ctx.fillRect(w - 48, ground - 30, 48, 40)
}
