export class Input {
  down = new Set<string>()
  pressed = new Set<string>()
  released = new Set<string>()
  private pressQ = new Set<string>()
  private relQ = new Set<string>()

  private onDown = (e: KeyboardEvent): void => {
    if (e.repeat) return
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault()
    this.down.add(e.code)
    this.pressQ.add(e.code)
  }

  private onUp = (e: KeyboardEvent): void => {
    this.down.delete(e.code)
    this.relQ.add(e.code)
  }

  private onBlur = (): void => {
    this.down.clear()
  }

  attach(): void {
    window.addEventListener('keydown', this.onDown)
    window.addEventListener('keyup', this.onUp)
    window.addEventListener('blur', this.onBlur)
  }

  detach(): void {
    window.removeEventListener('keydown', this.onDown)
    window.removeEventListener('keyup', this.onUp)
    window.removeEventListener('blur', this.onBlur)
    this.down.clear()
    this.pressQ.clear()
    this.relQ.clear()
  }

  begin(): void {
    this.pressed = this.pressQ
    this.released = this.relQ
    this.pressQ = new Set()
    this.relQ = new Set()
  }

  end(): void {
    this.pressed = new Set()
    this.released = new Set()
  }

  /** Keep this frame's edges for the next frame when simulation skips them. */
  requeue(): void {
    for (const k of this.pressed) this.pressQ.add(k)
    for (const k of this.released) this.relQ.add(k)
  }
}

export interface Binds {
  left: string
  right: string
  up: string
  down: string
  attack: string
  jump: string
  kick: string
  skills: Record<string, string>
  buff: string
  pickup: string
  pause: string
}

export function binds(wasd: boolean): Binds {
  if (!wasd) {
    return {
      left: 'ArrowLeft',
      right: 'ArrowRight',
      up: 'ArrowUp',
      down: 'ArrowDown',
      attack: 'KeyX',
      jump: 'KeyC',
      kick: 'KeyZ',
      skills: {
        gatling: 'KeyA',
        laser: 'KeyS',
        grenade: 'KeyD',
        flame: 'KeyF',
        nuke: 'KeyQ',
        orb: 'KeyW',
        satellite: 'KeyE',
      },
      buff: 'Space',
      pickup: 'KeyG',
      pause: 'Escape',
    }
  }
  return {
    left: 'KeyA',
    right: 'KeyD',
    up: 'KeyW',
    down: 'KeyS',
    attack: 'KeyX',
    jump: 'KeyC',
    kick: 'KeyZ',
    skills: {
      gatling: 'Digit1',
      laser: 'Digit2',
      grenade: 'Digit3',
      flame: 'KeyF',
      nuke: 'KeyQ',
      orb: 'KeyR',
      satellite: 'KeyE',
    },
    buff: 'Space',
    pickup: 'KeyG',
    pause: 'Escape',
  }
}

export function keyLabel(code: string): string {
  const map: Record<string, string> = {
    ArrowLeft: '←',
    ArrowRight: '→',
    ArrowUp: '↑',
    ArrowDown: '↓',
    Space: '空格',
    Escape: 'Esc',
    Digit1: '1',
    Digit2: '2',
    Digit3: '3',
  }
  if (map[code]) return map[code]
  if (code.startsWith('Key')) return code.slice(3)
  if (code.startsWith('Digit')) return code.slice(5)
  return code
}

export function labelFor(id: string, wasd: boolean): string {
  const b = binds(wasd)
  if (id === 'basic') return keyLabel(b.attack)
  if (id === 'kick') return keyLabel(b.kick)
  if (id === 'buff') return keyLabel(b.buff)
  return keyLabel(b.skills[id] ?? '')
}

export const CONTROL_HELP: { name: string; normal: string; wasd: string }[] = [
  { name: '移动', normal: '方向键', wasd: 'W A S D' },
  { name: '冲刺', normal: '双击 ← / →', wasd: '双击 A / D' },
  { name: '普攻连射', normal: 'X', wasd: 'X' },
  { name: '跳跃', normal: 'C', wasd: 'C' },
  { name: '膝撞浮空', normal: 'Z', wasd: 'Z' },
  { name: '格林机枪', normal: 'A', wasd: '1' },
  { name: '蓄电激光炮', normal: '按住 S', wasd: '按住 2' },
  { name: '榴弹发射器', normal: 'D', wasd: '3' },
  { name: '聚焦喷火器', normal: 'F', wasd: 'F' },
  { name: '量子爆弹', normal: 'Q', wasd: 'Q' },
  { name: '压缩量子炮', normal: '按住 W', wasd: '按住 R' },
  { name: '卫星射线', normal: 'E', wasd: 'E' },
  { name: '潜能爆发', normal: '空格', wasd: '空格' },
  { name: '拾取', normal: 'G', wasd: 'G' },
  { name: '暂停', normal: 'Esc', wasd: 'Esc' },
]
