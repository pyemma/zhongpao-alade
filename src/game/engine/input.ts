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

export function binds(wasd: boolean, classId = 'launcher'): Binds {
  if (classId === 'priest') return priestBinds(wasd)
  if (classId === 'berserker') return berserkerBinds(wasd)
  if (classId === 'nen') return nenBinds(wasd)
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
        cannon: 'KeyD',
        flame: 'KeyF',
        nuke: 'KeyQ',
        orb: 'KeyW',
        satellite: 'KeyE',
        grenade: 'KeyR',
        final: 'KeyT',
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
      cannon: 'Digit3',
      flame: 'KeyF',
      nuke: 'KeyQ',
      orb: 'KeyR',
      satellite: 'KeyE',
      grenade: 'Digit4',
      final: 'KeyT',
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

function priestBinds(wasd: boolean): Binds {
  const move = wasd
    ? { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS' }
    : { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' }
  return {
    ...move,
    attack: 'KeyX',
    jump: 'KeyC',
    kick: 'KeyZ',
    skills: wasd
      ? {
          hheal: 'Digit1',
          hguard: 'Digit2',
          hfort: 'Digit3',
          hcross: 'KeyF',
          hpillar: 'KeyQ',
          horb: 'KeyR',
          haura: 'KeyE',
          hswift: 'Digit4',
          hmight: 'KeyB',
          hhonor: 'KeyV',
          hjudge: 'KeyT',
        }
      : {
          hheal: 'KeyA',
          hguard: 'KeyS',
          hfort: 'KeyD',
          hcross: 'KeyF',
          hpillar: 'KeyQ',
          horb: 'KeyW',
          haura: 'KeyE',
          hswift: 'Digit4',
          hmight: 'KeyB',
          hhonor: 'KeyV',
          hjudge: 'KeyT',
        },
    buff: 'Space',
    pickup: 'KeyG',
    pause: 'Escape',
  }
}

function berserkerBinds(wasd: boolean): Binds {
  const move = wasd
    ? { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS' }
    : { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' }
  return {
    ...move,
    attack: 'KeyX',
    jump: 'KeyC',
    kick: 'KeyZ',
    skills: wasd
      ? { bcross:'Digit1', bhand:'Digit2', brage:'Digit3', bblade:'KeyF', bfury:'KeyQ', bblood:'KeyR', bdeath:'KeyE', bcrash:'KeyV', bdoom:'KeyT' }
      : { bcross:'KeyA', bhand:'KeyS', brage:'KeyD', bblade:'KeyF', bfury:'KeyQ', bblood:'KeyW', bdeath:'KeyE', bcrash:'KeyV', bdoom:'KeyT' },
    buff: 'Space',
    pickup: 'KeyG',
    pause: 'Escape',
  }
}

function nenBinds(wasd: boolean): Binds {
  const move = wasd
    ? { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS' }
    : { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' }
  return {
    ...move,
    attack: 'KeyX',
    jump: 'KeyC',
    kick: 'KeyZ',
    skills: wasd
      ? { nlotus:'Digit1', nroar:'Digit2', norbit:'Digit3', nwave:'KeyF', nblade:'KeyQ', nwind:'KeyR', nsky:'KeyE' }
      : { nlotus:'KeyA', nroar:'KeyS', norbit:'KeyD', nwave:'KeyF', nblade:'KeyQ', nwind:'KeyW', nsky:'KeyE' },
    buff: 'Space',
    pickup: 'KeyG',
    pause: 'Escape',
  }
}

export function labelFor(id: string, wasd: boolean): string {
  const b = binds(wasd, id.startsWith('h') ? 'priest' : id.startsWith('n') ? 'nen' : id.startsWith('b') && id !== 'basic' && id !== 'buff' ? 'berserker' : 'launcher')
  if (id === 'basic' || id === 'hbasic' || id === 'bbasic' || id === 'nbasic') return keyLabel(b.attack)
  if (id === 'kick' || id === 'hstrike' || id === 'bmountain' || id === 'ntiger') return keyLabel(b.kick)
  if (id === 'buff' || id === 'hbless' || id === 'bfrenzy' || id === 'nblade') return keyLabel(b.buff)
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
  { name: '反坦克炮', normal: 'D', wasd: '3' },
  { name: '聚焦喷火器', normal: 'F', wasd: 'F' },
  { name: '量子爆弹', normal: 'Q', wasd: 'Q' },
  { name: '压缩量子炮', normal: '按住 W', wasd: '按住 R' },
  { name: '卫星射线', normal: 'E', wasd: 'E' },
  { name: '制胜·最终兵器（三觉）', normal: 'T', wasd: 'T' },
  { name: '潜能爆发', normal: '空格', wasd: '空格' },
  { name: '拾取', normal: 'G', wasd: 'G' },
  { name: '暂停', normal: 'Esc', wasd: 'Esc' },
]

export const PRIEST_HELP: { name: string; normal: string; wasd: string }[] = [
  { name: '移动', normal: '方向键', wasd: 'W A S D' },
  { name: '冲刺', normal: '双击 ← / →', wasd: '双击 A / D' },
  { name: '十字架连击', normal: 'X', wasd: 'X' },
  { name: '跳跃', normal: 'C', wasd: 'C' },
  { name: '圣洁之光', normal: 'Z', wasd: 'Z' },
  { name: '治愈祈祷', normal: 'A', wasd: '1' },
  { name: '圣光守护', normal: 'S', wasd: '2' },
  { name: '守护祝福', normal: 'D', wasd: '3' },
  { name: '神光十字', normal: 'F', wasd: 'F' },
  { name: '圣光烬盾', normal: 'Q', wasd: 'Q' },
  { name: '胜利之矛', normal: 'W', wasd: 'R' },
  { name: '圣光天启（一觉）', normal: 'E', wasd: 'E' },
  { name: '光之复仇', normal: 'R', wasd: '4' },
  { name: '圣洁之翼', normal: 'B', wasd: 'B' },
  { name: '救赎彼岸：惩戒圣枪（二觉）', normal: 'V', wasd: 'V' },
  { name: '天堂赞歌（三觉）', normal: 'T', wasd: 'T' },
  { name: '勇气祝福', normal: '空格', wasd: '空格' },
  { name: '拾取', normal: 'G', wasd: 'G' },
  { name: '暂停', normal: 'Esc', wasd: 'Esc' },
]
export const BERSERKER_HELP: { name: string; normal: string; wasd: string }[] = [
  { name: '移动', normal: '方向键', wasd: 'W A S D' },
  { name: '冲刺', normal: '双击 ← / →', wasd: '双击 A / D' },
  { name: '血气连斩', normal: 'X', wasd: 'X' },
  { name: '跳跃', normal: 'C', wasd: 'C' },
  { name: '崩山击', normal: 'Z', wasd: 'Z' },
  { name: '十字斩', normal: 'A', wasd: '1' },
  { name: '嗜魂之手', normal: 'S', wasd: '2' },
  { name: '怒气爆发', normal: 'D', wasd: '3' },
  { name: '血气之刃', normal: 'F', wasd: 'F' },
  { name: '狂暴之力', normal: 'Q', wasd: 'Q' },
  { name: '嗜血', normal: 'W', wasd: 'R' },
  { name: '死亡抗拒', normal: 'E', wasd: 'E' },
  { name: '崩山裂地斩', normal: 'V', wasd: 'V' },
  { name: '血魔极道：灭世（三觉）', normal: 'T', wasd: 'T' },
  { name: '暴走', normal: '空格', wasd: '空格' },
  { name: '拾取', normal: 'G', wasd: 'G' },
  { name: '暂停', normal: 'Esc', wasd: 'Esc' },
]

export const NEN_HELP: { name: string; normal: string; wasd: string }[] = [
  { name: '移动', normal: '方向键', wasd: 'W A S D' },
  { name: '冲刺', normal: '双击 ← / →', wasd: '双击 A / D' },
  { name: '念气连打', normal: 'X', wasd: 'X' },
  { name: '跳跃', normal: 'C', wasd: 'C' },
  { name: '龙虎拳', normal: 'Z', wasd: 'Z' },
  { name: '念印幻流破', normal: 'A', wasd: '1' },
  { name: '狮子吼（可蓄力）', normal: '按住 S', wasd: '按住 2' },
  { name: '念力环绕', normal: 'D', wasd: '3' },
  { name: '聚念气功波', normal: 'F（蓄力）', wasd: 'F（蓄力）' },
  { name: '光之兵刃', normal: 'Q / 空格', wasd: 'Q / 空格' },
  { name: '风之气息', normal: 'W', wasd: 'R' },
  { name: '念帝旋天破（消耗三花）', normal: 'E', wasd: 'E' },
  { name: '拾取', normal: 'G', wasd: 'G' },
  { name: '暂停', normal: 'Esc', wasd: 'Esc' },
]

export function controlHelp(classId: string): { name: string; normal: string; wasd: string }[] {
  return classId === 'priest' ? PRIEST_HELP : classId === 'berserker' ? BERSERKER_HELP : classId === 'nen' ? NEN_HELP : CONTROL_HELP
}
