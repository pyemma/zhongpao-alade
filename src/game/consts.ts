export const VIEW_W = 960
export const VIEW_H = 540
export const ROOM_W = 2100
export const ROOM_Z0 = 42
export const ROOM_Z1 = 268
export const GROUND_FAR = 164
export const GROUND_NEAR = 428
export const GRAVITY = 1750
export const SAVE_KEY = 'zhongpao-alade-save-v1'
export const BAG_MAX = 24

export const FONT =
  '"WenQuanYi Micro Hei", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei", "Droid Sans Fallback", sans-serif'

export function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v))
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function rand(a: number, b: number): number {
  return a + Math.random() * (b - a)
}

export function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export function dist2(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx
  const dz = az - bz
  return Math.hypot(dx, dz)
}
