import { ENEMIES } from '../data/enemies'
import { assets } from './AssetRegistry'
import { setEnemyLoop } from './cc0'
import type { SpriteAsset } from './pixel'

let pending: Promise<void> | null = null

/** Artist sprites for the heavy weapons and the factory machines. Drawn props stay if a file is missing. */
export function installGearSheets(): Promise<void> {
  pending ??= load().catch((err: unknown) => {
    console.warn('CC0 武器没有换上', err)
  })
  return pending
}

async function load(): Promise<void> {
  assets.ensure()
  const [cannon, shell, rocket, extruder, rail, flamer, smg, core, biped, mech, tank, boss] = await Promise.all([
    tryImage('/assets/weapons-v2/cannon.png'),
    tryImage('/assets/weapons/shell.png'),
    tryImage('/assets/weapons/nuke-rocket.png'),
    tryImage('/assets/weapons-v2/quantum.png'),
    tryImage('/assets/weapons-v2/laser.png'),
    tryImage('/assets/weapons-v2/flame.png'),
    tryImage('/assets/weapons-v2/gatling.png'),
    tryImage('/assets/weapons/core-a.png'),
    tryImage('/assets/enemies/biped.png'),
    tryImage('/assets/enemies/mech.png'),
    tryImage('/assets/enemies/tank.png'),
    tryImage('/assets/enemies/boss-robot.png'),
  ])

  // V2 weapons share a 128x80 canvas; the grip sits inside the rear housing
  // so the launcher's hands disappear behind the weapon body.
  const v2Grip = { ax: 28, ay: 42 }
  if (cannon) assets.register('gear.cannon', grip(cannon, v2Grip))
  if (shell && rocket) assets.register('gear.shell', sideShell(rocket, shell))
  else if (shell) assets.register('gear.shell', center(shell))
  if (rocket && shell) assets.register('gear.missile', fallingMissile(rocket, shell))
  else if (rocket) assets.register('gear.missile', noseDown(rocket))
  if (extruder) assets.register('gear.extruder', grip(extruder, v2Grip))
  if (rail) assets.register('gear.laser', grip(rail, v2Grip))
  if (flamer) assets.register('gear.flame', grip(flamer, v2Grip))
  if (smg) assets.register('gear.gatling', grip(smg, v2Grip))
  if (core) registerStrip('gear.core', core, 36, 36)

  if (biped) registerFoes('enemy.suicide', 'suicide', sliceRow(biped, 80, 64, 7), 104, 18)
  if (tank) registerFoes('enemy.sentry', 'sentry', sliceRow(tank, 128, 64, 4), 112, 36)
  if (mech) registerFoes('enemy.guard', 'mech_guard', sliceRow(mech, 96, 80, 10), 158, 28)
  if (boss) registerFoes('enemy.boss_mech', 'boss_mech', [foe(boss)], 270, 54)
}

function registerFoes(key: string, id: string, frames: Measured[], target: number, radius: number): void {
  frames.forEach((frame, i) => assets.register(`${key}.${i}`, frame))
  assets.register(key, frames[0])
  if (frames.length > 1) setEnemyLoop(key, frames.length)
  const def = ENEMIES[id]
  const body = Math.max(1, frames[0].ay - frames[0].top)
  def.scale = target / body
  def.height = target
  def.radius = radius
}

function sideShell(rocket: HTMLImageElement, flameImg: HTMLImageElement): SpriteAsset {
  const body = rotateCW(rocket)
  const canvas = document.createElement('canvas')
  canvas.width = body.width + 22
  canvas.height = body.height
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(flameImg, 0, 0, 16, 7, 0, (canvas.height - 14) / 2, 28, 14)
  ctx.drawImage(body, 20, 0)
  return { image: canvas, ax: (canvas.width / 2) | 0, ay: (canvas.height / 2) | 0 }
}

function rotateCW(img: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = img.height
  canvas.height = img.width
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  ctx.translate(img.height, 0)
  ctx.rotate(Math.PI / 2)
  ctx.drawImage(img, 0, 0)
  return canvas
}

