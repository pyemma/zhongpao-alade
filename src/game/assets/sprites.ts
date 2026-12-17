import { box, rect, sprite, type SpriteSink } from './pixel'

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
  return sprite(68, 54, 24, 52, (ctx) => {
    if (pose === 'down') {
      box(ctx, 8, 28, 30, 12, P.coat)
      box(ctx, 36, 26, 14, 10, P.skin)
      box(ctx, 6, 34, 20, 6, P.metal2)
      rect(ctx, 40, 29, 8, 3, P.goggle)
      return
    }
    const bob = pose === 'run2' ? 1 : 0
    const fire = pose === 'fire' || pose === 'channel' || pose === 'dash'
    const kick = pose === 'kick'
    const jump = pose === 'jump'
    const hurt = pose === 'hurt'
    const lean = hurt ? -3 : fire ? 1 : 0
    const y = bob

    box(ctx, 7 + lean, 30 + y, 12, 14, P.coat2)
    if (jump) {
      box(ctx, 15 + lean, 36 + y, 10, 8, P.pants)
      box(ctx, 13 + lean, 42 + y, 12, 6, P.boot)
      rect(ctx, 13 + lean, 46 + y, 12, 2, P.boot2)
    } else if (kick) {
      box(ctx, 15 + lean, 34 + y, 7, 12, P.pants)
      box(ctx, 14 + lean, 44 + y, 8, 6, P.boot)
      box(ctx, 26, 38, 18, 6, P.pants)
      box(ctx, 42, 36, 8, 8, P.boot)
      rect(ctx, 42, 42, 8, 2, P.boot2)
    } else if (pose === 'run1') {
      box(ctx, 14 + lean, 33 + y, 7, 14, P.pants)
      box(ctx, 12 + lean, 45 + y, 8, 6, P.boot)
      box(ctx, 24 + lean, 35 + y, 7, 12, P.pants)
      box(ctx, 24 + lean, 45 + y, 8, 6, P.boot)
    } else if (pose === 'run2') {
      box(ctx, 22 + lean, 33 + y, 7, 14, P.pants)
      box(ctx, 22 + lean, 45 + y, 8, 6, P.boot)
      box(ctx, 14 + lean, 36 + y, 7, 10, P.pants)
      box(ctx, 12 + lean, 44 + y, 8, 6, P.boot)
    } else {
      box(ctx, 14 + lean, 34 + y, 8, 12, P.pants)
      box(ctx, 13 + lean, 44 + y, 9, 7, P.boot)
      rect(ctx, 13 + lean, 49 + y, 9, 2, P.boot2)
      box(ctx, 24 + lean, 34 + y, 8, 12, P.pants)
      box(ctx, 24 + lean, 44 + y, 9, 7, P.boot)
      rect(ctx, 24 + lean, 49 + y, 9, 2, P.boot2)
    }

    box(ctx, 12 + lean, 22 + y, 20, 16, P.coat)
    rect(ctx, 13 + lean, 23 + y, 4, 13, P.coat3)
    rect(ctx, 12 + lean, 34 + y, 20, 3, P.brass)
    rect(ctx, 20 + lean, 34 + y, 4, 3, P.brass2)
    box(ctx, 5 + lean, 24 + y, 8, 11, P.coat2)
    rect(ctx, 6 + lean, 26 + y, 6, 2, P.brass)
    rect(ctx, 6 + lean, 30 + y, 6, 2, P.metal)

    box(ctx, 16 + lean, 6 + y, 14, 14, P.skin)
    rect(ctx, 15 + lean, 4 + y, 16, 5, P.hair)
    rect(ctx, 14 + lean, 8 + y, 4, 8, P.hair2)
    rect(ctx, 17 + lean, 11 + y, 12, 4, P.goggle)
    rect(ctx, 18 + lean, 12 + y, 5, 2, P.glow)
    rect(ctx, 25 + lean, 12 + y, 3, 2, P.glow)
    rect(ctx, 26 + lean, 16 + y, 3, 2, P.skin2)
    rect(ctx, 18 + lean, 18 + y, 10, 3, P.red)

    box(ctx, 26 + lean, 24 + y, 8, 6, P.coat)
    rect(ctx, 31 + lean, 26 + y, 4, 4, P.skin)

    const gx = (fire ? 24 : 26) + lean
    const gy = 21 + y + (pose === 'channel' ? 2 : 0)
    box(ctx, gx - 6, gy + 2, 8, 8, P.coat2)
    box(ctx, gx, gy, 28, 11, P.metal2)
    rect(ctx, gx + 2, gy + 2, 18, 3, P.metal)
    rect(ctx, gx + 8, gy + 6, 12, 3, P.metal3)
    rect(ctx, gx + 6, gy + 5, 3, 3, P.glow)
    box(ctx, gx + 24, gy, 8, 11, P.brass)
    rect(ctx, gx + 30, gy + 3, 4, 5, '#1a120c')
    rect(ctx, gx + 22, gy - 3, 6, 3, P.metal)
    if (pose === 'channel') box(ctx, gx + 2, gy + 9, 22, 4, P.metal3)
    if (fire) {
      rect(ctx, gx + 34, gy + 2, 7, 2, P.white)
      rect(ctx, gx + 34, gy + 5, 10, 2, P.brass)
      rect(ctx, gx + 40, gy + 3, 5, 3, P.gold)
    }
  })
}

