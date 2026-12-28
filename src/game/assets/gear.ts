import { assets } from './AssetRegistry'
import type { SpriteAsset } from './pixel'

let pending: Promise<void> | null = null

/** Artist sprites for the heavy weapons. Drawn props stay if a file is missing. */
export function installGearSheets(): Promise<void> {
  pending ??= load().catch((err: unknown) => {
    console.warn('CC0 武器没有换上', err)
  })
  return pending
}

async function load(): Promise<void> {
  assets.ensure()
  const [cannon, shell, rocket, extruder, rail, flamer, smg, grenadeGun, core, shellV2, shellStuck, quantumMissile, microMissile, tracer] = await Promise.all([
    tryImage('/assets/weapons-v2/cannon.png?v=2'),
    tryImage('/assets/weapons/shell.png'),
    tryImage('/assets/weapons/nuke-rocket.png'),
    tryImage('/assets/weapons-v2/quantum.png'),
    tryImage('/assets/weapons-v2/laser.png'),
    tryImage('/assets/weapons-v2/flame.png'),
    tryImage('/assets/weapons-v2/gatling.png'),
    tryImage('/assets/weapons-v2/grenade.png'),
    tryImage('/assets/weapons/core-a.png'),
    tryImage('/assets/projectiles-v2/shell.png'),
    tryImage('/assets/projectiles-v2/shell-stuck.png'),
    tryImage('/assets/projectiles-v2/quantum-missile.png'),
    tryImage('/assets/projectiles-v2/micro-missile.png'),
    tryImage('/assets/projectiles-v2/tracer.png'),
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
  if (grenadeGun) assets.register('gear.grenade', grip(grenadeGun, v2Grip))
  if (core) registerStrip('gear.core', core, 36, 36)
  if (shellV2) registerStrip('gear.shell', shellV2, 160, 64)
  if (shellStuck) registerStrip('gear.shellStuck', shellStuck, 160, 96)
  if (quantumMissile) registerStrip('gear.missile', quantumMissile, 96, 224, { ax: 48, ay: 222 })
  if (microMissile) registerStrip('gear.microMissile', microMissile, 160, 64)
  if (tracer) registerStrip('gear.tracer', tracer, 96, 32, { ax: 72, ay: 16 })
  const itemIcons = ['base-bottom', 'base-top', 'base-weapon', 'base-shoes', 'epic-bracelet', 'epic-bottom', 'epic-chest', 'epic-necklace', 'epic-top', 'epic-shoes', 'epic-ring', 'epic-weapon', 'infinity-bottom', 'infinity-bracelet', 'infinity-emblem', 'infinity-necklace', 'infinity-ring', 'infinity-weapon', 'infinity-shoes', 'infinity-top', 'mythic-abyss-walker', 'mythic-executioner-eye', 'mythic-gale-bracer', 'mythic-godfall-cannon', 'mythic-guillotine-ring', 'mythic-immortal-heart', 'mythic-overlord-grip', 'mythic-sky-armor', 'mythic-sky-nen', 'mythic-taotie-blade', 'mythic-tempest-boots', 'mythic-wrath-cross', 'set-bloodrage', 'set-frenzyheart', 'set-holyguard', 'set-judgment', 'set-molten', 'set-quantum', 'set-steel', 'set-tigerstance', 'set-lightorbit', 'base-bracelet', 'base-necklace', 'base-ring', 'base-weapon-berserker', 'base-weapon-nen', 'base-weapon-priest', 'epic-weapon-berserker', 'epic-weapon-nen', 'epic-weapon-priest', 'set-bloodrage-bottom', 'set-bloodrage-top', 'set-bloodrage-weapon', 'set-frenzyheart-bracelet', 'set-frenzyheart-necklace', 'set-frenzyheart-ring', 'set-holyguard-bottom', 'set-holyguard-shoes', 'set-holyguard-top', 'set-judgment-bracelet', 'set-judgment-ring', 'set-judgment-weapon', 'set-lightorbit-bracelet', 'set-lightorbit-necklace', 'set-lightorbit-ring', 'set-molten-ring', 'set-molten-shoes', 'set-molten-top', 'set-quantum-bracelet', 'set-quantum-necklace', 'set-quantum-ring', 'set-steel-bottom', 'set-steel-top', 'set-steel-weapon', 'set-tigerstance-bottom', 'set-tigerstance-top', 'set-tigerstance-weapon', 'mythic-meteor-chain', 'mythic-meteor-boots', 'mythic-meteor-cannon', 'mythic-timewarp-ring', 'mythic-timewarp-bracer', 'mythic-timewarp-cross', 'mythic-crimson-armor', 'mythic-crimson-blade', 'infinity-void-weapon', 'infinity-void-top', 'infinity-void-bottom', 'infinity-void-shoes', 'infinity-void-bracelet', 'infinity-void-necklace', 'infinity-void-ring', 'void-shard', 'base-shoulder', 'epic-shoulder', 'base-belt', 'epic-belt', 'base-sub', 'epic-sub', 'set-epic-nen-shoulder', 'set-epic-nen-top', 'set-epic-nen-bottom', 'set-epic-nen-belt', 'set-epic-nen-shoes', 'set-epic-launcher-shoulder', 'set-epic-launcher-top', 'set-epic-launcher-bottom', 'set-epic-launcher-belt', 'set-epic-launcher-shoes', 'set-epic-priest-shoulder', 'set-epic-priest-top', 'set-epic-priest-bottom', 'set-epic-priest-belt', 'set-epic-priest-shoes', 'set-epic-berserker-shoulder', 'set-epic-berserker-top', 'set-epic-berserker-bottom', 'set-epic-berserker-belt', 'set-epic-berserker-shoes', 'anton-weapon-launcher', 'anton-weapon-berserker', 'anton-weapon-priest', 'anton-weapon-nen', 'anton-greed-shoulder', 'anton-greed-bracelet', 'anton-greed-necklace', 'anton-greed-ring', 'anton-greed-sub', 'abyss-ticket']
  await Promise.all(itemIcons.map(async (name) => {
    const img = await tryImage(`/assets/items-v2/${name}.png${name === 'base-weapon' ? '?v=2' : ''}`)
    if (img) assets.register(`item.${name}`, center(img))
  }))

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

function registerStrip(key: string, img: HTMLImageElement, fw: number, fh: number, anchor?: { ax: number; ay: number }): void {
  const count = Math.floor(img.width / fw)
  for (let i = 0; i < count; i++) {
    const canvas = document.createElement('canvas')
    canvas.width = fw
    canvas.height = fh
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(img, i * fw, 0, fw, fh, 0, 0, fw, fh)
    const box = bounds(canvas)
    assets.register(`${key}.${i}`, { image: canvas, ax: anchor?.ax ?? (((box.l + box.r) / 2) | 0), ay: anchor?.ay ?? (((box.t + box.b) / 2) | 0) })
  }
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

let imageLoadsInFlight = 0
const imageLoadQueue: (() => void)[] = []

function tryImage(url: string): Promise<HTMLImageElement | null> {
  // 图标已超过百张；限制并发，避免低配浏览器/无头验证因同时请求过多
  // 触发 ERR_INSUFFICIENT_RESOURCES，个别图标因此缺失。
  return new Promise((resolve) => {
    const start = () => {
      imageLoadsInFlight++
      const img = new Image()
      const done = (value: HTMLImageElement | null) => {
        imageLoadsInFlight--
        imageLoadQueue.shift()?.()
        resolve(value)
      }
      img.onload = () => done(img)
      img.onerror = () => done(null)
      img.src = url
    }
    if (imageLoadsInFlight < 6) start()
    else imageLoadQueue.push(start)
  })
}