function fallingMissile(rocket: HTMLImageElement, shell: HTMLImageElement): SpriteAsset {
  const body = flipY(rocket)
  const flameSrc = document.createElement('canvas')
  flameSrc.width = 18
  flameSrc.height = 7
  const fs = flameSrc.getContext('2d')!
  fs.imageSmoothingEnabled = false
  fs.drawImage(shell, 0, 0, 18, 7, 0, 0, 18, 7)
  const flame = document.createElement('canvas')
  flame.width = 22
  flame.height = 28
  const fc = flame.getContext('2d')!
  fc.imageSmoothingEnabled = false
  fc.translate(22, 0)
  fc.rotate(Math.PI / 2)
  fc.scale(28 / 18, 22 / 7)
  fc.drawImage(flameSrc, 0, 0)
  const canvas = document.createElement('canvas')
  canvas.width = 32
  canvas.height = body.height + 24
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(flame, (32 - flame.width) / 2, 0)
  ctx.drawImage(body, 0, 22)
  return { image: canvas, ax: 16, ay: canvas.height - 1 }
}

function noseDown(rocket: HTMLImageElement): SpriteAsset {
  const body = flipY(rocket)
  return { image: body, ax: body.width / 2, ay: body.height - 1 }
}

function flipY(img: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  ctx.translate(0, img.height)
  ctx.scale(1, -1)
  ctx.drawImage(img, 0, 0)
  return canvas
}

function grip(img: HTMLImageElement, anchor?: { ax: number; ay: number }): SpriteAsset {
  const image = paint(img)
  if (anchor) return { image, ax: anchor.ax, ay: anchor.ay }
  const box = bounds(image)
  return { image, ax: box.l, ay: ((box.t + box.b) / 2) | 0 }
}

function center(img: HTMLImageElement): SpriteAsset {
  const image = paint(img)
  const box = bounds(image)
  return { image, ax: ((box.l + box.r) / 2) | 0, ay: ((box.t + box.b) / 2) | 0 }
}

function foe(img: HTMLImageElement): Measured {
  return measure(paint(img))
}

function sliceRow(img: HTMLImageElement, fw: number, fh: number, count: number): Measured[] {
  const frames: Measured[] = []
  for (let i = 0; i < count; i++) {
    const canvas = document.createElement('canvas')
    canvas.width = fw
    canvas.height = fh
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(img, i * fw, 0, fw, fh, 0, 0, fw, fh)
    frames.push(measure(canvas))
  }
  return frames
}

function registerStrip(key: string, img: HTMLImageElement, fw: number, fh: number): void {
  const count = Math.floor(img.width / fw)
  for (let i = 0; i < count; i++) {
    const canvas = document.createElement('canvas')
    canvas.width = fw
    canvas.height = fh
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(img, i * fw, 0, fw, fh, 0, 0, fw, fh)
    const box = bounds(canvas)
    assets.register(`${key}.${i}`, { image: canvas, ax: ((box.l + box.r) / 2) | 0, ay: ((box.t + box.b) / 2) | 0 })
  }
}

interface Measured extends SpriteAsset {
  top: number
}

function measure(image: HTMLCanvasElement): Measured {
  const box = bounds(image)
  const ctx = image.getContext('2d')!
  const { data, width } = ctx.getImageData(0, 0, image.width, image.height)
  const foot: number[] = []
  for (let x = 0; x < width; x++) {
    if (data[(box.b * width + x) * 4 + 3] > 20) foot.push(x)
  }
  const ax = foot.length ? foot[foot.length >> 1] : ((box.l + box.r) / 2) | 0
  return { image, ax, ay: box.b + 1, top: box.t }
}

function bounds(image: HTMLCanvasElement): { l: number; t: number; r: number; b: number } {
  const ctx = image.getContext('2d')!
  const { data, width, height } = ctx.getImageData(0, 0, image.width, image.height)
  let l = width
  let t = height
  let r = 0
  let b = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 24) continue
      if (x < l) l = x
      if (x > r) r = x
      if (y < t) t = y
      if (y > b) b = y
    }
  }
  if (r < l) return { l: 0, t: 0, r: width - 1, b: height - 1 }
  return { l, t, r, b }
}

function paint(img: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(img, 0, 0)
  return canvas
}

function tryImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = url
  })
}