function goblin(kind: 'spear' | 'gun') {
  return sprite(40, 40, 16, 38, (ctx) => {
    box(ctx, 6, 24, 8, 10, P.green3)
    box(ctx, 16, 24, 8, 10, P.green3)
    box(ctx, 7, 32, 7, 5, P.boot2)
    box(ctx, 16, 32, 7, 5, P.boot2)
    box(ctx, 8, 14, 16, 14, P.green)
    rect(ctx, 9, 15, 4, 10, P.green2)
    rect(ctx, 10, 24, 12, 3, P.brass2)
    box(ctx, 10, 4, 14, 12, P.green)
    rect(ctx, 4, 8, 6, 4, P.ear)
    rect(ctx, 24, 8, 6, 4, P.ear)
    rect(ctx, 13, 8, 3, 3, P.white)
    rect(ctx, 19, 8, 3, 3, P.white)
    rect(ctx, 14, 9, 2, 2, '#1a120c')
    rect(ctx, 20, 9, 2, 2, '#1a120c')
    rect(ctx, 15, 13, 6, 2, P.red)
    if (kind === 'spear') {
      box(ctx, 24, 16, 4, 16, '#8a6a42')
      rect(ctx, 22, 8, 8, 4, P.metal)
      rect(ctx, 24, 4, 4, 5, P.metal2)
    } else {
      box(ctx, 22, 16, 14, 6, P.metal2)
      rect(ctx, 32, 17, 5, 4, P.brass)
      rect(ctx, 24, 18, 6, 2, P.metal)
    }
  })
}

function minotaur() {
  return sprite(48, 56, 22, 54, (ctx) => {
    box(ctx, 12, 34, 9, 14, P.fur2)
    box(ctx, 24, 34, 9, 14, P.fur2)
    box(ctx, 11, 46, 10, 7, P.boot)
    box(ctx, 24, 46, 10, 7, P.boot)
    box(ctx, 10, 20, 24, 18, P.fur)
    rect(ctx, 11, 21, 6, 14, P.fur2)
    rect(ctx, 14, 32, 16, 4, P.brass2)
    box(ctx, 14, 8, 16, 14, P.fur)
    rect(ctx, 16, 4, 4, 8, P.horn)
    rect(ctx, 26, 4, 4, 8, P.horn)
    rect(ctx, 18, 2, 3, 4, P.horn)
    rect(ctx, 27, 2, 3, 4, P.horn)
    rect(ctx, 18, 12, 3, 3, P.white)
    rect(ctx, 25, 12, 3, 3, P.red)
    box(ctx, 20, 16, 8, 6, P.snout)
    rect(ctx, 22, 18, 2, 2, '#1a120c')
    rect(ctx, 26, 18, 2, 2, '#1a120c')
    box(ctx, 30, 22, 8, 8, P.fur2)
    box(ctx, 36, 10, 8, 16, '#9aa4b0')
    rect(ctx, 38, 6, 4, 6, P.metal)
    rect(ctx, 34, 24, 12, 3, '#6a5030')
  })
}

function suicide() {
  return sprite(32, 32, 16, 30, (ctx) => {
    box(ctx, 8, 22, 6, 6, P.mech3)
    box(ctx, 18, 22, 6, 6, P.mech3)
    box(ctx, 6, 8, 20, 16, P.mech)
    rect(ctx, 7, 14, 18, 4, '#d6b13a')
    rect(ctx, 7, 18, 18, 3, '#2a2a2a')
    rect(ctx, 12, 10, 8, 4, P.led)
    rect(ctx, 14, 11, 4, 2, P.white)
    rect(ctx, 10, 4, 4, 5, P.mech2)
    rect(ctx, 18, 4, 4, 5, P.mech2)
  })
}

function sentry() {
  return sprite(40, 36, 18, 34, (ctx) => {
    box(ctx, 4, 22, 30, 8, P.mech3)
    rect(ctx, 6, 28, 6, 4, P.mech2)
    rect(ctx, 16, 28, 6, 4, P.mech2)
    rect(ctx, 26, 28, 6, 4, P.mech2)
    box(ctx, 10, 10, 16, 14, P.mech)
    rect(ctx, 12, 14, 10, 4, P.cyan)
    rect(ctx, 22, 12, 14, 5, P.mech2)
    rect(ctx, 34, 13, 4, 3, P.led)
    rect(ctx, 8, 6, 4, 6, P.mech2)
  })
}

