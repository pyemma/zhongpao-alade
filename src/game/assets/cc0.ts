import { ENEMIES } from '../data/enemies'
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
  const [gunner, goblin] = await Promise.all([loadImage('/assets/gunner.png'), loadImage('/assets/goblin.png')])
  installGunner(gunner)
  installGoblins(goblin)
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
  const loop = LOOPS[base]
  if (!loop || !assets.has(`${loop.key}.0`)) return base
  return `${loop.key}.${Math.floor(time * loop.fps) % loop.n}`
}

const ENEMY_LOOPS = new Map<string, number>()

/** Walk cycle length for a sheet that is not the 8-frame goblin layout. */
export function setEnemyLoop(base: string, count: number): void {
  ENEMY_LOOPS.set(base, count)
}

export function enemyFrame(base: string, time: number, id: number, moving: boolean): string {
  const custom = ENEMY_LOOPS.get(base)
  if (custom) {
    if (!assets.has(`${base}.0`)) return base
    if (!moving || custom < 2) return `${base}.0`
    return `${base}.${Math.floor(time * 8 + id) % custom}`
  }
  if (!assets.has(`${base}.1`)) return base
  if (!moving) return `${base}.0`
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