function guard() {
  return sprite(46, 52, 20, 50, (ctx) => {
    box(ctx, 10, 32, 8, 12, P.mech3)
    box(ctx, 22, 32, 8, 12, P.mech3)
    box(ctx, 9, 42, 10, 7, P.mech2)
    box(ctx, 22, 42, 10, 7, P.mech2)
    box(ctx, 8, 16, 24, 18, P.mech)
    rect(ctx, 10, 18, 6, 12, P.mech2)
    rect(ctx, 12, 28, 16, 4, P.brass)
    box(ctx, 14, 6, 14, 12, P.mech2)
    rect(ctx, 16, 10, 10, 3, P.led)
    box(ctx, 4, 16, 6, 10, P.mech3)
    box(ctx, 30, 16, 8, 10, P.mech3)
    box(ctx, 32, 20, 12, 5, P.metal2)
  })
}

function bossGoblin() {
  return sprite(72, 68, 30, 66, (ctx) => {
    box(ctx, 16, 44, 12, 16, P.green3)
    box(ctx, 34, 44, 12, 16, P.green3)
    box(ctx, 14, 58, 14, 7, P.boot)
    box(ctx, 34, 58, 14, 7, P.boot)
    box(ctx, 12, 26, 36, 22, P.green)
    rect(ctx, 14, 28, 8, 16, P.green2)
    rect(ctx, 18, 40, 24, 5, P.brass)
    box(ctx, 8, 30, 8, 18, P.red)
    box(ctx, 20, 8, 22, 18, P.green)
    rect(ctx, 16, 12, 6, 6, P.ear)
    rect(ctx, 40, 12, 6, 6, P.ear)
    rect(ctx, 24, 14, 4, 4, P.white)
    rect(ctx, 34, 14, 4, 4, P.red)
    rect(ctx, 26, 20, 10, 3, P.gold)
    box(ctx, 22, 2, 18, 6, P.gold)
    rect(ctx, 26, 0, 4, 4, P.brass)
    rect(ctx, 34, 0, 4, 4, P.red)
    box(ctx, 40, 30, 26, 12, P.metal2)
    rect(ctx, 46, 32, 14, 4, P.metal)
    box(ctx, 62, 28, 8, 14, P.brass)
    rect(ctx, 68, 32, 4, 6, '#1a120c')
  })
}

function bossMech() {
  return sprite(88, 72, 40, 70, (ctx) => {
    box(ctx, 16, 46, 14, 16, P.mech3)
    box(ctx, 48, 46, 14, 16, P.mech3)
    box(ctx, 14, 60, 18, 8, P.mech2)
    box(ctx, 46, 60, 18, 8, P.mech2)
    rect(ctx, 14, 64, 18, 3, '#d6b13a')
    rect(ctx, 46, 64, 18, 3, '#d6b13a')
    box(ctx, 18, 24, 42, 26, P.mech)
    rect(ctx, 22, 28, 10, 16, P.mech2)
    rect(ctx, 24, 42, 30, 5, P.brass)
    box(ctx, 28, 10, 24, 16, P.mech2)
    rect(ctx, 32, 16, 16, 5, P.led)
    rect(ctx, 34, 17, 6, 3, P.white)
    box(ctx, 6, 20, 16, 14, P.mech3)
    box(ctx, 58, 20, 16, 14, P.mech3)
    box(ctx, 4, 24, 22, 7, P.metal2)
    box(ctx, 58, 24, 24, 7, P.metal2)
    rect(ctx, 2, 25, 6, 5, P.led)
    rect(ctx, 80, 25, 6, 5, P.cyan)
    rect(ctx, 30, 6, 6, 6, P.cyan)
    rect(ctx, 44, 4, 6, 8, P.gold)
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
  g.addColorStop(0, '#243044')
  g.addColorStop(0.55, '#1a2830')
  g.addColorStop(1, '#2a241c')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#132018'
  for (let i = 0; i < 5; i++) {
    const x = 8 + ((i * 18 + time * 0.004) % (w + 10)) - 10
    ctx.fillRect(x, 18 + (i % 2) * 6, 10, h * 0.45)
  }
  ctx.fillStyle = '#3d3428'
  ctx.fillRect(0, h * 0.72, w, h * 0.28)
  ctx.fillStyle = '#4d6a3a'
  ctx.fillRect(0, h * 0.72, w, 3)
  const flicker = 0.45 + Math.sin(time / 160) * 0.25
  ctx.fillStyle = `rgba(255, 186, 90, ${flicker})`
  ctx.fillRect(w - 16, h * 0.62, 3, 6)
}
