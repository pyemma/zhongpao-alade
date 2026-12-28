import { assets } from '../assets/AssetRegistry'
import { bodyKey, rowLen } from '../assets/cc0'
import { applyAssetOverrides } from '../assets/overrides'
import { skillDamageMul } from '../data/progression'
import {
  AMMO_REFINE, BLOOD_AWAKEN, BLOOD_TIDE, FURY_HEART, HEAVY_MASTERY, HOLY_AEGIS,
  JUDGMENT_LIGHT, NEN_AFFINITY, NEN_MASTERY, PIETY, SANHUA, SUPPRESSION, passiveLevelMul, passiveScale, sanhuaStats,
} from '../data/passives'
import { audio } from '../audio/Synth'
import {
  GRAVITY,
  ROOM_W,
  ROOM_Z0,
  ROOM_Z1,
  VIEW_W,
  clamp,
  dist2,
  lerp,
  rand,
} from '../consts'
import { AFFIX_NUM } from '../data/affixes'
import { getDungeon } from '../data/dungeons'
import {
  ABYSS_TICKET_COST,
  CHALLENGE_RIFT_CHANCE,
  CLEAR_EXP,
  CLEAR_GOLD,
  FARMING_RIFT_CHANCE,
  MATERIAL_DROP,
  diffWallet,
  flipCards,
  formatWallet,
  itemDropChance,
  killGoldForEnemy,
  materialScale,
  riftChest,
  routeClearBundle,
  routeName,
  targetProgress,
  type DungeonMode,
  type FarmingRoute,
  type FlipCard,
  type TargetDef,
  type Wallet,
} from '../data/farming'
import { dungeonPools, rollFarmingRoute, rollRoute } from '../data/route'
import { getEnemy } from '../data/enemies'
import { antonWeaponFor, createAntonWeapon, createRandomItem, randomAntonGreed } from '../data/items'
import { getClass } from '../data/classes'
import { BLOOD, HOLY, NEN, SKILLS, TUNE } from '../data/skills'
import { profile } from '../profile'
import type {
  ActionState,
  Actor,
  BeamFx,
  BoomFx,
  Bullet,
  DecalFx,
  Element,
  FloatText,
  Ghost,
  HolyFx,
  Loot,
  Particle,
  Phase,
  RoomDef,
  SpriteFx,
  Warning,
} from '../types'
import { updateEnemyAI, type AiCtx } from './ai'
import { Input, binds, labelFor } from './input'
import { renderGame } from './render'
import { attackPower, elemFactor, nenCastSpeed, nenChargeSpeed, nenHybridBase, priestPower, type Computed } from './stats'

export interface DungeonEntryOptions {
  mode?: DungeonMode
  route?: FarmingRoute
  useTicket?: boolean
}

export interface RewardTargetProgress {
  target: TargetDef
  before: number
  after: number
}

export interface RewardInfo {
  rank: string
  score: number
  gold: number
  bonusGold: number
  exp: number
  items: import('../types').Item[]
  time: number
  maxCombo: number
  kills: number
  dungeonName: string
  diffName: string
  leveled: boolean
  mode: DungeonMode
  route: FarmingRoute | null
  /** 入场快照差分：击杀/裂缝/通关/满包自动分解/翻牌的实际净变化。 */
  materials: Wallet
  flipCards: FlipCard[]
  claimedFlipId: FlipCard['id'] | null
  ticketSpent: number
  guaranteedRift: boolean
  targetProgress: RewardTargetProgress | null
}

export interface SkillHud {
  id: string
  name: string
  key: string
  cd: number
  max: number
}

export interface GameSnap {
  phase: Phase
  paused: boolean
  hp: number
  maxHp: number
  mp: number
  maxMp: number
  combo: number
  roomName: string
  roomIndex: number
  roomCount: number
  dungeonName: string
  diffName: string
  boss: { name: string; hp: number; max: number; brk: number; brkMax: number; broken: number } | null
  enemiesLeft: number
  notice: string
  noticeT: number
  skills: SkillHud[]
  buffT: number
  buffDur: number
  auras: { id: string; name: string; t: number; color: string }[]
  shield: number
  charge: { id: string; ratio: number } | null
  /** 职业被动状态条（三花/热能/压制/血潮/狂怒等），HUD 显示。 */
  passives: { id: string; label: string; stacks: number; max: number; color: string }[]
  lowHp: boolean
  sa: boolean
  portal: boolean
  rift: { state: string; t: number } | null
  nearLoot: boolean
  reward: RewardInfo | null
  fps: number
  debug: boolean
  hint: string
  error: string
}

interface HitSpec {
  coeff?: number
  flat?: number
  element: Element
  skillId: string
  basic?: boolean
  heavy?: boolean
  proc?: boolean
  knock?: number
  launch?: number
  hitstun?: number
  hitstop?: number
  shake?: number
  burn?: number
  shock?: number
  noCrit?: boolean
  /** Ignore super armor and dump a large chunk of break gauge. */
  pierceSa?: boolean
  /** flat 追加伤害也吃安图恩机制护盾/破防窗口（独立结算的魔能爆炸用；
   *  由触发伤害比例派生的 proc 已含护盾折减，不要重复标记）。 */
  antonGate?: boolean
}

const RANK_MULT: Record<string, number> = { C: 1, B: 1.05, A: 1.12, S: 1.22, SS: 1.32, SSS: 1.45 }

export class Game implements AiCtx {
  readonly audio = audio
  /** AiCtx 难度欲望 = 当前难度 luck（0 普通 / 1 困难 / 2 深渊） */
  aggression = 0
  phase: Phase = 'town'
  paused = false
  time = 0
  cam = 0
  shake = 0
  shakeX = 0
  shakeY = 0
  flash = 0
  fade = 0
  theme: 'forest' | 'factory' | 'frost' | 'ember' | 'anton' = 'forest'
  roomIndex = 0
  roomName = ''
  roomCount = 0
  roomTime = 0
  bossRoom = false
  portalOn = false
  dungeonName = ''
  diffName = ''
  actors: Actor[] = []
  bullets: Bullet[] = []
  warnings: Warning[] = []
  loots: Loot[] = []
  particles: Particle[] = []
  texts: FloatText[] = []
  arcs: { points: { x: number; z: number; y: number }[]; life: number; max: number }[] = []
  beams: BeamFx[] = []
  booms: BoomFx[] = []
  holyFx: HolyFx[] = []
  ghosts: Ghost[] = []
  player: Actor
  action: ActionState | null = null
  muzzle = 0
  muzzleColor = '#fff6c8'
  muzzleLen = 12
  /** Visual-only timers. They do not change damage or cooldowns. */
  buffPop = 0
  bbq = 0
  recoilVis = 0
  cannonFlash = 0
  /** Independent orbital beam. The caster is free while this is set. */
  orbital: { t: number; dur: number; shot: number; x: number; z: number } | null = null
  decals: DecalFx[] = []
  spriteFx: SpriteFx[] = []
  cutin = 0
  landT = 0
  dashT = 0
  backstepT = 0
  /** Seconds since the launcher went down, so the death strip plays once. */
  deadT = 0
  buffT = 0
  blessT = 0
  wisdomT = 0
  angelT = 0
  priestZones: { x: number; z: number; t: number; tick: number; coeff: number; radius: number; skillId: string; follow: boolean; burn: number }[] = []
  healT = 0
  guardT = 0
  shield = 0
  shieldCd = 0
  fortT = 0
  swiftT = 0
  mightT = 0
  auraT = 0
  honorT = 0
  frenzyT = 0
  furyT = 0
  comboNext = 0
  comboWindowT = 0
  bloodT = 0
  deathT = 0
  bladeT = 0
  windT = 0
  tigerT = 0
  orbitT = 0
  orbitTick = 0
  domeT = 0
  /** 女气功蓄力中：按住攻击技能键蓄力，松开释放。 */
  nenCharge: { id: string; t: number; tier: number } | null = null
  /** 被动·三花聚顶：当前花朵数（满蓄释放 +1，二觉消耗全部）。 */
  nenFlowers = 0
  /** 被动叠层状态（进地下城/死亡时重置，防跨职业泄漏）。 */
  passive = {
    heat: 0, heatT: 0, heatIcd: 0, ammoIcd: 0,
    suppressId: -1, suppress: 0, suppressT: 0,
    aegisIcd: 0, pietyIcd: 0,
    tide: 0, tideT: 0, fury: 0, furyIcd: 0, furyT: 0,
  }
  /** 神话特效内部冷却（秒），防高频/递归触发。 */
  mythicCd = { overlord: 0, executioner: 0, immortalShield: 0, immortalRevive: 0, tempest: 0, meteor: 0, timewarp: 0, crimson: 0, voidRift: 0, epicLauncher: 0, epicPriest: 0, epicBerserker: 0 }
  /** 风暴神话留下的旋风残影切割区。 */
  tempestZones: { x: number; z: number; t: number; tick: number; amount: number }[] = []
  /** 无限·永恒 7/7「永恒回响」连锁层数（跨房间不清零，进地下城/死亡重置）。 */
  eternalChain = 0
  private eternalIcd: Record<string, number> = {}
  /** 无限·虚空 7/7「虚空领域」：吸附+切割+易伤的持续领域（同时最多一个）。 */
  voidZones: { x: number; z: number; t: number; tick: number; amount: number }[] = []
  /** 深渊裂缝：none 未出现 / available 可进入 / inside 裂缝房内 / done 已结束 */
  /** 安图恩攻坚战状态：复活币、机制计时、护盾目标、属性球、安全区。 */
  antonRevives = 0
  antonMechT = 0
  /** 当前机制房标识（devour/tremor/gate/energy/hatch/matega/heart），供状态牌渲染区分同模型怪 */
  antonMech = ''
  antonPhase = ''
  antonShield = new Set<number>()
  antonVuln = new Map<number, number>()
  antonOrbs: { x: number; z: number; label: string; color: string; kind: string; id: number }[] = []
  antonSafe: { x: number; z: number; r: number } | null = null
  /** 原版机制子状态：子阶段/子计时/循环计数/玛特伽字/锁血段/杂项数据/光阵字阵龟壳圈 */
  antonSub = ''
  antonSubT = 0
  antonCount = 0
  antonWord = ''
  antonWordT = 0
  antonLock = 0.75
  antonData: Record<string, number> = {}
  antonCircles: { x: number; z: number; word: string; label: string }[] = []
  /** 荒古武器魔能：0-100 充能，充满自动释放 12 秒。 */
  magicEnergy = 0
  magicReleaseT = 0
  private magicIcd = 0
  private greedIcd = 0
  riftState: 'none' | 'available' | 'inside' | 'done' = 'none'
  riftRoom = -1
  riftT = 0
  riftX = 1050
  private riftOriginLoots: Loot[] = []
  runMode: DungeonMode = 'challenge'
  runRoute: FarmingRoute | null = null
  private entryWallet: Wallet | null = null
  private entryTarget: TargetDef | null = null
  private entryTargetProgress = 0
  private ticketSpent = 0
  private guaranteedRift = false
  private riftSeen = false
  private killTickets = 0
  computed: Computed
  reward: RewardInfo | null = null
  fps = 60
  debug = false
  error = ''
  notice = ''
  noticeT = 0

  private input = new Input()
  private raf = 0
  private running = false
  private acc = 0
  private last = 0
  private fpsFrames = 0
  private fpsStamp = 0
  private nid = 2
  private cooldowns: Record<string, number> = {}
  private cdMax: Record<string, number> = {}
  dungeonId = ''
  private route: RoomDef[] = []
  private diff = getDungeon('forest').difficulties[0]
  private combo = 0
  private comboTimer = 0
  private maxCombo = 0
  private airUsed = false
  private runHold = false
  private dashDir: 1 | -1 = 1
  private tapL = -10
  private tapR = -10
  private jumpBuf = 0
  private buf = ''
  private bufT = 0
  private hitstop = 0
  private sinceHurt = 10
  private killHaste = 0
  private chainCd = 0
  private cdrText = 0
  private missileQ: number[] = []
  private ultQueued = false
  private session: {
    time: number
    dmgTaken: number
    dmgDealt: number
    maxCombo: number
    kills: number
    gold: number
    exp: number
  } | null = null
  private victoryT = 0
  private victoryStarted = false
  private gateArm = 0
  private onChange: () => void

  constructor(private canvas: HTMLCanvasElement, onChange: () => void) {
    this.onChange = onChange
    this.debug = new URLSearchParams(location.search).has('debug')
    this.computed = profile.stats()
    this.player = this.makePlayer(this.computed)
    assets.ensure()
  }

  start(): void {
    this.input.attach()
    window.addEventListener('pointerdown', () => audio.unlock())
    this.running = true
    this.last = performance.now()
    this.fpsStamp = this.last
    window.__LAUNCHER__ = this
    const loop = (now: number) => {
      if (!this.running) return
      this.frame(now)
      this.raf = requestAnimationFrame(loop)
    }
    this.raf = requestAnimationFrame(loop)
    void applyAssetOverrides(null)
  }

  stop(): void {
    this.running = false
    cancelAnimationFrame(this.raf)
    this.input.detach()
    audio.setCharge(false, 0)
    audio.setFlame(false)
    if (window.__LAUNCHER__ === this) delete window.__LAUNCHER__
  }

  enterDungeon(dungeonId: string, diffId: string, options: DungeonEntryOptions = {}): boolean {
    // 重复点击/重复调用不能重复扣门票或重置正在进行的副本；retry 走内部入口。
    if (this.phase !== 'town') return false
    return this.enterDungeonInternal(dungeonId, diffId, options, false)
  }

  private enterDungeonInternal(
    dungeonId: string,
    diffId: string,
    options: DungeonEntryOptions,
    retrying: boolean,
  ): boolean {
    audio.unlock()
    const dungeon = getDungeon(dungeonId)
    const diff = dungeon.difficulties.find((d) => d.id === diffId) ?? dungeon.difficulties[0]
    const mode: DungeonMode = dungeon.id === 'anton' ? 'challenge' : options.mode ?? 'challenge'
    const route: FarmingRoute | null = mode === 'farming' ? options.route ?? 'materials' : null

    // 入场快照在扣门票之前，结算差分才能如实显示门票净变化与目标进度。
    const entryWallet = profile.wallet()
    const entryTarget = profile.trackedTarget()
    let ticketSpent = 0
    let guaranteedRift = false
    if (dungeon.id !== 'anton' && options.useTicket) {
      // retry 且保证裂缝尚未遇到：沿用已付费保证，不再扣费。
      if (retrying && this.guaranteedRift && !this.riftSeen) {
        guaranteedRift = true
      } else {
        const spent = profile.spendForGuaranteedRift()
        if (spent < 0) {
          profile.notice = `深渊门票不足：保证裂缝需要 ${ABYSS_TICKET_COST} 张，当前 ${profile.abyssTickets} 张`
          profile.touch(false)
          this.onChange()
          return false
        }
        ticketSpent = spent
        guaranteedRift = true
      }
    }

    this.dungeonId = dungeon.id
    this.diff = diff
    this.aggression = diff.luck
    this.runMode = mode
    this.runRoute = route
    this.entryWallet = entryWallet
    this.entryTarget = entryTarget
    this.entryTargetProgress = entryTarget ? targetProgress(entryTarget.cost, entryWallet) : 0
    this.ticketSpent = ticketSpent
    this.guaranteedRift = guaranteedRift
    this.riftSeen = false
    this.killTickets = 0
    this.dungeonName = dungeon.name
    this.diffName = mode === 'farming' && route ? `${diff.name} · 搬砖 · ${routeName(route)}` : diff.name
    this.theme = dungeon.theme
    this.route = mode === 'farming' && route ? rollFarmingRoute(dungeon.id, route) : rollRoute(dungeon.id, diff.id)
    this.roomCount = this.route.length
    this.computed = profile.stats()
    this.player = this.makePlayer(this.computed)
    this.cooldowns = {}
    this.cdMax = {}
    this.combo = 0
    this.maxCombo = 0
    this.buffT = 0
    this.blessT = 0
    this.wisdomT = 0
    this.angelT = 0
    this.priestZones = []
    this.healT = 0
    this.guardT = 0
    this.shield = 0
    this.fortT = 0
    this.swiftT = 0
    this.mightT = 0
    this.auraT = 0
    this.honorT = 0
    this.frenzyT = 0
    this.domeT = 0
    this.furyT = 0
    this.comboNext = 0
    this.comboWindowT = 0
    this.bloodT = 0
    this.deathT = 0
    // Nen persistent toggles must not leak into other classes / next run.
    this.bladeT = 0
    this.windT = 0
    this.tigerT = 0
    this.orbitT = 0
    this.orbitTick = 0
    this.shieldCd = 0
    this.orbital = null
    this.nenCharge = null
    this.nenFlowers = 0
    this.passive = { heat: 0, heatT: 0, heatIcd: 0, ammoIcd: 0, suppressId: -1, suppress: 0, suppressT: 0, aegisIcd: 0, pietyIcd: 0, tide: 0, tideT: 0, fury: 0, furyIcd: 0, furyT: 0 }
    this.mythicCd = { overlord: 0, executioner: 0, immortalShield: 0, immortalRevive: 0, tempest: 0, meteor: 0, timewarp: 0, crimson: 0, voidRift: 0, epicLauncher: 0, epicPriest: 0, epicBerserker: 0 }
    this.tempestZones = []
    this.antonRevives = dungeon.id === 'anton' ? 3 : 0
    this.antonMechT = 0
    this.antonPhase = ''
    this.antonShield = new Set()
    this.antonVuln = new Map()
    this.antonOrbs = []
    this.antonSafe = null
    this.antonSub = ''; this.antonSubT = 0; this.antonCount = 0
    this.antonWord = ''; this.antonWordT = 0; this.antonLock = 0.75
    this.antonData = {}; this.antonCircles = []
    this.magicEnergy = 0
    this.magicReleaseT = 0
    this.magicIcd = 0
    this.greedIcd = 0
    this.eternalChain = 0
    this.eternalIcd = {}
    this.voidZones = []
    this.action = null
    this.buf = ''
    this.bufT = 0
    this.killHaste = 0
    this.dashT = 0
    this.backstepT = 0
    this.paused = false
    this.victoryStarted = false
    this.victoryT = 0
    this.reward = null
    this.session = { time: 0, dmgTaken: 0, dmgDealt: 0, maxCombo: 0, kills: 0, gold: 0, exp: 0 }
    // 深渊裂缝：每局最多1个。门票保证时落在第一房；随机裂缝保留。
    // 搬砖局更短，随机概率低于挑战模式，主动门票是主要来源。
    const riftChance = (mode === 'farming' ? FARMING_RIFT_CHANCE : CHALLENGE_RIFT_CHANCE)[diff.luck] ?? 0.3
    const forceRift = typeof location !== 'undefined' && new URLSearchParams(location.search).get('rift') === '1'
    this.riftState = 'none'
    this.riftT = 0
    this.riftOriginLoots = []
    this.riftRoom = dungeon.id === 'anton'
      ? -1
      : guaranteedRift || forceRift
        ? 0
        : Math.random() < riftChance
          ? Math.floor(Math.random() * Math.max(1, this.route.length - 1))
          : -1
    this.phase = 'dungeon'
    this.enterRoom(0)
    this.say(
      dungeon.id === 'anton'
        ? '安图恩攻坚战：七个机制房，3 枚复活币。黑雾之源打碎三颗属性球，留一颗给吞噬魔吃破防！'
        : guaranteedRift
          ? `深渊门票已生效：清完第一房保证出现深渊裂缝${ticketSpent ? `（消耗 ${ticketSpent} 张）` : '（兑现已保留的保证）'}`
          : mode === 'farming' && route
            ? `搬砖模式 · ${routeName(route)}：3 个高密度战斗房 + Boss，通关翻牌三选一`
            : this.isPriest()
              ? '先开四祝福（勇气/守护/智慧/天使），再用光明之锤、神光十字、正义裁决和胜利之矛以圣光清场。'
              : this.isBerserker()
                ? '先开暴走、狂暴之力和嗜血，崩山击贴脸，怒气爆发解围，血量越低血气唤醒越强。'
                : '路线已重排。红圈落地前走开，先打掉萨满、维修机和狙击',
    )
    this.onChange()
    return true
  }

  returnTown(): void {
    audio.setCharge(false, 0)
    audio.setFlame(false)
    const refundGuarantee = this.guaranteedRift && !this.riftSeen && this.phase !== 'reward'
    this.phase = 'town'
    this.riftState = 'none'
    this.riftRoom = -1
    this.paused = false
    this.action = null
    this.bullets = []
    this.warnings = []
    if (refundGuarantee) {
      profile.restorePendingRift()
    } else if (!this.victoryStarted && this.session && this.session.exp > 0) {
      profile.notice = '提前返回，通关经验未结算'
      profile.touch(false)
    }
    this.guaranteedRift = false
    this.riftSeen = false
    this.session = null
    this.onChange()
  }

  retry(): void {
    if (!this.dungeonId || !this.diff) return
    this.enterDungeonInternal(
      this.dungeonId,
      this.diff.id,
      {
        mode: this.runMode,
        route: this.runRoute ?? undefined,
        // 保证裂缝尚未遇到时沿用已付费保证；已遇到/已通关则不再自动扣门票。
        useTicket: this.guaranteedRift && !this.riftSeen,
      },
      true,
    )
  }

  /** 通关翻牌领取：只能领一次，重复点击/重渲染/返回城镇都不能重复入账。 */
  claimFlipCard(cardId: FlipCard['id']): boolean {
    const reward = this.reward
    if (!reward || reward.claimedFlipId) return false
    const card = reward.flipCards.find((c) => c.id === cardId)
    if (!card) return false
    reward.claimedFlipId = cardId
    profile.addWallet(card.wallet)
    if (card.coreChance > 0 && Math.random() < card.coreChance) {
      profile.addWallet({ cores: 1 })
    }
    this.refreshRewardLedger()
    audio.epic()
    this.onChange()
    return true
  }

  private refreshRewardLedger(): void {
    if (!this.reward || !this.entryWallet) return
    this.reward.materials = diffWallet(profile.wallet(), this.entryWallet)
    if (this.entryTarget) {
      this.reward.targetProgress = {
        target: this.entryTarget,
        before: this.entryTargetProgress,
        after: targetProgress(this.entryTarget.cost, profile.wallet()),
      }
    }
  }

  togglePause(): void {
    if (this.phase !== 'dungeon') return
    this.paused = !this.paused
    if (this.paused) {
      audio.setFlame(false)
      audio.setCharge(false, 0)
    }
    this.onChange()
  }

  debugClear(): void {
    for (const e of [...this.actors]) {
      if (e.team === 'enemy' && !e.dead) this.killEnemy(e)
    }
  }

  poseKey(): string {
    const p = this.player
    const body = bodyKey() === 'berserker' && this.furyT > 0 && assets.has('berserkerDual.idle.0') ? 'berserkerDual' : bodyKey()
    if (!p || p.dead || this.phase === 'dead') {
      const down = `${body}.down`
      const n = rowLen(down)
      if (n > 1) {
        const i = Math.min(n - 1, Math.floor(this.deadT * 12))
        return `${down}.${i}`
      }
      return down
    }
    if (p.hitstun > 0) return `${body}.hurt`
    const a = this.action
    if (body === 'nen' && a?.kind === 'charge') {
      const n = rowLen('nen.channel')
      if (n > 1) return `nen.channel.${Math.min(n - 1, Math.floor(clamp(a.t / 1.5, 0, 0.999) * n))}`
      return 'nen.channel'
    }
    if (a && ['kick','hhammer','hbasic','hjustice','hcross','horb','haura','hhonor','bbasic','bmountain','bcross','bhand','brage','bblade','bcrash','nbasic','nlotus','nroar','nwave','nsky','final','hjudge','bdoom'].includes(a.skillId)) {
      const heavy = (body === 'priest' && ['hhammer','hjustice','hcross','horb','haura','hhonor','hjudge'].includes(a.skillId)) || ((body === 'berserker' || body === 'berserkerDual') && ['bmountain','brage','bcrash','bdoom'].includes(a.skillId)) || (body === 'nen' && ['ntiger','nroar'].includes(a.skillId))
      if (body === 'nen' && a.skillId === 'nbasic') {
        const u = clamp(a.t / Math.max(0.01, a.dur), 0, 0.999)
        const row = this.tigerT > 0 && assets.has('nenTiger.kick.0') ? 'nenTiger.kick' : 'nen.kick'
        const frame = a.step * 2 + (u < 0.42 ? 0 : 1)
        return `${row}.${frame}`
      }
      if (body === 'berserker' || body === 'berserkerDual') {
        const u = clamp(a.t / Math.max(0.01, a.dur), 0, 0.999)
        if (a.skillId === 'bbasic') {
          const ranges = [[0,1],[3,4],[5,6],[6,7]] as const
          const range = ranges[Math.min(3, a.step)]
          return `${body}.kick.${range[Math.min(range.length - 1, Math.floor(u * range.length))]}`
        }
        if (a.skillId === 'bhand') return `${body}.channel.${Math.min(3, Math.floor(u * 4))}`
        if (a.skillId === 'bcross') return `${body}.kick.${[4,5,6,7][Math.min(3, Math.floor(u * 4))]}`
        if (a.skillId === 'bblade') return `${body}.kick.${u < 0.35 ? 4 : u < 0.7 ? 5 : 7}`
      }
      const swing = heavy && assets.has(`${body}.strike.1`) ? `${body}.strike` : `${body}.kick`
      const n = rowLen(swing)
      if (n > 1) {
        const i = Math.min(n - 1, Math.floor((a.t / Math.max(0.01, a.dur)) * n))
        return `${swing}.${i}`
      }
      return swing
    }
    if (this.heavyArm()) {
      if (a?.kind === 'charge') {
        const n = rowLen('player.bareCharge')
        if (n > 1) {
          const cap = a.skillId === 'laser' ? TUNE.laser.charge : TUNE.orb.charge
          const i = Math.min(n - 1, Math.floor((a.t / Math.max(0.01, cap)) * n))
          return `player.bareCharge.${i}`
        }
        return 'player.bare0'
      }
      return 'player.bare'
    }
    if (a && ((body === 'priest' && ['hbless','hfort','hwisdom','hangel'].includes(a.skillId)) || ((body === 'berserker' || body === 'berserkerDual') && ['bfrenzy','bfury','bblood','bdeath'].includes(a.skillId)) || (body === 'nen' && ['nblade','nwind','norbit','ntiger'].includes(a.skillId)))) {
      const n = rowLen(`${body}.channel`)
      if (n > 1) return `${body}.channel.${Math.min(n - 1, Math.floor((a.t / Math.max(0.01, a.dur)) * n))}`
      return `${body}.channel`
    }
    if (body === 'nen' && a?.skillId === 'nwave') {
      const n = rowLen('nen.channel')
      if (n > 1) return `nen.channel.${Math.min(n - 1, Math.floor((a.t / Math.max(0.01, a.dur)) * n))}`
      return 'nen.channel'
    }
    if (a?.kind === 'charge' || a?.skillId === 'satellite') {
      const n = rowLen('player.channel')
      if (n > 1) {
        const i = Math.min(n - 1, Math.floor((a.t / Math.max(0.01, a.dur)) * n))
        return `player.channel.${i}`
      }
      return 'player.channel'
    }
    if (a?.skillId === 'cannon' || a?.skillId === 'flame' || a?.skillId === 'gatling') return 'player.fire'
    if (a && (a.kind === 'basic' || a.kind === 'air' || a.kind === 'dashshot' || this.muzzle > 0.01)) return body === 'player' ? 'player.fire' : `${body}.kick`
    if (p.y > 6) {
      if (p.vy > 40 && assets.has(`${body}.jump.0`)) return `${body}.jump`
      if (assets.has(`${body}.fall.0`)) return `${body}.fall`
      return `${body}.jump`
    }
    if (this.dashT > 0) return `${body}.dash`
    if (Math.abs(p.vx) > 40) return Math.floor(this.time * 10) % 2 === 0 ? `${body}.run1` : `${body}.run2`
    return `${body}.idle`
  }

  /** Heavy weapons replace the baked-in pistol for the whole pose. */
  private heavyArm(): boolean {
    if (this.cannonFlash > 0) return true
    const id = this.action?.skillId
    return id === 'gatling' || id === 'flame' || id === 'cannon' || id === 'laser' || id === 'orb' || id === 'grenade'
  }

  playerSuper(): boolean {
    if (!this.player || this.player.hp <= 0) return false
    if (this.action?.superArmor) return true
    if (this.player.saTimer > 0) return true
    if (this.computed.mods.affixes.has('low_hp_sa') && this.player.hp < this.player.maxHp * AFFIX_NUM.lowHp) return true
    if (this.deathT > 0 || this.domeT > 0) return true
    return false
  }

  isPriest(): boolean {
    return profile.classId === 'priest'
  }

  isBerserker(): boolean {
    return profile.classId === 'berserker'
  }

  isNen(): boolean {
    return profile.classId === 'nen'
  }

  /** 被动数值倍率：角色等级缩放 × 该被动加点等级倍率（Lv.1 = 历史效果）。 */
  private pScale(passiveId: string): number {
    return passiveScale(profile.level) * passiveLevelMul(profile.passiveLevel(passiveId))
  }

  /** HUD 被动状态条：只显示当前职业且有层数/花朵的被动。 */
  private passiveChips(): GameSnap['passives'] {
    const out: GameSnap['passives'] = []
    if (this.isNen()) out.push({ id: 'sanhua', label: '三花聚顶', stacks: this.nenFlowers, max: SANHUA.maxFlowers, color: '#ffb7d5' })
    if (this.computed.mods.infinity) out.push({ id: 'eternal', label: '永恒连锁', stacks: this.eternalChain, max: 10, color: '#7dffd4' })
    if (this.voidZones.length) out.push({ id: 'void-domain', label: '虚空领域', stacks: 1, max: 1, color: '#c99aff' })
    if (this.computed.mods.affixes.has('anton_magic')) out.push({ id: 'anton-magic', label: this.magicReleaseT > 0 ? '魔能释放' : '魔能', stacks: this.magicReleaseT > 0 ? 100 : Math.floor(this.magicEnergy), max: 100, color: '#ff7a3a' })
    if (this.dungeonId === 'anton') out.push({ id: 'anton-revive', label: '复活币', stacks: this.antonRevives, max: 3, color: '#ffd56a' })
    if (profile.classId === 'launcher') {
      if (this.passive.heat > 0) out.push({ id: 'heat', label: '热能', stacks: this.passive.heat, max: HEAVY_MASTERY.maxStacks, color: '#ffb15a' })
      if (this.passive.suppress > 0) out.push({ id: 'suppress', label: '压制', stacks: this.passive.suppress, max: SUPPRESSION.maxStacks, color: '#ffd36a' })
    }
    if (this.isBerserker()) {
      if (this.passive.tide > 0) out.push({ id: 'tide', label: '血潮', stacks: this.passive.tide, max: BLOOD_TIDE.maxStacks, color: '#ff4d6a' })
      if (this.passive.furyT > 0) out.push({ id: 'fury', label: '狂怒点燃', stacks: FURY_HEART.maxStacks, max: FURY_HEART.maxStacks, color: '#ff7a3a' })
      else if (this.passive.fury > 0) out.push({ id: 'fury', label: '狂怒', stacks: this.passive.fury, max: FURY_HEART.maxStacks, color: '#ff7a3a' })
    }
    return out
  }

  /** 女气功开关增益开启数量（念气亲和）。 */
  private nenToggleCount(): number {
    return (this.bladeT > 0 ? 1 : 0) + (this.windT > 0 ? 1 : 0) + (this.tigerT > 0 ? 1 : 0) + (this.orbitT > 0 ? 1 : 0)
  }

  getSnap(): GameSnap {
    const p = this.player
    const wasd = profile.settings.wasd
    const boss = this.actors.find((a) => a.boss && !a.dead)
    const charge =
      this.action?.kind === 'charge'
        ? {
            id: this.action.skillId,
            ratio: clamp(this.action.t / (this.isNen() ? 1.5 : this.action.skillId === 'laser' ? TUNE.laser.charge : TUNE.orb.charge), 0, 1),
          }
        : null
    return {
      phase: this.phase,
      paused: this.paused,
      hp: p?.hp ?? 0,
      maxHp: p?.maxHp ?? 1,
      mp: p?.mp ?? 0,
      maxMp: p?.maxMp ?? 1,
      combo: this.combo,
      roomName: this.roomName,
      roomIndex: this.roomIndex,
      roomCount: this.roomCount,
      dungeonName: this.dungeonName,
      diffName: this.diffName,
      boss: boss
        ? { name: boss.name, hp: boss.hp, max: boss.maxHp, brk: boss.breakGauge, brkMax: boss.breakMax, broken: boss.broken }
        : null,
      enemiesLeft: this.actors.filter((a) => a.team === 'enemy' && !a.dead).length,
      notice: this.noticeT > 0 ? this.notice : '',
      noticeT: this.noticeT,
      skills: getClass(profile.classId).skillIds.map((id) => ({
        id,
        name: SKILLS[id].name,
        key: labelFor(id, wasd),
        cd: this.cooldowns[id] ?? 0,
        max: this.cdMax[id] ?? SKILLS[id].cd,
      })),
      buffT: this.buffT,
      buffDur: TUNE.buff.dur,
      auras: this.holyAuras(),
      shield: this.shield,
      charge,
      passives: this.passiveChips(),
      lowHp: !!p && p.hp < p.maxHp * AFFIX_NUM.lowHp,
      sa: this.playerSuper(),
      portal: this.portalOn,
      rift: this.riftState === 'none' || this.riftState === 'done' ? null : { state: this.riftState, t: Math.max(0, this.riftT) },
      nearLoot: !!p && this.loots.some((l) => dist2(l.x, l.z, p.x, p.z) < 78),
      reward: this.reward,
      fps: this.fps,
      debug: this.debug,
      hint:
        this.phase === 'dungeon' && this.roomIndex === 0 && this.roomTime < 7
          ? this.isPriest()
            ? '空格勇气祝福，A 守护祝福，S 智慧祝福，D 天使祝福，F 神光十字延长祝福'
            : this.isNen()
              ? '空格光之兵刃，W 风之气息，Z 龙虎拳突进，D 念力环绕，S 狮子吼解围，F 聚念气功波收尾'
              : this.isBerserker()
              ? '空格暴走，Q 狂暴之力双刀，Z 崩山击贴脸，D 怒气爆发解围，V 崩山裂地斩收尾'
              : '跳跃躲开地面红圈，上下走位躲开弹幕'
          : '',
      error: this.error,
    }
  }

  /** 受击被动：圣光庇护 / 狂怒之心。护盾全额吸收也算受击，同样触发。 */
  private onPlayerHitPassives(): void {
    const p = this.player
    // 被动·圣光庇护：受击概率护盾+治疗。
    if (this.isPriest() && p.hp > 0 && this.passive.aegisIcd <= 0 && Math.random() < HOLY_AEGIS.chance * this.pScale('p_holy_aegis')) {
      this.passive.aegisIcd = HOLY_AEGIS.icd
      this.shield = Math.max(this.shield, Math.round(p.maxHp * HOLY_AEGIS.shieldRatio * this.pScale('p_holy_aegis')))
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * HOLY_AEGIS.healRatio * this.pScale('p_holy_aegis'))
      this.floatText(p.x, p.z, p.y + 88, '圣光庇护', '#fff3bf', 16)
      this.stamp('ring', p.x, p.z, p.y + 48, 0.55, 1.1, true, 1)
    }
    // 被动·狂怒之心：受击积攒，积满自动点燃。
    if (this.isBerserker() && p.hp > 0 && this.passive.furyT <= 0 && this.passive.furyIcd <= 0) {
      this.passive.furyIcd = FURY_HEART.icd
      this.passive.fury = Math.min(FURY_HEART.maxStacks, this.passive.fury + 1)
      if (this.passive.fury >= FURY_HEART.maxStacks) {
        this.passive.fury = 0
        this.passive.furyT = FURY_HEART.dur
        this.floatText(p.x, p.z, p.y + 92, '狂怒点燃！', '#ff7a3a', 18)
        this.stamp('blood-cross-v', p.x, p.z, p.y + 70, 0.5, 1.3, true, 1)
        audio.buff()
      }
    }
  }

  hurtPlayer(amount: number, fromX: number, trueDamage = false): void {
    const p = this.player
    // 通关结算已触发后不再受伤：残留红圈/机制爆炸不能把胜利打成死亡屏。
    if (!p || p.dead || p.invuln > 0 || this.phase !== 'dungeon' || this.victoryStarted) return
    const defense = this.computed.stats.defense + (this.isPriest() && this.fortT > 0 ? HOLY.guardian.defense : 0)
    let dmg = trueDamage ? amount : amount * (100 / (100 + defense))
    if (this.isPriest() && this.fortT > 0) dmg *= 1 - HOLY.guardian.dr
    if (this.computed.mods.affixes.has('low_hp_sa') && p.hp < p.maxHp * AFFIX_NUM.lowHp) dmg *= 1 - AFFIX_NUM.lowDr
    if (this.deathT > 0) dmg *= 0.55
    let dealt = Math.max(1, Math.round(dmg))
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, dealt)
      this.shield -= absorbed
      dealt -= absorbed
      this.floatText(p.x, p.z, p.y + 72, `${this.isBerserker() ? '血盾' : '守护'} ${absorbed}`, '#9ad7ff', 13)
      if (dealt <= 0) {
        this.onPlayerHitPassives()
        p.flash = 0.06
        p.invuln = 0.18
        this.sinceHurt = 0
        audio.hit()
        return
      }
    }
    p.hp -= dealt
    if (this.session) this.session.dmgTaken += dealt
    // 神话·不朽：重击触发不朽护盾（12 秒内冷）；致命伤免死一次（60 秒内冷）。
    if (this.computed.mods.affixes.has('mythic_immortal')) {
      if (p.hp > 0 && dealt > p.maxHp * 0.05 && this.mythicCd.immortalShield <= 0) {
        this.mythicCd.immortalShield = 12
        this.shield = Math.max(this.shield, Math.round(p.maxHp * 0.12))
        this.floatText(p.x, p.z, p.y + 86, '不朽护盾', '#ffe9a8', 16)
        this.stamp('ring', p.x, p.z, p.y + 48, 0.55, 1.1, true, 1)
      }
      if (p.hp <= 0 && this.mythicCd.immortalRevive <= 0) {
        this.mythicCd.immortalRevive = 60
        p.hp = Math.round(p.maxHp * 0.4)
        this.shield = Math.max(this.shield, Math.round(p.maxHp * 0.2))
        p.invuln = Math.max(p.invuln, 1.5)
        this.flash = Math.max(this.flash, 0.55)
        this.floatText(p.x, p.z, p.y + 96, '不朽重生', '#ffe9a8', 20)
        this.stamp('nen-pillar', p.x, p.z, p.y + 150, 0.8, 1.9, true, 1)
        this.stamp('ring', p.x, p.z, p.y + 48, 0.7, 1.6, true, 1)
        audio.explosion(true)
      }
    }
    this.onPlayerHitPassives()
    if (this.computed.mods.affixes.has('thorns')) {
      let best: Actor | null = null
      let bd = 1e9
      for (const o of this.actors) {
        if (o.dead) continue
        const d = dist2(o.x, o.z, p.x, p.z)
        if (d < bd) { bd = d; best = o }
      }
      if (best) this.hurtEnemy(best, { flat: Math.max(1, dealt * AFFIX_NUM.thorns), element: 'phys', skillId: 'thorns', proc: false, noCrit: true })
    }
    if (this.computed.mods.affixes.has('holy_shield') && this.shieldCd <= 0 && p.hp > 0) {
      this.shieldCd = 8
      this.shield = Math.max(this.shield, Math.round(p.maxHp * AFFIX_NUM.holyShield))
      this.guardT = Math.max(this.guardT, 4)
      this.floatText(p.x, p.z, p.y + 84, '圣光护佑', '#fff3bf', 14)
    }
    p.flash = 0.1
    this.sinceHurt = 0
    this.floatText(p.x, p.z, p.y + 58, `${dealt}`, '#ff6a6a', 15)
    const sa = this.playerSuper()
    if (!sa) {
      p.hitstun = 0.24
      p.vx = Math.sign(p.x - fromX || p.facing) * 170
      this.action = null
      this.nenCharge = null
      audio.setCharge(false, 0)
      audio.setFlame(false)
    }
    p.invuln = sa ? 0.28 : 0.58
    this.addShake(0.3)
    this.flash = Math.max(this.flash, 0.24)
    audio.hurt()
    if (p.hp <= 0 && this.dungeonId === 'anton' && this.antonRevives > 0) {
      // 安图恩团本复活币：原地复活 50% 生命 + 无敌，机制继续。
      this.antonRevives--
      p.hp = Math.round(p.maxHp * 0.5)
      p.mp = Math.min(p.maxMp, p.mp + p.maxMp * 0.5)
      p.invuln = 2
      p.hitstun = 0
      this.action = null
      this.nenCharge = null
      this.flash = Math.max(this.flash, 0.6)
      this.floatText(p.x, p.z, p.y + 100, `复活币！剩余 ${this.antonRevives}`, '#ffd56a', 20)
      this.stamp('nen-pillar', p.x, p.z, p.y + 150, 0.8, 1.9, true, 1)
      this.say(`复活币生效，剩余 ${this.antonRevives} 枚`)
      audio.explosion(true)
    }
    if (p.hp <= 0) {
      p.hp = 0
      p.dead = true
      this.bladeT = 0; this.windT = 0; this.orbitT = 0; this.tigerT = 0; this.nenCharge = null; this.nenFlowers = 0; this.eternalChain = 0; this.eternalIcd = {}; this.voidZones = []
      this.passive = { heat: 0, heatT: 0, heatIcd: 0, ammoIcd: 0, suppressId: -1, suppress: 0, suppressT: 0, aegisIcd: 0, pietyIcd: 0, tide: 0, tideT: 0, fury: 0, furyIcd: 0, furyT: 0 }
      this.phase = 'dead'
      this.action = null
      audio.setFlame(false)
      audio.setCharge(false, 0)
      audio.die()
      this.onChange()
    }
  }

  spawn(id: string, x: number, z: number): void {
    this.spawnEnemy(id, x, z)
  }

  shoot(e: Actor, speed: number, zJitter: number): void {
    const p = this.player
    const dx = p.x - e.x
    const dz = p.z - e.z
    const d = Math.hypot(dx, dz) || 1
    this.bullets.push(
      this.makeBullet({
        team: 'enemy',
        kind: 'enemy',
        x: e.x + (dx / d) * (e.radius + 4),
        z: e.z,
        y: 26,
        vx: (dx / d) * speed,
        vz: (dz / d) * speed + rand(-zJitter, zJitter),
        life: 2.4,
        flat: e.atk,
        radius: 8,
        element: e.defId.startsWith('ember_') || e.defId === 'boss_ember' ? 'fire' : e.defId === 'arc_drone' ? 'elec' : 'phys',
        skillId: `enemy:${e.defId}`,
        proc: false,
      }),
    )
  }

  warn(w: Omit<Warning, 't' | 'fired'>): void {
    // 不拷贝对象：onFire 闭包引用的是调用方手里的 w，跟随型红圈靠
    // updateWarnings 改 w.x/w.z 移动，拷贝会让伤害落在初始位置而非红圈处。
    const warning = w as Warning
    warning.t = 0
    warning.fired = false
    this.warnings.push(warning)
    audio.warn()
  }

  blast(x: number, z: number, r: number, dmg: number, selfId: number): void {
    if (this.player.y < 50 && dist2(this.player.x, this.player.z, x, z) < r) this.hurtPlayer(dmg, x)
    for (const e of this.actors) {
      if (e.dead || e.id === selfId) continue
      if (e.y < 90 && dist2(e.x, e.z, x, z) < r + e.radius * 0.3) {
        this.hurtEnemy(e, {
          flat: Math.round(dmg * 0.5),
          element: 'fire',
          skillId: 'blast',
          proc: false,
          knock: 50,
          launch: 240,
          hitstop: 0.03,
          shake: 0.2,
        })
      }
    }
    const self = this.actors.find((a) => a.id === selfId)
    if (self && !self.dead) this.killEnemy(self)
    this.booms.push({ x, z, r, life: 0.35, max: 0.35, color: '#ffb15a' })
    this.addShake(0.4)
    audio.explosion(false)
  }

  adds(): number {
    return this.actors.filter((a) => a.team === 'enemy' && !a.dead && !a.boss).length
  }

  inZone(x: number, z: number, rx: number, rz: number): boolean {
    const nx = (this.player.x - x) / Math.max(1, rx)
    const nz = (this.player.z - z) / Math.max(1, rz)
    return nx * nx + nz * nz <= 1
  }

  mend(caster: Actor, amount: number): boolean {
    let best: Actor | null = null
    let bestRatio = 0.94
    for (const a of this.actors) {
      if (a.dead || a.id === caster.id || a.team !== 'enemy') continue
      if (dist2(a.x, a.z, caster.x, caster.z) > 300) continue
      const ratio = a.hp / Math.max(1, a.maxHp)
      if (ratio < bestRatio) {
        bestRatio = ratio
        best = a
      }
    }
    if (!best) return false
    const heal = Math.max(1, Math.round(amount))
    best.hp = Math.min(best.maxHp, best.hp + heal)
    this.floatText(best.x, best.z, best.y + best.height + 12, `+${heal}`, '#8dffb0', 14)
    return true
  }

  pullPlayer(x: number, z: number, speed: number, dt: number): void {
    const p = this.player
    if (p.dead) return
    const dx = x - p.x
    const dz = z - p.z
    const d = Math.hypot(dx, dz) || 1
    const step = Math.min(d, speed * dt)
    p.x = clamp(p.x + (dx / d) * step, 56, ROOM_W - 56)
    p.z = clamp(p.z + (dz / d) * step, ROOM_Z0 + 10, ROOM_Z1 - 10)
  }

  private frame(now: number): void {
    if (this.error) return
    try {
      const dt = Math.min(0.05, (now - this.last) / 1000)
      this.last = now
      this.fpsFrames++
      if (now - this.fpsStamp > 500) {
        this.fps = Math.round((this.fpsFrames * 1000) / (now - this.fpsStamp))
        this.fpsFrames = 0
        this.fpsStamp = now
      }
      if (audio.volume !== profile.settings.volume || audio.muted !== profile.settings.muted) {
        audio.volume = profile.settings.volume
        audio.muted = profile.settings.muted
        audio.apply()
      }
      if (audio.musicVolume !== profile.settings.musicVolume || audio.musicMuted !== profile.settings.musicMuted) {
        audio.musicVolume = profile.settings.musicVolume
        audio.musicMuted = profile.settings.musicMuted
        audio.applyMusic()
      }
      audio.setMusicScene(
        this.phase !== 'dungeon' || this.paused ? 'town' : this.bossRoom && this.actors.some((a) => a.boss && !a.dead) ? 'boss' : 'battle',
      )
      this.input.begin()
      if (this.input.pressed.size || this.input.down.size) audio.unlock()
      if (this.input.pressed.has('KeyM')) {
        profile.settings = { ...profile.settings, musicMuted: !profile.settings.musicMuted }
        profile.touch()
      }
      this.acc += dt
      if (this.acc > 0.25) this.acc = 0.25
      const step = 1 / 60
      let first = true
      while (this.acc >= step) {
        this.fixed(step, first)
        first = false
        this.acc -= step
      }
      if (first) this.input.requeue()
      this.input.end()
      if (this.shake > 0 && profile.settings.shake) {
        const mag = this.shake * this.shake * 16
        this.shakeX = (Math.random() * 2 - 1) * mag
        this.shakeY = (Math.random() * 2 - 1) * mag
      } else {
        this.shakeX = 0
        this.shakeY = 0
      }
      if (this.phase !== 'town') {
        renderGame(this.canvas, this)
        this.onChange()
      }
    } catch (err) {
      this.error = err instanceof Error ? err.message : String(err)
      console.error(err)
      this.onChange()
    }
  }

  private fixed(dt: number, edge: boolean): void {
    this.time += dt
    if (this.player?.dead) this.deadT += dt
    else this.deadT = 0
    this.shake = Math.max(0, this.shake - dt * 1.8)
    this.flash = Math.max(0, this.flash - dt * 1.5)
    this.buffPop = Math.max(0, this.buffPop - dt)
    this.bbq = Math.max(0, this.bbq - dt)
    this.recoilVis = Math.max(0, this.recoilVis - dt)
    this.cannonFlash = Math.max(0, this.cannonFlash - dt)
    for (const d of this.decals) d.life -= dt
    this.decals = this.decals.filter((d) => d.life > 0)
    this.fade = Math.max(0, this.fade - dt * 2.4)
    this.noticeT = Math.max(0, this.noticeT - dt)
    if (this.phase === 'town') return
    if (this.paused) {
      if (edge && this.input.pressed.has('Escape')) this.togglePause()
      else if (edge) this.input.requeue()
      return
    }
    if (this.phase === 'dead' || this.phase === 'reward') {
      this.decayFx(dt)
      return
    }
    if (this.cutin > 0) {
      this.cutin -= dt
      if (this.cutin <= 0 && this.ultQueued) this.beginSatellite()
      this.decayFx(dt)
      if (edge) this.input.requeue()
      return
    }
    if (this.hitstop > 0) {
      this.hitstop -= dt
      this.decayFx(dt)
      if (edge) this.input.requeue()
      return
    }
    if (this.session) this.session.time += dt
    this.roomTime += dt
    this.updatePlayer(dt, edge)
    this.updateAction(dt)
    this.updateOrbital(dt)
    this.updateMissiles(dt)
    this.updateEnemies(dt)
    this.updateBullets(dt)
    this.updateWarnings(dt)
    this.updateLoots(dt)
    this.decayFx(dt)
    this.updateRoom(dt)
    this.updateCamera(dt)
    if (edge && this.debug && this.input.pressed.has('KeyP')) this.debugClear()
  }

  private updatePlayer(dt: number, edge: boolean): void {
    const p = this.player
    const b = binds(profile.settings.wasd, profile.classId)
    this.tickHoly(dt)
    if (edge && this.input.pressed.has(b.pause)) {
      this.togglePause()
      return
    }
    if (p.hitstun > 0) p.hitstun -= dt
    if (p.invuln > 0) p.invuln -= dt
    if (p.flash > 0) p.flash -= dt
    if (p.saTimer > 0) p.saTimer -= dt
    if (this.buffT > 0) {
      this.buffT -= dt
      if (Math.random() < 0.22) {
        this.fx({
          x: p.x + rand(-16, 16),
          z: p.z + rand(-8, 8),
          y: rand(2, 10),
          vy: rand(28, 70),
          vx: rand(-12, 12),
          color: Math.random() > 0.5 ? '#ffe08a' : '#fff6d0',
          life: rand(0.35, 0.6),
          size: 2,
        })
      }
    }
    if (this.killHaste > 0) this.killHaste -= dt
    if (this.chainCd > 0) this.chainCd -= dt
    for (const k of Object.keys(this.mythicCd) as (keyof typeof this.mythicCd)[]) {
      if (this.mythicCd[k] > 0) this.mythicCd[k] -= dt
    }
    // 被动叠层计时衰减。
    const ps = this.passive
    if (ps.heatT > 0) { ps.heatT -= dt; if (ps.heatT <= 0) ps.heat = 0 }
    if (ps.heatIcd > 0) ps.heatIcd -= dt
    if (ps.ammoIcd > 0) ps.ammoIcd -= dt
    if (ps.suppressT > 0) { ps.suppressT -= dt; if (ps.suppressT <= 0) { ps.suppress = 0; ps.suppressId = -1 } }
    if (ps.aegisIcd > 0) ps.aegisIcd -= dt
    if (ps.pietyIcd > 0) ps.pietyIcd -= dt
    if (ps.tideT > 0) { ps.tideT -= dt; if (ps.tideT <= 0) ps.tide = 0 }
    if (ps.furyIcd > 0) ps.furyIcd -= dt
    if (ps.furyT > 0) ps.furyT -= dt
    if (this.tempestZones.length) {
      for (const zn of this.tempestZones) {
        zn.t -= dt
        zn.tick -= dt
        if (Math.random() < 0.7) this.stamp('nen-vortex', zn.x, zn.z, 64, 0.3, 0.85, true, 1)
        if (zn.tick <= 0 && zn.t > 0) {
          zn.tick = 0.35
          this.explode(zn.x, zn.z, 132, { flat: Math.max(1, Math.round(zn.amount)), element: 'light', skillId: 'mythic_tempest', proc: false, noCrit: true, knock: 60, launch: 120, hitstun: 0.2, hitstop: 0, shake: 0.08 })
        }
      }
      this.tempestZones = this.tempestZones.filter((zn) => zn.t > 0)
    }
    for (const id of Object.keys(this.eternalIcd)) if (this.eternalIcd[id] > 0) this.eternalIcd[id] -= dt
    if (this.voidZones.length) {
      for (const zn of this.voidZones) {
        zn.t -= dt
        zn.tick -= dt
        if (Math.random() < 0.35) this.stamp('nen-vortex', zn.x, zn.z, 90, 0.35, 1.35, true, 1)
        if (Math.random() < 0.22) this.stamp('ring', zn.x, zn.z, 40, 0.4, 1.7, true, 1)
        // 吸附：把周围敌人吸向领域中心（Boss 抗性最高，精英次之）。
        for (const o of this.actors) {
          if (o.dead || o.team !== 'enemy') continue
          const d = dist2(o.x, o.z, zn.x, zn.z)
          if (d > 300 || d < 36) continue
          // 安图恩小怪全程霸体，按精英档抗性算，不吃普通怪的满速吸附。
          const pull = (o.boss ? 26 : o.elite || this.dungeonId === 'anton' ? 78 : 165) * dt
          o.x = clamp(o.x + ((zn.x - o.x) / d) * pull, 56, ROOM_W - 56)
          o.z = clamp(o.z + ((zn.z - o.z) / d) * pull * 0.7, ROOM_Z0 + 10, ROOM_Z1 - 10)
        }
        if (zn.tick <= 0 && zn.t > 0) {
          zn.tick = 0.5
          this.explode(zn.x, zn.z, 185, { flat: Math.max(1, Math.round(zn.amount)), element: 'elec', skillId: 'infinity_void', proc: false, noCrit: true, knock: 40, launch: 90, hitstun: 0.18, hitstop: 0, shake: 0.08 })
        }
      }
      this.voidZones = this.voidZones.filter((zn) => zn.t > 0)
    }
    if (this.magicIcd > 0) this.magicIcd -= dt
    if (this.greedIcd > 0) this.greedIcd -= dt
    if (this.magicReleaseT > 0) {
      this.magicReleaseT -= dt
      if (Math.random() < 0.5) this.fx({ x: p.x + rand(-20, 20), z: p.z + rand(-10, 10), y: rand(4, 70), vy: rand(30, 90), color: '#ff7a3a', life: 0.4, size: 3 })
      if (this.magicReleaseT <= 0 && p.hp > 0) {
        // 魔能释放结束：魔能爆炸轰击周围敌人（按职业面板攻击结算，
        // 女气功走魔法混合基础值、圣职走 priestPower；吃安图恩护盾/破防窗口）。
        const s = this.computed.stats
        const panel = this.isPriest() ? priestPower(s)
          : this.isNen() ? nenHybridBase(s, profile.level, 'anton_magic').total
            : attackPower(s)
        this.floatText(p.x, p.z, p.y + 96, '魔能爆炸！', '#ff7a3a', 20)
        this.stamp('nen-vortex', p.x, p.z, 90, 0.7, 2.2, true, 1)
        this.explode(p.x, p.z, 300, { flat: Math.max(1, Math.round(panel * 6)), element: 'fire', skillId: 'anton_magic', proc: false, noCrit: true, antonGate: true, knock: 320, launch: 520, hitstun: 0.55, hitstop: 0.08, shake: 0.8 })
        audio.explosion(true)
      }
    }
    if (this.cdrText > 0) this.cdrText -= dt
    if (this.landT > 0) this.landT -= dt
    if (this.muzzle > 0) this.muzzle -= dt
    if (this.jumpBuf > 0) this.jumpBuf -= dt
    if (this.bufT > 0) {
      this.bufT -= dt
      if (this.bufT <= 0) this.buf = ''
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt
      if (this.comboTimer <= 0) this.combo = 0
    }
    for (const id of Object.keys(this.cooldowns)) this.cooldowns[id] = Math.max(0, this.cooldowns[id] - dt)
    this.sinceHurt += dt
    if (this.sinceHurt > 3.2 && p.hp > 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.02 * dt)
    p.mp = Math.min(p.maxMp, p.mp + (8 + p.maxMp * 0.012) * dt)

    if (edge) {
      if (this.input.pressed.has(b.attack)) this.wantBasic()
      if (this.input.pressed.has(b.kick)) this.wantKick()
      if (this.input.pressed.has(b.buff)) this.wantBuff()
      for (const [id, code] of Object.entries(b.skills)) {
        if (this.input.pressed.has(code)) this.wantSkill(id)
      }
      if (this.input.pressed.has(b.pickup)) this.pickup(false)
      if (this.input.pressed.has(b.left) && p.y <= 1) {
        if (this.time - this.tapL < 0.24) this.startDash(-1)
        this.tapL = this.time
      }
      if (this.input.pressed.has(b.right) && p.y <= 1) {
        if (this.time - this.tapR < 0.24) this.startDash(1)
        this.tapR = this.time
      }
      if (this.input.pressed.has(b.jump)) {
        if (this.input.down.has(b.down) && p.y <= 1 && p.hitstun <= 0 && (!this.action || this.action.cancelable || (this.action.kind === 'charge' && this.nenCharge))) this.startBackstep()
        else this.jumpBuf = 0.12
      }
      if (this.action?.kind === 'charge') {
        const code = b.skills[this.action.skillId]
        if (code && this.input.released.has(code)) {
          if (this.nenCharge) this.releaseNenCharge()
          else if (this.action.t > 0.03) this.releaseCharge()
        }
      }
    }
    if (this.buf && (!this.action || this.action.cancelable)) {
      const id = this.buf
      this.buf = ''
      this.bufT = 0
      if (id === 'basic' || id === 'hbasic' || id === 'bbasic' || id === 'nbasic') this.wantBasic()
      else if (id === 'kick' || id === 'hhammer' || id === 'bmountain' || id === 'ntiger') this.wantKick()
      else this.wantSkill(id)
    }

    const left = this.input.down.has(b.left)
    const right = this.input.down.has(b.right)
    const up = this.input.down.has(b.up)
    const down = this.input.down.has(b.down)
    if (!left && !right) this.runHold = false
    let mx = (left ? -1 : 0) + (right ? 1 : 0)
    let mz = (up ? -1 : 0) + (down ? 1 : 0)
    const flame = this.action?.skillId === 'flame' && this.action.kind === 'channel'
    const locked = !!this.action && !this.action.allowMove && !flame
    if (p.hitstun > 0) {
      p.vx *= Math.pow(0.05, dt)
    } else if (this.backstepT > 0) {
      p.vx = -p.facing * 560
      p.vz = mz * 60
      this.backstepT -= dt
      this.ghosts.push({ x: p.x, z: p.z, y: p.y, facing: p.facing, life: 0.16, pose: `${bodyKey()}.dash` })
    } else if (this.dashT > 0) {
      p.vx = this.dashDir * 780
      p.vz = mz * 80
      p.facing = this.dashDir
      this.dashT -= dt
      this.ghosts.push({ x: p.x, z: p.z, y: p.y, facing: p.facing, life: 0.16, pose: `${bodyKey()}.dash` })
    } else if (flame) {
      const sp = (this.computed.mods.flameFreeMove ? 160 : 58) * this.moveMul()
      p.vx = p.facing * sp
      p.vz = mz * 80
    } else if (!locked && (mx || mz)) {
      const len = Math.hypot(mx, mz)
      const running = this.runHold && mx !== 0 && Math.sign(mx) === this.dashDir
      const sp = 262 * this.moveMul() * (running ? 1.48 : 1) * (p.y > 0 ? 0.74 : 1)
      p.vx = (mx / len) * sp
      p.vz = (mz / len) * sp * 0.86
      if (mx) p.facing = mx > 0 ? 1 : -1
    } else if (!locked) {
      p.vx = 0
      p.vz = 0
    } else {
      p.vx = 0
      p.vz = 0
    }

    if (this.jumpBuf > 0 && p.y <= 0 && p.hitstun <= 0 && this.canJump()) {
      p.vy = 660
      this.jumpBuf = 0
      this.airUsed = false
      audio.jump()
      if (this.action?.allowJump) this.action = null
      this.dust(p.x, p.z, 6)
    }
    p.vy -= GRAVITY * dt
    const falling = p.vy
    p.y += p.vy * dt
    if (p.y <= 0) {
      if (falling < -300) {
        this.landT = 0.08
        this.booms.push({ x: p.x, z: p.z, r: 34, life: 0.16, max: 0.16, color: '#e6d3a8' })
        this.dust(p.x, p.z, 5)
      }
      p.y = 0
      p.vy = 0
      this.airUsed = false
    }
    p.x = clamp(p.x + p.vx * dt, 56, ROOM_W - 56)
    p.z = clamp(p.z + p.vz * dt, ROOM_Z0 + 10, ROOM_Z1 - 10)
    if (Math.abs(p.vx) > 220 && p.y <= 0 && Math.random() < 0.35) {
      this.fx({ x: p.x, z: p.z, y: 2, vx: rand(-20, 20), vy: rand(10, 40), color: '#cbb892', life: 0.25, size: 2, g: 200 })
    }
    if (profile.settings.autoPickup) this.pickup(true)
  }

  private canJump(): boolean {
    if (this.player.dead) return false
    if (!this.action) return true
    return this.action.allowJump || this.action.skillId === 'flame'
  }

  /** 后跳：下方向键 + C，向后小跳并保持朝向，带短暂无敌帧。 */
  private startBackstep(): void {
    const p = this.player
    if (p.dead || this.backstepT > 0) return
    this.backstepT = 0.26
    p.vy = 460
    p.invuln = Math.max(p.invuln, 0.3)
    if (this.action?.cancelable || (this.action?.kind === 'charge' && this.nenCharge)) { this.action = null; this.nenCharge = null }
    this.dust(p.x, p.z, 7)
    audio.dash()
  }

  private startDash(dir: 1 | -1): void {
    if (this.player.y > 1) return
    if (this.action && !this.action.cancelable) return
    this.dashT = 0.18
    this.dashDir = dir
    this.runHold = true
    this.player.facing = dir
    this.player.saTimer = Math.max(this.player.saTimer, 0.1)
    if (this.action?.cancelable) this.action = null
    this.dust(this.player.x, this.player.z, 8)
    audio.dash()
  }

  private wantBasic(): void {
    if (this.isNen()) { this.wantNenBasic(); return }
    if (this.isBerserker()) { this.wantBloodBasic(); return }
    if (this.isPriest()) {
      this.wantHolyBasic()
      return
    }
    if (this.player.hitstun > 0 || this.player.dead) return
    if (this.player.y > 14) {
      this.airShot()
      return
    }
    if (this.dashT > 0.02) {
      this.dashShot()
      return
    }
    if (this.action?.kind === 'basic' && this.action.step < 2) {
      this.action.queue = true
      return
    }
    if (this.action && !this.action.cancelable) {
      this.buf = 'basic'
      this.bufT = 0.28
      return
    }
    this.startBasic(0)
  }

  private startBasic(step: number): void {
    const dur = [0.22, 0.22, 0.34][step] / this.atkMul()
    this.action = {
      kind: 'basic',
      skillId: 'basic',
      t: 0,
      dur,
      step,
      fired: false,
      queue: false,
      cancelable: false,
      allowJump: false,
      allowMove: false,
      superArmor: false,
      shot: 0,
    }
  }

  private airShot(): void {
    if (this.airUsed) return
    if (this.action && !this.action.cancelable && this.action.kind !== 'basic') return
    this.airUsed = true
    this.action = null
    this.pellet({ coeff: TUNE.air, skillId: 'basic', basic: true, knock: 16, launch: 70, hitstop: 0.02, shake: 0.1 })
    audio.gun()
  }

  private dashShot(): void {
    if (this.action && !this.action.cancelable && this.action.kind !== 'basic') return
    this.dashT = 0.04
    this.pellet({
      coeff: TUNE.dash,
      skillId: 'basic',
      basic: true,
      pierce: 4,
      knock: 90,
      hitstop: 0.04,
      shake: 0.24,
      life: 0.85,
      speed: 1080,
    })
    audio.gunHeavy()
    this.action = {
      kind: 'dashshot',
      skillId: 'basic',
      t: 0,
      dur: 0.18,
      step: 0,
      fired: true,
      queue: false,
      cancelable: true,
      allowJump: true,
      allowMove: false,
      superArmor: false,
      shot: 0,
    }
  }

  private wantKick(): void {
    if (this.isNen()) { this.castNen('ntiger'); return }
    if (this.isBerserker()) { this.wantMountain(); return }
    if (this.isPriest()) {
      this.wantHolyStrike()
      return
    }
    if (this.player.hitstun > 0 || this.player.dead) return
    if ((this.cooldowns.kick ?? 0) > 0) return
    if (this.action && !this.action.cancelable) {
      this.buf = 'kick'
      this.bufT = 0.28
      return
    }
    if (!this.spend(SKILLS.kick.mp)) return
    this.startCd('kick', SKILLS.kick.cd)
    this.action = {
      kind: 'kick',
      skillId: 'kick',
      t: 0,
      dur: 0.34,
      step: 0,
      fired: false,
      queue: false,
      cancelable: false,
      allowJump: false,
      allowMove: false,
      superArmor: true,
      shot: 0,
    }
    audio.kick()
  }

  private wantBuff(): void {
    if (this.isNen()) { this.castNen('nblade'); return }
    if (this.isBerserker()) { this.castBlood('bfrenzy'); return }
    if (this.isPriest()) {
      this.castHoly('hbless')
      return
    }
    if ((this.cooldowns.buff ?? 0) > 0 || this.player.dead) return
    if (this.action && !this.action.cancelable) return
    this.buffT = TUNE.buff.dur
    this.buffPop = 0.34
    this.startCd('buff', SKILLS.buff.cd)
    audio.buff()
    this.floatText(this.player.x, this.player.z, this.player.y + 64, '潜能爆发', '#ffe08a', 16)
  }

  private wantSkill(id: string): void {
    if (this.isNen()) { this.castNen(id); return }
    if (this.isBerserker()) { this.castBlood(id); return }
    if (this.isPriest()) {
      this.castHoly(id)
      return
    }
    if (this.player.hitstun > 0 || this.player.dead) return
    const def = SKILLS[id]
    if (!def) return
    if (id === 'buff') {
      this.wantBuff()
      return
    }
    if (this.action && !this.action.cancelable) {
      this.buf = id
      this.bufT = 0.28
      return
    }
    if ((this.cooldowns[id] ?? 0) > 0) return
    if (def.cast === 'charge') {
      if (this.player.mp < def.mp) {
        this.noMp()
        return
      }
      audio.setFlame(false)
      this.action = {
        kind: 'charge',
        skillId: id,
        t: 0,
        dur: 1.3,
        step: 0,
        fired: false,
        queue: false,
        cancelable: false,
        allowJump: false,
        allowMove: false,
        superArmor: true,
        shot: 0,
      }
      audio.setCharge(true, 0)
      return
    }
    if (!this.spend(def.mp)) return
    this.startCd(id, def.cd)
    audio.setCharge(false, 0)
    if (id === 'gatling') this.beginGatling()
    else if (id === 'cannon') this.beginCannon()
    else if (id === 'flame') this.beginFlame()
    else if (id === 'nuke') this.beginNuke()
    else if (id === 'satellite') this.beginSatellite()
    else if (id === 'grenade') this.beginGrenade()
    else if (id === 'final') this.beginThird(id, true)
  }


  /** 三觉（100级）：长冷却真大招，全程无敌，多段+终结一击，总伤约二觉/原大招的 2 倍以上。 */
  private beginThird(id: string, prepaid = false): void {
    const p = this.player
    if (!prepaid) {
      const def = SKILLS[id]
      if ((this.cooldowns[id] ?? 0) > 0) return
      if (!this.spend(def.mp)) return
      this.startCd(id, def.cd)
      if (def.heavy) this.maybeMissiles()
    }
    const dur = 2.4
    p.invuln = Math.max(p.invuln, dur)
    p.saTimer = Math.max(p.saTimer, dur)
    this.floatText(p.x, p.z, p.y + 104, SKILLS[id].name, id === 'bdoom' ? '#ff5a4a' : '#ffd36a', 20)
    this.flash = Math.max(this.flash, 0.45)
    audio.awaken()
    this.action = { kind: 'recoil', skillId: id, t: 0, dur, step: 0, fired: false, queue: false, cancelable: false, allowJump: false, allowMove: false, superArmor: true, shot: 0 }
  }

  private tickThird(a: ActionState, dt: number): void {
    const p = this.player
    const id = a.skillId
    const cfg = id === 'final' ? TUNE.final : id === 'hjudge' ? HOLY.judge : BLOOD.doom
    const ticks = id === 'final' ? 12 : id === 'hjudge' ? 8 : 9
    // 狂战三觉：追踪最强敌人连续斩击（原版自动跟踪+压制）
    if (id === 'bdoom' && a.shot < ticks - 1) {
      let target: Actor | null = null
      for (const e of this.actors) if (!e.dead && e.team === 'enemy' && (!target || e.maxHp > target.maxHp)) target = e
      if (target) {
        p.x = clamp(p.x + clamp(target.x - p.facing * 70 - p.x, -520 * dt, 520 * dt), 56, ROOM_W - 56)
        p.z += clamp(target.z - p.z, -260 * dt, 260 * dt)
        p.facing = target.x >= p.x ? 1 : -1
      }
    }
    const tickAt = (shot: number) => (shot < ticks - 1 ? 0.25 + shot * (1.55 / (ticks - 1)) : 2.05)
    while (a.shot < ticks && a.t >= tickAt(a.shot)) {
      const last = a.shot === ticks - 1
      const frac = last ? 0.4 : 0.6 / (ticks - 1)
      const cx = id === 'bdoom' ? p.x + p.facing * 60 : clamp(p.x + p.facing * (id === 'final' ? 190 : 0), 80, ROOM_W - 80)
      const radius = last ? cfg.radius : cfg.radius * (0.45 + 0.5 * (a.shot / ticks))
      this.explode(cx, p.z, radius, {
        coeff: cfg.coeff * frac, element: id === 'bdoom' ? 'phys' : id === 'hjudge' ? 'light' : 'fire',
        skillId: id, heavy: true, knock: last ? 460 : 160, launch: last ? 720 : 300,
        hitstun: last ? 0.9 : 0.55, hitstop: last ? 0.2 : 0.05, shake: last ? 1.4 : 0.55,
        burn: id === 'hjudge' ? 0 : id === 'bdoom' ? 5 : 3.5, pierceSa: last,
      })
      if (id === 'final') {
        // 火箭覆盖→火神炮扫射→激光终结
        this.booms.push({ x: cx, z: p.z, r: radius, life: 0.5, max: 0.5, color: last ? '#ffe9a8' : '#ff8a3a' })
        if (a.shot >= ticks - 4) this.beams.push({ x: p.x + p.facing * 40, z: p.z, y: p.y + 52, len: ROOM_W, dir: p.facing, thick: last ? 120 : 64, life: 0.24, max: 0.24, color: '#9be7ff', tx: p.x, tz: p.z, vertical: false, style: 'nenbeam' })
        for (let i = 0; i < 10; i++) this.fx({ x: cx + rand(-radius, radius) * 0.8, z: p.z + rand(-40, 40), y: rand(10, 260), vx: rand(-160, 160), vy: rand(40, 320), color: i % 3 ? '#ff8a3a' : '#ffd36a', life: rand(0.35, 0.8), size: 4 })
      } else if (id === 'hjudge') {
        this.beams.push({ x: cx + rand(-radius, radius) * 0.55, z: p.z + rand(-30, 30), y: 0, len: last ? 460 : 340, dir: 1, thick: last ? 90 : 44, life: 0.55, max: 0.55, color: '#fff6d0', tx: cx, tz: p.z, vertical: true, style: 'judgment' })
        this.holyPush('seal', cx, p.z, 0, radius * (last ? 1 : 0.7), last ? 1.1 : 0.6)
        this.holyBurst(cx, p.z, 64, last ? 4 : 1.8)
        this.stamp('ring', p.x, p.z, p.y + 46, 0.6, 1.4 + a.shot * 0.16, true, p.facing)
        if (last) {
          const heal = Math.round(p.maxHp * 0.2 * this.computed.mods.healMul)
          p.hp = Math.min(p.maxHp, p.hp + heal)
          this.shield = Math.max(this.shield, Math.round(p.maxHp * 0.25 * this.computed.mods.guardMul))
          this.guardT = Math.max(this.guardT, 10)
          this.floatText(p.x, p.z, p.y + 96, `天堂赞歌 +${heal}`, '#8dffb0', 17)
        }
      } else {
        this.stamp(a.shot % 2 ? 'blood-cross-v' : 'blood-cross-h', cx, p.z, p.y + 66, 0.4, last ? 1.7 : 1.05, true, p.facing)
        this.stamp('blood-eruption', cx, p.z, 0, 0.55, last ? 1.5 : 0.9, false, p.facing)
        if (last) this.decals.push({ kind: 'scorch', x: cx, z: p.z, rx: cfg.radius * 0.85, life: 5.5, max: 5.5, color: '#8f0f22' })
      }
      if (last) { this.flash = Math.max(this.flash, 0.8); audio.explosion(true) }
      else if (a.shot === 0) audio.explosion(true)
      a.shot++
    }
    if (a.t >= a.dur) this.action = null
  }

  private beginGatling(): void {
    this.action = {
      kind: 'channel',
      skillId: 'gatling',
      t: 0,
      dur: TUNE.gatling.dur,
      step: 0,
      fired: false,
      queue: false,
      cancelable: false,
      allowJump: false,
      allowMove: false,
      superArmor: true,
      shot: 0,
    }
    this.maybeMissiles()
  }

  private beginGrenade(): void {
    this.action = {
      kind: 'channel', skillId: 'grenade', t: 0, dur: TUNE.grenade.dur, step: 0, fired: false,
      queue: false, cancelable: false, allowJump: false, allowMove: false, superArmor: true, shot: 0,
    }
    this.maybeMissiles()
  }

  private beginCannon(): void {
    const p = this.player
    this.bullets.push(
      this.makeBullet({
        kind: 'shell',
        x: p.x + p.facing * 40,
        z: p.z,
        y: 30,
        vx: p.facing * TUNE.cannon.speed,
        life: TUNE.cannon.range / TUNE.cannon.speed,
        radius: 18,
        coeff: TUNE.cannon.coeff,
        element: 'fire',
        skillId: 'cannon',
        heavy: true,
        explodeR: TUNE.cannon.radius,
        knock: 90,
        launch: 260,
        hitstop: 0.16,
        shake: 0.74,
        hitstun: 0.34,
      }),
    )
    this.muzzle = 0.1
    this.muzzleColor = '#ffe7a0'
    this.muzzleLen = 22
    this.cannonFlash = 0.36
    this.recoilVis = 0.12
    this.maybeMissiles()
    audio.grenade()
    this.action = {
      kind: 'recoil',
      skillId: 'cannon',
      t: 0,
      dur: 0.16,
      step: 0,
      fired: true,
      queue: false,
      cancelable: true,
      allowJump: true,
      allowMove: true,
      superArmor: false,
      shot: 0,
    }
  }

  private beginFlame(): void {
    this.action = {
      kind: 'channel',
      skillId: 'flame',
      t: 0,
      dur: TUNE.flame.dur,
      step: 0,
      fired: false,
      queue: false,
      cancelable: false,
      allowJump: true,
      allowMove: true,
      superArmor: false,
      shot: 0,
    }
    this.maybeMissiles()
    audio.setFlame(true)
  }

  private beginNuke(): void {
    const p = this.player
    const radius = TUNE.nuke.radius * this.computed.mods.quantumRadius * this.rangeMul()
    const x = clamp(p.x + p.facing * 220, 120, ROOM_W - 120)
    const z = p.z
    this.warn({
      x,
      z,
      rx: radius,
      rz: radius * 0.62,
      delay: TUNE.nuke.delay,
      followPlayer: false,
      followId: 0,
      color: '#ffd36a',
      onFire: () => {
        this.explode(x, z, radius, {
          coeff: TUNE.nuke.coeff,
          element: 'elec',
          skillId: 'nuke',
          heavy: true,
          launch: 540,
          knock: 36,
          shock: 6.5,
          hitstop: 0.12,
          shake: 0.82,
          hitstun: 0.45,
        })
        this.flash = Math.max(this.flash, 0.45)
        audio.nuke()
      },
    })
    this.maybeMissiles()
    this.action = {
      kind: 'recoil',
      skillId: 'nuke',
      t: 0,
      dur: 0.36,
      step: 0,
      fired: true,
      queue: false,
      cancelable: false,
      allowJump: false,
      allowMove: false,
      superArmor: true,
      shot: 0,
    }
  }

  private beginSatellite(): void {
    audio.setFlame(false)
    audio.awaken()
    this.action = {
      kind: 'channel',
      skillId: 'satellite',
      t: 0,
      dur: TUNE.satellite.cast,
      step: 0,
      fired: false,
      queue: false,
      cancelable: false,
      allowJump: false,
      allowMove: false,
      superArmor: true,
      shot: 0,
    }
  }

  private launchOrbital(): void {
    const p = this.player
    const first = this.nearestEnemy()
    this.orbital = {
      t: 0,
      dur: TUNE.satellite.dur,
      shot: 0,
      x: first ? first.x : p.x + p.facing * 180,
      z: first ? first.z : p.z,
    }
    this.maybeMissiles()
  }

  private releaseCharge(): void {
    const a = this.action
    if (!a || a.kind !== 'charge') return
    const id = a.skillId
    const cap = id === 'laser' ? TUNE.laser.charge : TUNE.orb.charge
    const ratio = clamp(a.t / cap, 0, 1)
    this.action = null
    audio.setCharge(false, 0)
    const def = SKILLS[id]
    if (!this.spend(def.mp)) return
    this.startCd(id, def.cd)
    this.maybeMissiles()
    if (id === 'laser') this.fireLaser(ratio)
    else this.fireOrb(ratio)
    this.action = {
      kind: 'recoil',
      skillId: id,
      t: 0,
      dur: 0.24,
      step: 0,
      fired: true,
      queue: false,
      cancelable: false,
      allowJump: false,
      allowMove: false,
      superArmor: false,
      shot: 0,
    }
  }

  private fireLaser(ratio: number): void {
    const p = this.player
    const width = (34 + ratio * 30) * this.rangeMul()
    const coeff = TUNE.laser.min + (TUNE.laser.max - TUNE.laser.min) * ratio
    for (const e of this.actors) {
      if (e.dead || e.team !== 'enemy') continue
      const dx = (e.x - p.x) * p.facing
      if (dx < 10 || dx > 980) continue
      if (Math.abs(e.z - p.z) > width * 0.75 + e.radius * 0.5) continue
      this.hurtEnemy(e, {
        coeff,
        element: 'light',
        skillId: 'laser',
        heavy: true,
        knock: 70 + ratio * 90,
        launch: ratio > 0.85 ? 180 : 0,
        hitstun: 0.22,
        hitstop: 0.045 + ratio * 0.08,
        shake: 0.28 + ratio * 0.45,
      })
    }
    const charged = ratio > 0.55
    const beamColor = charged ? '#fff6d0' : '#9be7ff'
    if (charged) this.recoilVis = 0.16
    this.beams.push({
      x: p.x + p.facing * 24,
      z: p.z,
      y: p.y + 30,
      len: 980,
      dir: p.facing,
      thick: 10 + ratio * 18,
      life: 0.42,
      max: 0.42,
      color: beamColor,
      tx: 0,
      tz: 0,
      vertical: false,
      style: 'laser',
      charged,
    })
    for (let i = 0; i < 12; i++) {
      this.fx({
        x: p.x + p.facing * (36 + i * 72),
        z: p.z + rand(-width * 0.25, width * 0.25),
        y: p.y + 30 + rand(-8, 8),
        vx: p.facing * rand(20, 80),
        vy: rand(-30, 50),
        color: i % 2 ? '#ffffff' : beamColor,
        life: rand(0.12, 0.28),
        size: 3,
      })
    }
    this.booms.push({
      x: p.x + p.facing * (180 + ratio * 220),
      z: p.z,
      r: 40 + ratio * 30,
      life: 0.22,
      max: 0.22,
      color: beamColor,
    })
    this.flash = Math.max(this.flash, 0.12 + ratio * 0.28)
    audio.laser(ratio)
    this.muzzle = 0.12
    this.muzzleColor = beamColor
    this.muzzleLen = 22 + ratio * 16
  }

  private fireOrb(ratio: number): void {
    const p = this.player
    const radius = (72 + ratio * 50) * this.computed.mods.quantumRadius * this.rangeMul()
    this.bullets.push(
      this.makeBullet({
        kind: 'orb',
        x: p.x + p.facing * 348,
        z: p.z,
        y: 54,
        vx: p.facing * 340,
        life: 0.95,
        coeff: TUNE.orb.min + (TUNE.orb.max - TUNE.orb.min) * ratio,
        element: 'elec',
        skillId: 'orb',
        heavy: true,
        explodeR: radius,
        pull: TUNE.orb.pull * this.rangeMul(),
        charge: ratio,
        shock: 4.5,
        launch: 380,
        hitstop: 0.05 + ratio * 0.04,
        shake: 0.35 + ratio * 0.25,
      }),
    )
    audio.grenade()
  }

  private updateAction(dt: number): void {
    const a = this.action
    if (!a) {
      if (this.action?.skillId !== 'flame') audio.setFlame(false)
      return
    }
    if (a.kind === 'charge' && this.nenCharge) {
      // 女气功蓄力：站定霸体，念气汇聚；三档 0.4/0.9/1.5s，满蓄自动释放。
      const nc = this.nenCharge
      // 气功精通 + 智力：蓄力速度提升（档位阈值不变，更快到达）。
      nc.t += dt * (1 + NEN_MASTERY.chargeSpeed * this.pScale('p_nen_mastery') + nenChargeSpeed(this.computed.stats) + (this.computed.mods.epicNen >= 3 ? 0.25 : 0)) * (this.computed.mods.affixes.has('charge_boost') ? AFFIX_NUM.chargeSpeed : 1)
      a.t = nc.t
      const p = this.player
      const tier = nc.t >= 1.5 ? 3 : nc.t >= 0.9 ? 2 : nc.t >= 0.4 ? 1 : 0
      if (tier > nc.tier) {
        nc.tier = tier
        this.floatText(p.x, p.z, p.y + 96, tier >= 3 ? '满蓄！' : `蓄力 ${tier} 档`, '#ffd36a', tier >= 3 ? 19 : 15)
        this.flash = Math.max(this.flash, tier >= 3 ? 0.35 : 0.12)
        audio.buff()
      }
      const ratio = clamp(nc.t / 1.5, 0, 1)
      for (let i = 0; i < 2; i++) {
        const ang = rand(0, Math.PI * 2)
        const rr = 90 - ratio * 45
        this.fx({ x: p.x + Math.cos(ang) * rr, z: p.z + rand(-24, 24), y: p.y + 48 + Math.sin(ang) * 52, vx: -Math.cos(ang) * 240, vy: -Math.sin(ang) * 200, color: Math.random() > 0.3 ? '#ffd36a' : '#fff6d0', life: 0.3, size: 3 })
      }
      if (Math.random() < 0.65) this.stamp('nen-bigorb', p.x + p.facing * 40, p.z, p.y + 56, 0.2, 0.3 + ratio * 0.95, true, p.facing)
      if (Math.random() < 0.3) this.stamp('nen-orb', p.x, p.z, p.y + 46, 0.25, 0.7 + ratio * 0.7, true, p.facing)
      if (nc.t >= 1.5) this.releaseNenCharge()
      return
    }
    if (a.kind === 'charge') {
      const rate = this.computed.mods.affixes.has('charge_boost') ? AFFIX_NUM.chargeSpeed : 1
      a.t += dt * rate
      const cap = a.skillId === 'laser' ? TUNE.laser.charge : TUNE.orb.charge
      const ratio = clamp(a.t / cap, 0, 1)
      audio.setCharge(true, ratio)
      if (Math.random() < 0.55 + ratio * 0.4) {
        const p = this.player
        this.fx({
          x: p.x + p.facing * rand(10, 28 + ratio * 24),
          z: p.z + rand(-14, 14),
          y: p.y + rand(16, 42),
          vx: -p.facing * rand(30, 90),
          vy: rand(-20, 30),
          color: a.skillId === 'laser' ? (Math.random() > 0.4 ? '#9be7ff' : '#fff') : Math.random() > 0.4 ? '#d7b0ff' : '#fff',
          life: 0.16 + ratio * 0.1,
          size: 2,
        })
      }
      if (a.skillId === 'orb' && ratio > 0.12) this.pullToMuzzle(TUNE.orb.pull * (0.35 + ratio * 0.85))
      if (a.t >= cap + 0.28) this.releaseCharge()
      return
    }
    // 释放速度：三花每朵 +8%，智力每 10 点 +1%（上限 +35%），叠加加速技能动作计时。
    a.t += dt * (this.isNen() && a.skillId.startsWith('n') && a.skillId !== 'nbasic' ? 1 + this.nenFlowers * sanhuaStats(profile.passiveLevel('p_sanhua')).castSpeedPerFlower + nenCastSpeed(this.computed.stats) : 1)
    if (a.kind === 'basic' && a.skillId === 'hbasic') { this.tickHolyBasic(a); return }
    if (a.kind === 'basic' && a.skillId === 'bbasic') { this.tickBloodBasic(a); return }
    if (a.kind === 'basic' && a.skillId === 'nbasic') { this.tickNenBasic(a); return }
    if (a.kind === 'recoil' && ['final', 'hjudge', 'bdoom'].includes(a.skillId)) { this.tickThird(a, dt); return }
    if (a.kind === 'recoil' && a.skillId.startsWith('b')) { this.tickBloodSkill(a, dt); return }
    if (a.kind === 'recoil' && a.skillId.startsWith('n')) { this.tickNenSkill(a, dt); return }
    if (a.kind === 'basic') {
      if (!a.fired && a.t >= 0.05) {
        a.fired = true
        a.allowJump = true
        const step = a.step
        this.pellet({
          coeff: TUNE.basic[step],
          skillId: 'basic',
          basic: true,
          knock: [26, 40, 120][step],
          launch: step === 2 ? 120 : 0,
          hitstop: step === 2 ? 0.045 : 0.015,
          shake: step === 2 ? 0.22 : 0.08,
          pierce: 1,
        })
        if (step === 2) audio.gunHeavy()
        else audio.gun()
      }
      if (a.t > a.dur * 0.58) a.cancelable = true
      if (a.t >= a.dur) {
        if (a.queue && a.step < 2) this.startBasic(a.step + 1)
        else this.action = null
      }
      return
    }
    if (a.kind === 'kick' && a.skillId === 'hhammer') { this.tickHolyStrike(a); return }
    if (a.kind === 'kick' && a.skillId === 'bmountain') { this.tickMountain(a, dt); return }
    if (a.kind === 'kick') {
      if (!a.fired && a.t >= 0.1) {
        a.fired = true
        const p = this.player
        let launched = false
        for (const e of this.actors) {
          if (e.dead) continue
          const dx = (e.x - p.x) * p.facing
          if (dx > -8 && dx < 82 && Math.abs(e.z - p.z) < 72 && e.y < 86) {
            launched = true
            this.hurtEnemy(e, {
              coeff: TUNE.kick,
              element: 'phys',
              skillId: 'kick',
              launch: TUNE.kickLaunch,
              knock: 20,
              hitstun: 0.5,
              hitstop: 0.05,
              shake: 0.3,
            })
          }
        }
        if (launched) this.bbq = 0.22
        this.fx({ x: p.x + p.facing * 36, z: p.z, y: 20, color: '#fff', life: 0.12, size: 4, vx: p.facing * 40 })
        for (let i = 0; i < 7; i++) {
          const ang = -0.9 + i * 0.28
          this.fx({
            x: p.x + p.facing * (18 + Math.cos(ang) * 26),
            z: p.z + rand(-6, 6),
            y: 14 + Math.sin(ang) * 24,
            vx: p.facing * rand(60, 140),
            vy: rand(-10, 40),
            color: i % 2 ? '#fff6e0' : '#ffd36a',
            life: 0.18,
            size: 3,
          })
        }
        this.booms.push({ x: p.x + p.facing * 42, z: p.z, r: 40, life: 0.18, max: 0.18, color: '#fff6e0' })
        this.dust(p.x + p.facing * 20, p.z, 4)
      }
      if (a.t > 0.2) {
        a.cancelable = true
        a.allowJump = true
      }
      if (a.t >= a.dur) this.action = null
      return
    }
    if (a.skillId === 'gatling' && a.kind === 'channel') {
      const interval = TUNE.gatling.interval / this.atkMul()
      while (a.shot < TUNE.gatling.shots && a.t >= (a.shot + 1) * interval) {
        this.pellet({
          coeff: TUNE.gatling.coeff,
          skillId: 'gatling',
          heavy: true,
          knock: 28,
          hitstop: 0,
          shake: 0.05,
          spread: rand(-14, 14),
          speed: 980,
          life: 0.62,
        })
        this.fx({
          x: this.player.x - this.player.facing * 6,
          z: this.player.z,
          y: this.player.y + 30,
          vx: -this.player.facing * rand(40, 90),
          vy: rand(70, 150),
          vz: rand(-30, 30),
          color: '#e6b15a',
          life: 0.45,
          size: 2,
          g: 980,
        })
        audio.gatling()
        if (a.shot % 3 === 0) this.dust(this.player.x + this.player.facing * 18, this.player.z, 2)
        a.shot++
      }
      if (a.t >= a.dur) this.action = null
      return
    }
    if (a.skillId === 'grenade' && a.kind === 'channel') {
      const interval = TUNE.grenade.dur / TUNE.grenade.shots / this.atkMul()
      while (a.shot < TUNE.grenade.shots && a.t >= a.shot * interval) {
        const p = this.player
        const dist = 190 + a.shot * 62
        const flight = 0.62 + a.shot * 0.045
        this.bullets.push(this.makeBullet({
          kind: 'shell', x: p.x + p.facing * 46, z: p.z + rand(-14, 14), y: 88,
          vx: p.facing * (dist / flight), vy: 0.5 * 1500 * flight - 88 / flight,
          life: flight + 0.05, radius: 13, coeff: TUNE.grenade.coeff, element: 'fire',
          skillId: 'grenade', heavy: true, explodeR: TUNE.grenade.radius,
          knock: 120, launch: 380, hitstop: 0.05, shake: 0.34, hitstun: 0.3, burn: 2.5,
        }))
        p.x = clamp(p.x - p.facing * 5, 56, ROOM_W - 56)
        this.recoilVis = 0.1
        this.muzzle = 0.07
        this.muzzleColor = '#ffb35a'
        this.muzzleLen = 20
        audio.grenade()
        a.shot++
      }
      if (a.t >= a.dur) this.action = null
      return
    }
    if (a.skillId === 'flame' && a.kind === 'channel') {
      audio.setFlame(true)
      const step = TUNE.flame.dur / TUNE.flame.ticks
      while (a.shot < TUNE.flame.ticks && a.t >= (a.shot + 1) * step) {
        this.flameTick()
        a.shot++
      }
      if (a.t >= a.dur) {
        this.action = null
        audio.setFlame(false)
      }
      return
    }
    if (a.skillId === 'satellite' && a.kind === 'channel') {
      if (a.t >= a.dur) {
        this.launchOrbital()
        this.action = null
      }
      return
    }
    if (a.t >= a.dur) {
      if (a.skillId === 'flame') audio.setFlame(false)
      this.action = null
    }
  }

  private flameTick(): void {
    const p = this.player
    const reach = TUNE.flame.reach
    for (const e of this.actors) {
      if (e.dead) continue
      const dx = (e.x - p.x) * p.facing
      const dz = Math.abs(e.z - p.z)
      if (dx > 8 && dx < reach && dz < 24 + dx * 0.045 && e.y < 100) {
        this.hurtEnemy(e, {
          coeff: TUNE.flame.coeff,
          element: 'fire',
          skillId: 'flame',
          heavy: true,
          burn: 3.2,
          knock: 8,
          hitstop: 0,
          shake: 0.04,
          hitstun: 0.08,
        })
      }
    }
    for (let i = 0; i < 7; i++) {
      this.fx({
        x: p.x + p.facing * rand(18, TUNE.flame.reach - 12),
        z: p.z + rand(-10, 10),
        y: p.y + rand(8, 40),
        vx: p.facing * rand(30, 120),
        vy: rand(8, 70),
        vz: rand(-20, 20),
        color: this.buffT > 0 ? (Math.random() > 0.45 ? '#7ef0ff' : '#e8fbff') : Math.random() > 0.55 ? '#ff8a3a' : Math.random() > 0.4 ? '#ffd36a' : '#fff2c0',
        life: rand(0.12, 0.32),
        size: Math.random() > 0.7 ? 4 : 2,
        g: this.buffT > 0 ? 520 : -40,
      })
      if (this.buffT > 0 && i % 2 === 0) {
        this.fx({
          x: p.x + p.facing * rand(20, 150),
          z: p.z + rand(-16, 16),
          y: rand(16, 34),
          vy: rand(-8, 16),
          vx: p.facing * rand(10, 40),
          color: '#49d7ff',
          life: 0.45,
          size: 2,
          g: 640,
          round: true,
        })
      }
    }
  }

  private updateMissiles(dt: number): void {
    if (!this.missileQ.length) return
    const left: number[] = []
    for (const t of this.missileQ) {
      if (t - dt <= 0) this.spawnMissile()
      else left.push(t - dt)
    }
    this.missileQ = left
  }

  private maybeMissiles(): void {
    if (!this.computed.mods.affixes.has('micro_missiles')) return
    for (let i = 0; i < AFFIX_NUM.missiles; i++) this.missileQ.push(0.1 + i * 0.16)
  }

  private spawnMissile(): void {
    const p = this.player
    this.bullets.push(
      this.makeBullet({
        kind: 'missile',
        x: p.x,
        z: p.z + rand(-10, 10),
        y: p.y + 32,
        vx: p.facing * 180,
        vz: rand(-40, 40),
        vy: 40,
        life: 1.6,
        coeff: AFFIX_NUM.missileCoeff,
        element: 'light',
        skillId: 'missile',
        heavy: false,
        proc: false,
        knock: 16,
        hitstop: 0.02,
        shake: 0.08,
        radius: 8,
      }),
    )
  }

  private updateEnemies(dt: number): void {
    for (const e of this.actors) {
      if (e.contactCd > 0) e.contactCd -= dt
      if (e.flash > 0) e.flash -= dt
      if ((e.stunGuardT ?? 0) > 0) e.stunGuardT = (e.stunGuardT ?? 0) - dt
      if ((e.stunChainT ?? 0) > 0) e.stunChainT = (e.stunChainT ?? 0) - dt
      if ((e.armorSlowIcd ?? 0) > 0) e.armorSlowIcd = (e.armorSlowIcd ?? 0) - dt
      // 霸体压制减速衰减：脱离受击 1 秒后以 25%/秒恢复，满层约 2 秒回满速。
      if ((e.armorSlow ?? 0) > 0) {
        if ((e.armorSlowT ?? 0) > 0) e.armorSlowT = (e.armorSlowT ?? 0) - dt
        else e.armorSlow = Math.max(0, (e.armorSlow ?? 0) - 0.25 * dt)
      }
      // 脱离僵直、落地且宽限过期后连击计数清零，下一次连击重新递减。
      if (e.hitstun <= 0 && e.y <= 1 && (e.stunGuardT ?? 0) <= 0 && (e.stunChainT ?? 0) <= 0) e.stunChain = 0
      if (e.shock > 0) e.shock -= dt
      if (e.essenceT > 0) e.essenceT -= dt
      if (e.burn > 0 && !e.dead) {
        e.burn -= dt
        e.burnTick -= dt
        if (e.burnTick <= 0) {
          e.burnTick = 0.5
          // 燃烧跳伤同样吃安图恩护盾/虚弱与玛特伽锁血钳制：
          // 此前直扣 hp，可穿透护盾并把玛特伽烧穿锁血线。
          let raw = e.burnDps * 0.5
          if (this.antonShield.has(e.id)) raw *= 0.12
          const burnVuln = this.antonVuln.get(e.id)
          if (burnVuln) raw *= burnVuln
          let dmg = Math.max(1, Math.round(raw))
          const burnFloor = this.mategaFloor(e)
          if (burnFloor > 0 && e.hp - dmg < burnFloor) dmg = Math.max(0, e.hp - burnFloor)
          e.hp -= dmg
          if (this.session) this.session.dmgDealt += dmg
          this.floatText(e.x, e.z, e.y + e.height, `${dmg}`, '#ff8a3a', 11)
          if (this.computed.mods.burnSpread) {
            for (const o of this.actors) {
              if (o.dead || o.id === e.id || o.burn > 0) continue
              if (dist2(o.x, o.z, e.x, e.z) < 80) {
                o.burn = 1.6
                o.burnDps = e.burnDps * 0.55
              }
            }
          }
          if (e.hp <= 0) this.killEnemy(e)
        }
      }
      if (e.dead) {
        e.deathT -= dt
        e.vy -= GRAVITY * dt
        e.y = Math.max(0, e.y + e.vy * dt)
        e.x += e.vx * dt
        continue
      }
      if (e.broken > 0) {
        e.broken -= dt
        e.superArmor = false
        e.vx *= Math.pow(0.2, dt)
        e.vz *= Math.pow(0.2, dt)
      } else if (e.hitstun > 0) {
        e.hitstun -= dt
        e.vx *= Math.pow(0.08, dt)
        e.vz *= Math.pow(0.08, dt)
      } else if ((e.slowT ?? 0) > 0) {
        // 时滞冻结：普通/精英完全冻结，Boss 只减速到四成。
        e.slowT = (e.slowT ?? 0) - dt
        if (e.boss) updateEnemyAI(e, this, dt * 0.4 * (1 - (e.armorSlow ?? 0)))
        else { e.vx *= Math.pow(0.05, dt); e.vz *= Math.pow(0.05, dt) }
      } else {
        // 霸体压制：攻击动作不停止，但 AI 计时（前摇/冷却/模式）按减速倍率放慢。
        updateEnemyAI(e, this, dt * (1 - (e.armorSlow ?? 0)))
      }
      if (e.affix === 'vampiric' && !e.dead) {
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.012 * dt)
      }
      const hoverY = e.defId === 'arc_drone' ? 88
        : e.defId === 'ember_bat' && e.mode !== 'dive' ? 76
        : e.defId === 'frost_wraith' ? 54
        : e.defId === 'magnet_beacon' ? 62
        : 0
      if (hoverY > 0 && e.hitstun <= 0) {
        // 飞行怪悬停；只有硬击飞才把它们打下来。
        e.y += (hoverY - e.y) * Math.min(1, dt * 3.2)
        e.vy = 0
      } else if (e.defId === 'lava_serpent' && e.mode === 'burrow' && e.hitstun <= 0) {
        // 潜地：身体沉入地面，只留移动轨迹与破土预警。
        e.y += (-36 - e.y) * Math.min(1, dt * 6)
        e.vy = 0
      } else {
        e.vy -= GRAVITY * dt
        e.y += e.vy * dt
        if (e.y <= 0) {
          e.y = 0
          e.vy = 0
        }
      }
      // 霸体压制同时放慢移动/冲锋速度（重力与击飞不受影响）。
      const moveMul = 1 - (e.armorSlow ?? 0)
      e.x = clamp(e.x + e.vx * dt * moveMul, 80, ROOM_W - 80)
      e.z = clamp(e.z + e.vz * dt * moveMul, ROOM_Z0 + 8, ROOM_Z1 - 8)
    }
    this.actors = this.actors.filter((e) => !e.dead || e.deathT > 0)
    this.separate()
  }

  private separate(): void {
    // 机制球/水晶/传送柱是场景物：不能被怪群挤离光阵与标注位置。
    const list = this.actors.filter((e) => !e.dead && e.defId !== 'anton_orb' && e.defId !== 'anton_pillar')
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]
        const b = list[j]
        const d = dist2(a.x, a.z, b.x, b.z) || 0.001
        const min = a.radius + b.radius
        if (d < min) {
          const push = ((min - d) * 0.5) / d
          const dx = a.x - b.x
          const dz = a.z - b.z
          a.x += dx * push
          a.z += dz * push
          b.x -= dx * push
          b.z -= dz * push
        }
      }
    }
  }

  private updateBullets(dt: number): void {
    for (const b of this.bullets) {
      if (b.delay > 0) {
        b.delay -= dt
        continue
      }
      b.age += dt
      b.life -= dt
      if (b.kind === 'shell') {
        this.stepShell(b, dt)
        continue
      }
      if (b.kind === 'orb') {
        b.x += b.vx * dt
        b.vx *= Math.pow(0.18, dt)
        if (Math.random() < 0.75) {
          const ang = this.time * 10 + b.id
          this.fx({
            x: b.x + Math.cos(ang) * (16 + b.charge * 10),
            z: b.z + Math.sin(ang) * 8,
            y: b.y + Math.sin(ang * 2) * 10,
            color: Math.random() > 0.5 ? '#e6d0ff' : '#fff',
            life: 0.18,
            size: 2,
          })
        }
        if (b.age > 0.18) {
          for (const e of this.actors) {
            if (e.dead) continue
            const d = dist2(e.x, e.z, b.x, b.z)
            if (d < b.pull && d > 4 && (e.broken > 0 || (!e.superArmor && this.dungeonId !== 'anton'))) {
              e.vx = ((b.x - e.x) / d) * 240
              e.vz = ((b.z - e.z) / d) * 240
              e.hitstun = Math.max(e.hitstun, 0.06)
            }
          }
        }
        if (b.life <= 0) {
          this.explode(b.x, b.z, b.explodeR, {
            coeff: b.coeff,
            element: 'elec',
            skillId: 'orb',
            heavy: true,
            shock: b.shock,
            launch: b.launch,
            knock: 24,
            hitstop: b.hitstop,
            shake: b.shake,
            hitstun: 0.3,
          })
          audio.explosion(false)
        }
        continue
      }
      if (b.kind === 'missile') this.steer(b, dt)
      if (b.skillId === 'grenade') {
        b.vy -= 1500 * dt
        if (b.y <= 6 && b.vy < 0) {
          this.explode(b.x, b.z, b.explodeR, {
            coeff: b.coeff, element: 'fire', skillId: 'grenade', heavy: true,
            launch: b.launch, knock: b.knock, hitstop: b.hitstop, shake: b.shake,
            hitstun: b.hitstun, burn: b.burn,
          })
          this.booms.push({ x: b.x, z: b.z, r: b.explodeR, life: 0.34, max: 0.34, color: '#ff8a3a' })
          this.dust(b.x, b.z, 6)
          audio.explosion(false)
          b.life = -1
          continue
        }
      }
      b.x += b.vx * dt
      b.z += b.vz * dt
      b.y += b.vy * dt
      this.touchBullet(b)
    }
    if (this.bullets.length > 90) this.bullets.splice(0, this.bullets.length - 90)
    this.bullets = this.bullets.filter((b) => b.life > 0 && b.x > -80 && b.x < ROOM_W + 80)
  }

  private steer(b: Bullet, dt: number): void {
    let best: Actor | null = null
    let bestD = 460
    for (const e of this.actors) {
      if (e.dead) continue
      const d = dist2(b.x, b.z, e.x, e.z)
      if (d < bestD) {
        bestD = d
        best = e
      }
    }
    if (!best) return
    const dx = best.x - b.x
    const dz = best.z - b.z
    const dy = best.y + 22 - b.y
    const d = Math.hypot(dx, dz, dy) || 1
    const sp = 420
    const k = Math.min(1, dt * 4.5)
    b.vx += ((dx / d) * sp - b.vx) * k
    b.vz += ((dz / d) * sp - b.vz) * k
    b.vy += ((dy / d) * sp - b.vy) * k
  }

  private touchBullet(b: Bullet): void {
    if (b.team === 'enemy') {
      const p = this.player
      if (Math.abs(b.x - p.x) < 16 && Math.abs(b.z - p.z) < 16 && p.y < 100) {
        this.hurtPlayer(b.flat, b.x)
        b.life = -1
      }
      return
    }
    for (const e of this.actors) {
      if (e.dead || b.hits.includes(e.id)) continue
      if (Math.abs(b.x - e.x) > b.radius + e.radius) continue
      if (Math.abs(b.z - e.z) > 27 + e.radius * 0.45) continue
      if (e.y > 168) continue
      b.hits.push(e.id)
      b.pierce -= 1
      this.hurtEnemy(e, {
        coeff: b.coeff,
        element: b.element,
        skillId: b.skillId,
        basic: b.basic,
        heavy: b.heavy,
        proc: b.proc,
        knock: b.knock,
        launch: b.launch,
        hitstun: b.hitstun,
        hitstop: b.hitstop,
        shake: b.shake,
        burn: b.burn,
        shock: b.shock,
      })
      this.fx({ x: e.x, z: e.z, y: e.y + 24, color: '#fff', life: 0.08, size: 3, vx: rand(-20, 20), vy: 20 })
      if (b.pierce <= 0) {
        b.life = -1
        break
      }
    }
  }

  private explode(x: number, z: number, radius: number, spec: HitSpec): void {
    for (const e of this.actors) {
      if (e.dead) continue
      const d = Math.hypot(e.x - x, (e.z - z) * 0.78)
      const air = ['hjustice','horb','hhammer','bmountain','brage','bcrash'].includes(spec.skillId) ? 320 : 140
      if (d <= radius + e.radius * 0.25 && e.y < air) {
        const fall = 1 - (d / Math.max(1, radius)) * 0.28
        if (spec.flat) {
          this.hurtEnemy(e, { ...spec, flat: Math.max(1, Math.round(spec.flat * fall)) })
        } else {
          this.hurtEnemy(e, { ...spec, coeff: (spec.coeff ?? 1) * fall })
        }
      }
    }
    const nuke = spec.skillId === 'nuke'
    const sun = spec.skillId === 'orb'
    const boomColor = spec.skillId.startsWith('b') ? '#e0112f' : nuke ? '#9be7ff' : sun ? '#ffd15a' : spec.element === 'elec' ? '#d7c2ff' : spec.element === 'light' ? '#fff3bf' : '#ffb15a'
    const style = nuke ? 'dome' : sun ? 'sun' : spec.skillId === 'cannon' ? 'blast' : spec.element === 'fire' ? 'fire' : undefined
    const boomLife = nuke ? 0.55 : sun ? 0.48 : 0.54
    if (!spec.skillId.startsWith('b')) this.booms.push({ x, z, r: radius, life: boomLife, max: boomLife, color: boomColor, style })
    if (nuke) {
      this.decals.push({ kind: 'shock', x, z, rx: radius, life: 0.45, max: 0.45, color: '#fff6d0' })
    }
    if (sun) {
      this.decals.push({ kind: 'scorch', x, z, rx: radius * 0.72, life: 2.1, max: 2.1, color: '#ff6a2a' })
    }
    if ((nuke || radius > 70) && spec.skillId !== 'cannon' && !spec.skillId.startsWith('b')) {
      this.booms.push({ x, z, r: radius * 0.55, life: 0.22, max: 0.22, color: '#fff6d0' })
    }
    if (nuke) {
      this.beams.push({
        x,
        z,
        y: 0,
        len: 240,
        dir: 1,
        thick: 16,
        life: 0.42,
        max: 0.42,
        color: '#f4fff8',
        tx: x,
        tz: z,
        vertical: true,
        style: 'pillar',
      })
    }
    const bits = nuke ? 22 : 12
    for (let i = 0; i < bits; i++) {
      this.fx({
        x,
        z,
        y: rand(4, nuke ? 50 : 30),
        vx: rand(-120, 120),
        vz: rand(-120, 120),
        vy: rand(40, nuke ? 260 : 160),
        color: spec.skillId.startsWith('b') ? (i % 3 ? '#c1122f' : '#ff6a5a') : spec.element === 'elec' ? '#d7c2ff' : spec.element === 'light' ? '#fff3bf' : '#ff9a3c',
        life: rand(0.2, nuke ? 0.6 : 0.45),
        size: nuke && i % 4 === 0 ? 4 : 3,
        g: 500,
      })
    }
    this.addHitstop(spec.hitstop ?? 0)
    this.addShake(spec.shake ?? 0.2)
  }

  private updateWarnings(dt: number): void {
    // 新怪预警带 ownerId：施放者死亡后未触发的预警立即清理，不留死后伤害。
    this.warnings = this.warnings.filter(
      (w) => w.fired || !w.ownerId || this.actors.some((a) => a.id === w.ownerId && !a.dead),
    )
    for (const w of this.warnings) {
      w.t += dt
      if (w.followPlayer && w.t < w.delay * 0.58) {
        w.x = this.player.x
        w.z = this.player.z
      }
      if (w.followId) {
        const a = this.actors.find((x) => x.id === w.followId)
        if (a && w.t < w.delay) {
          w.x = a.x
          w.z = a.z
        }
      }
      if (w.color === '#ffd36a' && !w.fired && Math.random() < 0.85) {
        const u = w.t / Math.max(0.01, w.delay)
        this.fx({
          x: w.x + rand(-6, 6),
          z: w.z,
          y: 20 + (1 - u) * 240,
          vx: rand(-18, 18),
          vy: rand(10, 36),
          color: Math.random() > 0.4 ? '#f4f1ea' : '#c8c4bc',
          life: 0.35,
          size: 4,
          round: true,
          g: -20,
        })
      }
      if (!w.fired && w.t >= w.delay) {
        w.fired = true
        w.onFire()
      }
    }
    this.warnings = this.warnings.filter((w) => w.t < w.delay + 0.25)
  }

  private updateLoots(dt: number): void {
    for (const l of this.loots) {
      l.age += dt
      l.vy -= GRAVITY * dt
      l.y += l.vy * dt
      if (l.y <= 0) {
        l.y = 0
        l.vy = 0
      }
      if ((l.item.rarity === 'epic' || l.item.rarity === 'unique') && Math.random() < 0.35) {
        this.fx({
          x: l.x + rand(-6, 6),
          z: l.z,
          y: rand(8, l.item.rarity === 'epic' ? 120 : 70),
          vy: rand(10, 40),
          color: l.item.rarity === 'epic' ? '#ffd36a' : '#ff8ad8',
          life: 0.35,
          size: 2,
        })
      }
    }
  }

  private updateRoom(dt: number): void {
    if (this.phase !== 'dungeon' || this.player.dead) return
    this.updateAntonMech(dt)
    const alive = this.actors.some((a) => a.team === 'enemy' && !a.dead && a.defId !== 'anton_orb' && a.id !== (this.antonData.cloneId ?? -1))
    if (this.riftState === 'inside') {
      this.riftT -= dt
      if (!alive) {
        this.riftReward()
        this.exitRift(true)
      } else if (this.riftT <= 0) {
        this.say('深渊裂缝崩塌，你被送回了原房间')
        this.exitRift(false)
      }
      return
    }
    if (!alive) {
      if (this.bossRoom) {
        if (!this.victoryStarted) this.startVictory()
      } else if (!this.portalOn) {
        this.portalOn = true
        this.gateArm = 0.45
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * 0.08)
        this.player.mp = Math.min(this.player.maxMp, this.player.mp + this.player.maxMp * 0.22)
        if (this.riftState === 'none' && this.roomIndex === this.riftRoom) {
          this.riftState = 'available'
          this.riftSeen = true
          this.say('深渊裂缝出现了！走近按 G 进入（可选），或走右侧传送门继续')
          audio.epic()
        } else {
          this.say('房间清除，传送门已开启')
        }
        audio.room()
      }
    }
    if (this.victoryStarted && this.victoryT > 0) {
      this.victoryT -= dt
      if (Math.random() < 0.5) {
        this.fx({
          x: this.player.x + rand(-80, 80),
          z: this.player.z + rand(-30, 30),
          y: rand(10, 80),
          vy: rand(20, 80),
          color: '#ffd36a',
          life: 0.5,
          size: 3,
        })
      }
      if (this.victoryT <= 0) {
        this.phase = 'reward'
        this.onChange()
      }
    }
    if (this.portalOn && !this.bossRoom) {
      const near = this.player.x > ROOM_W - 180 && Math.abs(this.player.z - 155) < 80
      if (near) {
        this.gateArm -= dt
        if (this.gateArm <= 0) this.enterRoom(this.roomIndex + 1)
      } else this.gateArm = Math.max(this.gateArm, 0.2)
    }
  }

  private updateCamera(dt: number): void {
    const target = clamp(this.player.x - 390, 0, Math.max(0, ROOM_W - VIEW_W))
    this.cam = lerp(this.cam, target, 1 - Math.pow(0.0012, dt))
  }

  private decayFx(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt
      p.vy -= p.g * dt
      p.x += p.vx * dt
      p.z += p.vz * dt
      p.y += p.vy * dt
    }
    this.particles = this.particles.filter((p) => p.life > 0)
    for (const t of this.texts) {
      t.life -= dt
      t.y += t.vy * dt
      t.vy -= 20 * dt
    }
    this.texts = this.texts.filter((t) => t.life > 0)
    for (const a of this.arcs) a.life -= dt
    this.arcs = this.arcs.filter((a) => a.life > 0)
    for (const b of this.beams) b.life -= dt
    this.beams = this.beams.filter((b) => b.life > 0)
    for (const b of this.booms) b.life -= dt
    this.booms = this.booms.filter((b) => b.life > 0)
    for (const s of this.spriteFx) s.life -= dt
    for (const h of this.holyFx) h.life -= dt
    this.holyFx = this.holyFx.filter((h) => h.life > 0)
    this.spriteFx = this.spriteFx.filter((s) => s.life > 0)
    for (const g of this.ghosts) g.life -= dt
    this.ghosts = this.ghosts.filter((g) => g.life > 0)
  }

  private enterRoom(index: number): void {
    const room = this.route[index]
    if (!room) return
    this.roomIndex = index
    this.roomName = room.name
    this.bossRoom = !!room.boss
    this.portalOn = false
    this.roomTime = 0
    this.bullets = []
    this.warnings = []
    this.actors = []
    this.loots = []
    this.particles = []
    this.texts = []
    this.booms = []
    this.arcs = []
    this.ghosts = []
    this.beams = []
    this.decals = []
    this.spriteFx = []
    this.holyFx = []
    this.orbital = null
    this.missileQ = []
    this.action = null
    this.nenCharge = null
    this.voidZones = []
    this.tempestZones = []
    // 裂缝只在刷出它的房间可用：走传送门离开即放弃（此前 available 跨房残留，
    // 可在后续房/Boss 房按 G 删怪跳房甚至软锁）。
    if (this.riftState === 'available') this.riftState = 'done'
    audio.setFlame(false)
    audio.setCharge(false, 0)
    this.player.x = 230
    this.player.z = 150
    this.player.y = 0
    this.player.vx = 0
    this.player.vz = 0
    this.player.vy = 0
    this.player.hitstun = 0
    this.fade = 1
    this.cam = clamp(this.player.x - 390, 0, ROOM_W - VIEW_W)
    for (const s of room.spawns) this.spawnEnemy(s.id, s.x, s.z)
    if (room.notice) this.say(room.notice)
    if (index > 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * 0.08)
      this.player.mp = Math.min(this.player.maxMp, this.player.mp + this.player.maxMp * 0.2)
    }
    this.initAntonMech(room.mech)
  }

  /** 安图恩机制房初始化（按 86 版旧攻略原版机制单人化）。 */
  private initAntonMech(mech?: string): void {
    this.antonMechT = 0
    this.antonMech = this.dungeonId === 'anton' ? (mech ?? '') : ''
    this.antonPhase = ''
    this.antonSub = ''
    this.antonSubT = 0
    this.antonCount = 0
    this.antonWord = ''
    this.antonWordT = 0
    this.antonLock = 0.75
    this.antonData = {}
    this.antonCircles = []
    this.antonShield = new Set()
    this.antonVuln = new Map()
    this.antonOrbs = []
    this.antonSafe = null
    if (this.dungeonId !== 'anton' || !mech) return
    const byDef = (id: string) => this.actors.find((a) => a.defId === id && !a.dead)
    if (mech === 'devour') {
      const boss = byDef('anton_devour')
      if (boss) this.antonShield.add(boss.id)
      this.antonPhase = 'orbs'
      this.antonMechT = 16
      this.antonSubT = 9
      this.spawnAntonOrbs()
      this.say('吞噬魔超级护甲！打碎三颗属性球，只留一颗让他吃掉破防（他会走向最近的球）')
    } else if (mech === 'tremor') {
      this.antonPhase = 'fight'
      this.antonMechT = 9
      this.antonSubT = 5
      this.say('毁灭之塔伊奥利：闪光变白时背对他；血球出现打碎一颗躲进那个角落！')
    } else if (mech === 'gate') {
      const creep = byDef('anton_creef')
      const krat = byDef('anton_krat')
      if (creep) this.antonShield.add(creep.id)
      if (krat) this.antonShield.add(krat.id)
      this.antonPhase = 'zombies'
      this.antonMechT = 34
      this.antonCircles = [
        { x: 420, z: 150, word: '', label: '左光阵' },
        { x: 1680, z: 150, word: '', label: '右光阵' },
      ]
      this.spawnGateCrystals()
      this.say('火焰之克瑞夫无敌读条中！打碎左右光阵的封印水晶点亮双阵他才破防（无需搬运，僵尸只是干扰）；克拉特在后方守门')
    } else if (mech === 'energy') {
      const boss = byDef('anton_egale')
      if (boss) { this.antonShield.add(boss.id); this.antonData.egaleMax0 = boss.maxHp }
      this.antonPhase = 'pillars'
      this.antonMechT = 60
      this.antonSubT = 8
      this.say('吞噬之厄伽勒被能量护盾保护！击碎传送柱削他的血（每根 -13%），小心他的抱摔与冲锋撞墙')
    } else if (mech === 'hatch') {
      const worm = byDef('anton_worm')
      if (worm) this.antonShield.add(worm.id)
      this.antonPhase = 'stalk'
      this.antonMechT = 7
      this.say('熔岩虫无敌！先杀熔岩巨龟留龟壳掩体（场景物，无需搬运），再站到龟壳后引他冲锋撞壳破防')
    } else if (mech === 'matega') {
      const boss = byDef('anton_matega')
      if (boss) this.antonShield.add(boss.id)
      this.antonPhase = 'shield'
      this.antonMechT = 6
      this.antonCircles = [600, 1050, 1500].map((x) => ({ x, z: 150, word: '', label: '字阵' }))
      this.say('玛特伽反伤罩！他出拳瞬间打中他得字印（金土血风轮换，字印在身上），站进三个字阵自动放入同字召精英，杀精英破防')
    } else if (mech === 'heart') {
      this.antonMechT = 10
      this.antonPhase = 'weak'
      this.antonSubT = 6
      const boss = byDef('anton_heart')
      if (boss) this.antonVuln.set(boss.id, 1.3)
      this.say('安图恩的心脏弱点暴露中！熔岩甲壳期躲红圈与脉冲')
    }
  }

  /** 四角属性球（火冰光暗）：可攻击打碎，吞噬魔吃掉最后一颗破防。 */
  private spawnAntonOrbs(): void {
    const defs = [
      { x: 220, z: 70, label: '火', color: '#ff7a3a' },
      { x: 220, z: 240, label: '冰', color: '#7ee7ff' },
      { x: 1880, z: 70, label: '光', color: '#ffe14a' },
      { x: 1880, z: 240, label: '暗', color: '#c99aff' },
    ]
    for (const d of defs) {
      this.spawnEnemy('anton_orb', d.x, d.z)
      const orb = this.actors[this.actors.length - 1]
      orb.name = `${d.label}属性球`
      orb.tint = d.color
      orb.hp = orb.maxHp = 36400
      orb.y = 40
      this.antonOrbs.push({ x: d.x, z: d.z, label: d.label, color: d.color, kind: 'element', id: orb.id })
    }
  }

  /**
   * 擎天光阵封印水晶（替代原版搬僵尸进光阵）：左右光阵各一颗，
   * 用普通攻击/技能打碎即点亮对应光阵，无需搬运/抓取/投掷。
   * 僵尸只作干扰清场，不再是点亮条件。
   */
  private spawnGateCrystals(): void {
    // 先清掉上一轮残留水晶，避免重置时重复生成。
    const stale = new Set(this.antonOrbs.filter((o) => o.kind === 'crystal').map((o) => o.id))
    if (stale.size) this.actors = this.actors.filter((a) => !stale.has(a.id))
    this.antonOrbs = this.antonOrbs.filter((o) => o.kind !== 'crystal')
    for (const c of this.antonCircles) {
      if (c.word === 'lit') continue
      this.spawnEnemy('anton_orb', c.x, c.z)
      const crystal = this.actors[this.actors.length - 1]
      crystal.name = `${c.label}封印水晶`
      crystal.tint = '#ffe14a'
      crystal.hp = crystal.maxHp = 50400
      crystal.y = 40
      this.antonOrbs.push({ x: c.x, z: c.z, label: c.label, color: '#ffe14a', kind: 'crystal', id: crystal.id })
    }
  }

  /**
   * 玛特伽锁血下限：打字/精英阶段钳在当前段（75/50/25%），
   * 破防窗口只能打到下一段（段-25%），属性阶段无钳制。
   * 此前破防期无钳制，毕业装一个窗口可直接击杀跳过后续打字循环。
   */
  private mategaFloor(e: Actor): number {
    if (e.defId !== 'anton_matega') return 0
    if (this.antonPhase === 'shield' || this.antonPhase === 'elite') return Math.round(e.maxHp * this.antonLock)
    if (this.antonPhase === 'broken') return Math.round(e.maxHp * Math.max(0, this.antonLock - 0.25))
    return 0
  }

  /** 机制惩罚真伤：按最大生命百分比结算（防御不减免，无敌帧可躲）。 */
  private antonPunish(pct: number, fromX: number, label: string): void {
    const p = this.player
    this.floatText(p.x, p.z, p.y + 96, label, '#ff5a3a', 20)
    this.hurtPlayer(Math.round(p.maxHp * pct), fromX, true)
  }

  /**
   * 安图恩机制驱动（updateRoom 每帧调用）。按 86 版旧攻略原版机制单人化：
   * 黑雾吃球 / 震颤闪光+血球+黑洞 / 擎天打碎光阵水晶+凝视+闪电牢笼 / 能量拆柱+骗抱+撞墙 /
   * 孵化熔岩虫撞龟壳 / 火山打字金土血风+反伤罩+锁血段 / 心脏弱点窗口。
   * 必须走机制：护盾期几乎免伤，惩罚真伤 35–50%，精英技能 atk×2.2–3。
   */
  private updateAntonMech(dt: number): void {
    if (this.dungeonId !== 'anton') return
    const mech = this.route[this.roomIndex]?.mech
    if (!mech) return
    if (!this.actors.some((a) => a.team === 'enemy' && !a.dead && a.defId !== 'anton_orb' && a.id !== (this.antonData.cloneId ?? -1))) {
      // 清房残留清理：机制球/水晶/分身/光阵字阵/残留红圈不能留在传送门阶段
      // 继续显示或伤人（分身此前在克拉特死后仍存活且被当作克拉特本体驱动凝视/牢笼）。
      this.actors = this.actors.filter((a) => a.defId !== 'anton_orb' && a.id !== (this.antonData.cloneId ?? -1))
      this.antonSafe = null
      this.antonOrbs = []
      this.antonCircles = []
      this.antonWord = ''
      this.antonSub = ''
      this.antonShield.clear()
      this.antonVuln.clear()
      this.warnings = []
      return
    }
    const p = this.player
    const byDef = (id: string) => this.actors.find((a) => a.defId === id && !a.dead)
    const byId = (id: number) => this.actors.find((a) => a.id === id && !a.dead)
    if (this.antonMechT > 0) this.antonMechT -= dt
    if (this.antonSubT > 0) this.antonSubT -= dt
    // 血球条目必须保留到爆炸结算：震颤靠「已打碎的血球」判定安全角落，
    // 此前这里先把死球条目滤掉，broken 恒为空，打碎躲角落也照样吃 50% 真伤。
    this.antonOrbs = this.antonOrbs.filter((o) => byId(o.id) || o.kind === 'blood')
    const warnAt = (x: number, z: number, rx: number, rz: number, delay: number, color: string, onFire: () => void) =>
      this.warn({ x, z, rx, rz, delay, followPlayer: false, followId: 0, color, onFire })
    const skillHit = (boss: Actor, coeff: number, x: number, z: number, r: number) => {
      if (p.y < 60 && dist2(p.x, p.z, x, z) < r) this.hurtPlayer(Math.round(boss.atk * coeff), boss.x)
    }

    if (mech === 'devour') {
      const boss = byDef('anton_devour')
      if (!boss) { this.antonOrbs = []; return }
      const orbs = this.antonOrbs.filter((o) => o.kind === 'element' && byId(o.id))
      // 红球（原版：近身触发，限时不打爆黑雾蔓延全屏爆炸）
      const red = this.antonOrbs.find((o) => o.kind === 'red')
      if (red && !byId(red.id)) this.antonOrbs = this.antonOrbs.filter((o) => o !== red)
      else if (red && (this.antonData.redT = (this.antonData.redT ?? 6) - dt) <= 0) {
        const actor = byId(red.id)
        if (actor) this.killEnemy(actor)
        this.antonOrbs = this.antonOrbs.filter((o) => o !== red)
        this.flash = Math.max(this.flash, 0.6); this.addShake(0.8); audio.explosion(true)
        this.antonPunish(0.45, boss.x, '红球爆炸·黑雾蔓延！')
      }
      if (this.antonPhase === 'orbs') {
        // 8 秒后吞噬魔走向最近的属性球准备吃球：玩家要先打碎其余三颗。
        if (this.antonMechT <= 8 && orbs.length) {
          const target = orbs.reduce((a, b) => (dist2(a.x, a.z, boss.x, boss.z) < dist2(b.x, b.z, boss.x, boss.z) ? a : b))
          const d = dist2(target.x, target.z, boss.x, boss.z) || 1
          boss.x += ((target.x - boss.x) / d) * 150 * dt
          boss.z += ((target.z - boss.z) / d) * 150 * dt
          boss.facing = target.x >= boss.x ? 1 : -1
          if (d < 84) {
            const actor = byId(target.id)
            if (actor) this.killEnemy(actor)
            this.antonOrbs = this.antonOrbs.filter((o) => o.id !== target.id)
            if (orbs.length === 1) {
              this.antonPhase = 'broken'
              this.antonMechT = 12
              this.antonShield.delete(boss.id)
              this.antonVuln.set(boss.id, 1.35)
              this.floatText(boss.x, boss.z, boss.y + boss.height + 30, `吃下${target.label}球·破防！`, '#ffe14a', 22)
              this.say(`吞噬魔吃下${target.label}属性球，${target.label}抗 -1500！12 秒全力输出`)
              audio.break()
            } else {
              boss.hp = Math.min(boss.maxHp, boss.hp + boss.maxHp * 0.04)
              this.say(`吞噬魔吃错球回血了！先打碎三颗，只留一颗给他吃`)
              for (const o of orbs) { const a = byId(o.id); if (a && o.id !== target.id) this.killEnemy(a) }
              this.antonOrbs = this.antonOrbs.filter((o) => o.kind !== 'element')
              this.spawnAntonOrbs()
              this.antonMechT = 16
            }
          }
        }
        if (!orbs.length && this.antonPhase === 'orbs') {
          // 四颗全打碎：重新刷球并喷火惩罚拖延。
          this.spawnAntonOrbs()
          this.antonMechT = 16
          this.say('属性球全碎了！留一颗给吞噬魔吃才能破防')
        }
      } else if (this.antonPhase === 'broken' && this.antonMechT <= 0) {
        this.antonPhase = 'orbs'
        this.antonMechT = 16
        this.antonShield.add(boss.id)
        this.antonVuln.delete(boss.id)
        this.spawnAntonOrbs()
        this.say('吞噬魔恢复超级护甲，再打碎三颗属性球！')
      }
      // 精英技能循环：喷火 / 旋风吸人 / 暴走火车 / 红球
      if (this.antonSubT <= 0 && boss.broken <= 0) {
        const cycle = (this.antonCount = (this.antonCount + 1) % 4)
        this.antonSubT = 9
        if (cycle === 0) {
          const fx = boss.x + boss.facing * 230
          this.floatText(boss.x, boss.z, boss.y + boss.height + 24, '喷火！', '#ff9a5a', 18)
          warnAt(fx, boss.z, 250, 84, 0.85, '#ff7a3a', () => skillHit(boss, 2.6, fx, boss.z, 260))
        } else if (cycle === 1) {
          this.antonSub = 'vortex'; this.antonData.vortexT = 2.6
          this.say('吞噬魔旋风吸人！跑开或站他背后，吸到中心扣半血')
        } else if (cycle === 2) {
          const dir = p.x >= boss.x ? 1 : -1
          this.floatText(boss.x, boss.z, boss.y + boss.height + 24, '暴走火车！', '#ff9a5a', 18)
          warnAt(boss.x + dir * 420, boss.z, 460, 62, 0.8, '#ff5a3a', () => {
            boss.x = clamp(boss.x + dir * 620, 120, ROOM_W - 120)
            skillHit(boss, 2.3, boss.x, boss.z, 190)
          })
        } else if (!red) {
          this.spawnEnemy('anton_orb', boss.x + boss.facing * 150, boss.z)
          const actor = this.actors[this.actors.length - 1]
          actor.name = '红球'; actor.tint = '#ff3a3a'; actor.hp = actor.maxHp = 25200; actor.y = 40
          this.antonOrbs.push({ x: actor.x, z: actor.z, label: '红球', color: '#ff5a3a', kind: 'red', id: actor.id })
          this.antonData.redT = 6
          this.say('吞噬魔吐出红球！6 秒内打爆它，否则黑雾爆炸')
          audio.warn()
        }
      }
      if (this.antonSub === 'vortex') {
        const d = dist2(p.x, p.z, boss.x, boss.z) || 1
        if (d < 620 && p.y < 70) { p.x += ((boss.x - p.x) / d) * 330 * dt; p.z += ((boss.z - p.z) / d) * 330 * dt }
        if ((this.antonData.vortexT -= dt) <= 0) {
          this.antonSub = ''
          if (dist2(p.x, p.z, boss.x, boss.z) < 150) {
            boss.hp = Math.min(boss.maxHp, boss.hp + boss.maxHp * 0.03)
            this.antonPunish(0.35, boss.x, '被旋风吸住！')
          }
        }
      }
    } else if (mech === 'tremor') {
      const boss = byDef('anton_taioli')
      if (!boss) return
      const enrage = boss.hp < boss.maxHp * 0.3
      if (this.antonPhase === 'fight') {
        if (this.antonSubT <= 0) {
          this.antonSubT = enrage ? 4.5 : 6.5
          const fx = boss.x + boss.facing * 300
          this.floatText(boss.x, boss.z, boss.y + boss.height + 24, '毁灭直拳！', '#ff9a5a', 17)
          warnAt(fx, boss.z, 330, 56, 0.75, '#ff5a3a', () => skillHit(boss, 2.4, fx, boss.z, 340))
          if (enrage) warnAt(p.x, p.z, 120, 70, 0.9, '#c99aff', () => skillHit(boss, 2.0, p.x, p.z, 130))
        }
        if (this.antonMechT <= 0) {
          const cycle = (this.antonCount = (this.antonCount + 1) % 3)
          if (cycle === 0) {
            this.antonPhase = 'flash'; this.antonMechT = 2.2
            this.say('塔伊奥利全身变亮！变到最白时背对他，否则眩晕')
            audio.warn()
          } else if (cycle === 1) {
            this.antonPhase = 'blood'; this.antonMechT = 9
            for (const [x, z] of [[260, 80], [260, 240], [1840, 80], [1840, 240]] as const) {
              this.spawnEnemy('anton_orb', x, z)
              const actor = this.actors[this.actors.length - 1]
              actor.name = '血球'; actor.tint = '#ff3a5a'; actor.hp = actor.maxHp = 28000; actor.y = 40
              this.antonOrbs.push({ x, z, label: '血球', color: '#ff5a7a', kind: 'blood', id: actor.id })
            }
            this.say('四颗血球！打碎一颗并躲进那个角落，其余爆炸')
            audio.warn()
          } else {
            this.antonPhase = 'hole'; this.antonMechT = 3
            this.say('超级黑暗禁域！黑洞吸人，跑出吸力范围')
            audio.warn()
          }
        }
      } else if (this.antonPhase === 'flash' && this.antonMechT <= 0) {
        this.flash = Math.max(this.flash, 0.85)
        const facingBoss = Math.sign(boss.x - p.x || 1) === p.facing
        if (facingBoss && p.y < 80) {
          p.hitstun = Math.max(p.hitstun, 1.1)
          this.antonPunish(0.2, boss.x, '闪瞎眼·眩晕！')
        } else this.floatText(p.x, p.z, p.y + 90, '背对躲闪成功', '#8dff9a', 16)
        this.antonPhase = 'fight'; this.antonMechT = enrage ? 7 : 9
      } else if (this.antonPhase === 'blood') {
        const alive = this.antonOrbs.filter((o) => o.kind === 'blood' && byId(o.id))
        if (this.antonMechT <= 0) {
          const broken = this.antonOrbs.filter((o) => o.kind === 'blood' && !byId(o.id))
          for (const o of alive) { const a = byId(o.id); if (a) this.killEnemy(a) }
          this.flash = Math.max(this.flash, 0.6); this.addShake(0.8); audio.explosion(true)
          if (!broken.length) {
            boss.hp = Math.min(boss.maxHp, boss.hp + boss.maxHp * 0.05)
            this.antonPunish(0.5, boss.x, '血球全屏爆炸！')
          } else if (!broken.some((o) => dist2(p.x, p.z, o.x, o.z) < 300)) {
            this.antonPunish(0.5, boss.x, '没躲进血球角落！')
          } else this.floatText(p.x, p.z, p.y + 90, '血球角落安全', '#8dff9a', 16)
          this.antonOrbs = this.antonOrbs.filter((o) => o.kind !== 'blood')
          this.antonPhase = 'fight'; this.antonMechT = enrage ? 7 : 9
        }
      } else if (this.antonPhase === 'hole') {
        const d = dist2(p.x, p.z, boss.x, boss.z) || 1
        if (d < 700 && p.y < 70) { p.x += ((boss.x - p.x) / d) * 380 * dt; p.z += ((boss.z - p.z) / d) * 380 * dt }
        if (this.antonMechT <= 0) {
          if (dist2(p.x, p.z, boss.x, boss.z) < 170) this.antonPunish(0.4, boss.x, '被黑洞吞没！')
          this.antonPhase = 'fight'; this.antonMechT = enrage ? 7 : 9
        }
      }
    } else if (mech === 'gate') {
      const creep = byDef('anton_creef')
      // 分身与本体同 defId：本体死后 byDef 会把分身当克拉特继续驱动凝视/牢笼，必须排除。
      const krat = this.actors.find((a) => a.defId === 'anton_krat' && !a.dead && a.id !== (this.antonData.cloneId ?? -1))
      if (this.antonPhase === 'zombies' && creep) {
        const lit = this.antonCircles.filter((c) => c.word === 'lit').length
        if (lit >= 2) {
          this.antonPhase = 'creepBroken'; this.antonMechT = 14
          this.antonShield.delete(creep.id)
          this.antonVuln.set(creep.id, 1.35)
          this.floatText(creep.x, creep.z, creep.y + creep.height + 30, '光阵点亮·克瑞夫破防！', '#ffe14a', 21)
          this.say('两光阵都亮了！14 秒内击杀火焰之克瑞夫')
          audio.break()
        } else if (this.antonMechT <= 0) {
          this.flash = Math.max(this.flash, 0.6); this.addShake(0.8); audio.explosion(true)
          this.antonPunish(0.5, creep.x, '读条结束·火球降临！')
          for (const c of this.antonCircles) c.word = ''
          this.spawnGateCrystals()
          this.antonMechT = 34
          const zombies = this.actors.filter((a) => a.defId === 'anton_zombie' && !a.dead).length
          for (let i = zombies; i < 6; i++) this.spawnEnemy('anton_zombie', 760 + i * 110, 90 + (i % 3) * 60)
          this.say('光阵熄灭！重新打碎左右封印水晶点亮双阵')
        }
        if (this.antonSubT <= 0) {
          this.antonSubT = 8
          const fx = creep.x + creep.facing * 240
          warnAt(fx, creep.z, 270, 70, 0.8, '#ff7a3a', () => skillHit(creep, 2.4, fx, creep.z, 280))
        }
      } else if (this.antonPhase === 'creepBroken' || (this.antonPhase === 'zombies' && !creep)) {
        // 克瑞夫在读条期被强杀（护盾期 12% 伤害毕业装可打穿）也要进克拉特阶段，
        // 此前阶段卡在 zombies、克拉特永久护盾，机制软锁。
        if (!creep) {
          this.antonPhase = 'krat'; this.antonSubT = 7
          if (krat) {
            this.antonShield.delete(krat.id)
            this.spawnEnemy('anton_krat', krat.x - 260, krat.z)
            const clone = this.actors[this.actors.length - 1]
            clone.name = '克拉特的分身'; clone.hp = clone.maxHp = Math.round(krat.maxHp * 0.3); clone.tint = '#9ad7ff'
            this.antonShield.add(clone.id)
            this.antonData.cloneId = clone.id
          }
          this.say('克瑞夫已死！守门将克拉特破盾，分身无敌干扰；睁眼凝视时保持移动')
          audio.break()
        } else if (this.antonMechT <= 0) {
          this.antonPhase = 'zombies'; this.antonMechT = 34
          this.antonShield.add(creep.id); this.antonVuln.delete(creep.id)
          for (const c of this.antonCircles) c.word = ''
          this.spawnGateCrystals()
          const zombies = this.actors.filter((a) => a.defId === 'anton_zombie' && !a.dead).length
          for (let i = zombies; i < 6; i++) this.spawnEnemy('anton_zombie', 760 + i * 110, 90 + (i % 3) * 60)
          this.say('克瑞夫恢复无敌！重新打碎封印水晶点亮双阵')
        }
      } else if (this.antonPhase === 'krat' && krat) {
        // 闪电牢笼：半血触发，能量球飞向克拉特，打碎防回血。
        const cage = this.antonOrbs.find((o) => o.kind === 'cage')
        if (!cage && !this.antonData.cageDone && krat.hp < krat.maxHp * 0.5) {
          this.antonData.cageDone = 1
          this.spawnEnemy('anton_orb', p.x, p.z)
          const actor = this.actors[this.actors.length - 1]
          actor.name = '闪电能量球'; actor.tint = '#7ee7ff'; actor.hp = actor.maxHp = 22400; actor.y = 50
          this.antonOrbs.push({ x: p.x, z: p.z, label: '能量球', color: '#7ee7ff', kind: 'cage', id: actor.id })
          this.say('闪电牢笼！能量球飞向克拉特，打碎它防他回血')
          audio.warn()
        }
        if (cage) {
          const actor = byId(cage.id)
          if (!actor) this.antonOrbs = this.antonOrbs.filter((o) => o !== cage)
          else {
            const d = dist2(krat.x, krat.z, actor.x, actor.z) || 1
            actor.x += ((krat.x - actor.x) / d) * 150 * dt
            actor.z += ((krat.z - actor.z) / d) * 150 * dt
            cage.x = actor.x; cage.z = actor.z
            if (d < 90) {
              this.killEnemy(actor)
              this.antonOrbs = this.antonOrbs.filter((o) => o !== cage)
              krat.hp = Math.min(krat.maxHp, krat.hp + krat.maxHp * 0.15)
              this.floatText(krat.x, krat.z, krat.y + krat.height + 24, '吸收能量回血！', '#7ee7ff', 18)
            }
          }
        }
        // 地狱之眼凝视：保持移动，站桩持续掉血。
        if (this.antonSub === 'gaze') {
          const moved = dist2(p.x, p.z, this.antonData.gazeX ?? p.x, this.antonData.gazeZ ?? p.z)
          if (moved > 70) { this.antonData.gazeX = p.x; this.antonData.gazeZ = p.z; this.antonData.stillT = 0 }
          else if ((this.antonData.stillT = (this.antonData.stillT ?? 0) + dt) > 1.1) {
            this.antonData.stillT = 0
            this.antonPunish(0.18, krat.x, '被凝视灼伤！保持移动')
          }
          if ((this.antonData.gazeT -= dt) <= 0) { this.antonSub = ''; this.antonSubT = 9 }
        } else if (this.antonSubT <= 0) {
          this.antonSub = 'gaze'; this.antonData.gazeT = 4
          this.antonData.gazeX = p.x; this.antonData.gazeZ = p.z; this.antonData.stillT = 0
          this.floatText(krat.x, krat.z, krat.y + krat.height + 24, '守门将睁大了双眼！', '#c99aff', 18)
          this.say('地狱之眼凝视中：持续移动，站桩掉血！')
          audio.warn()
        }
      }
    } else if (mech === 'energy') {
      const boss = byDef('anton_egale')
      if (!boss) return
      const pillars = this.actors.filter((a) => a.defId === 'anton_pillar' && !a.dead)
      // 爆发计时只在 pillars 阶段结算：broken 窗口的 antonMechT 是破防倒计时，
      // 此前窗口结束帧先触发能量爆发真伤、再把窗口拖成 60 秒虚弱。
      if (pillars.length && this.antonPhase === 'pillars' && this.antonMechT <= 0) {
        this.antonMechT = 60
        this.flash = Math.max(this.flash, 0.6); this.addShake(0.8); audio.explosion(true)
        this.antonPunish(0.4, boss.x, '能量爆发！')
      }
      if (this.antonSub === 'charging') {
        const dir = this.antonData.chargeDir ?? -1
        boss.x += dir * 880 * dt
        boss.facing = dir as 1 | -1
        if (!this.antonData.chargeHit && Math.abs(p.z - boss.z) < 70 && Math.abs(p.x - boss.x) < 110 && p.y < 70) {
          this.antonData.chargeHit = 1
          this.hurtPlayer(Math.round(boss.atk * 2.8), boss.x)
        }
        if (boss.x <= 150 || boss.x >= ROOM_W - 150) {
          boss.x = clamp(boss.x, 150, ROOM_W - 150)
          this.antonSub = ''
          if (!this.antonData.chargeHit) {
            // 撞墙破防窗口必须真的去盾（此前柱子还在时护盾不摘，窗口只有 0.12×1.35）。
            this.antonData.pillarT = this.antonMechT
            this.antonPhase = 'broken'; this.antonMechT = 8
            this.antonShield.delete(boss.id)
            this.antonVuln.set(boss.id, 1.35)
            boss.broken = Math.max(boss.broken, 3)
            this.floatText(boss.x, boss.z, boss.y + boss.height + 30, '撞墙眩晕·破防！', '#ffe14a', 21)
            this.say('厄伽勒冲锋撞墙！8 秒输出窗口')
            audio.break()
          } else this.say('被厄伽勒撞飞了！下次横向躲开让他撞墙')
          this.antonSubT = 8
        }
      } else if (this.antonPhase === 'broken' && this.antonMechT <= 0) {
        this.antonPhase = pillars.length ? 'pillars' : 'free'
        this.antonVuln.delete(boss.id)
        if (pillars.length) {
          this.antonShield.add(boss.id)
          this.antonMechT = this.antonData.pillarT ?? 60
        }
      } else if (this.antonSubT <= 0 && boss.broken <= 0) {
        const cycle = (this.antonCount = (this.antonCount + 1) % 3)
        this.antonSubT = 9
        if (cycle === 0) {
          const gx = p.x, gz = p.z
          this.floatText(boss.x, boss.z, boss.y + boss.height + 24, '厄伽勒伸手抱人！', '#ff9a5a', 17)
          warnAt(gx, gz, 130, 76, 0.95, '#ff5a3a', () => {
            if (dist2(p.x, p.z, gx, gz) < 140 && p.y < 70) this.antonPunish(0.45, boss.x, '被抱摔！')
            else this.floatText(p.x, p.z, p.y + 90, '骗抱成功', '#8dff9a', 16)
          })
        } else if (cycle === 1) {
          const dir = p.x >= boss.x ? 1 : -1
          this.floatText(boss.x, boss.z, boss.y + boss.height + 24, '厄伽勒蓄力冲锋！', '#ff9a5a', 17)
          warnAt(boss.x + dir * 500, boss.z, 540, 60, 0.9, '#ff5a3a', () => {
            this.antonSub = 'charging'
            this.antonData.chargeDir = dir
            this.antonData.chargeHit = 0
          })
        } else if (boss.hp < boss.maxHp * 0.45) {
          this.floatText(boss.x, boss.z, boss.y + boss.height + 24, '厄伽勒睁眼了！背对他', '#c99aff', 17)
          this.antonData.eyeT = 1.6
          this.antonSub = 'eye'
          audio.warn()
        } else {
          const fx = boss.x + boss.facing * 220
          warnAt(fx, boss.z, 240, 80, 0.8, '#ffb15a', () => skillHit(boss, 2.5, fx, boss.z, 250))
        }
      }
      if (this.antonSub === 'eye' && (this.antonData.eyeT -= dt) <= 0) {
        this.antonSub = ''
        if (Math.sign(boss.x - p.x || 1) === p.facing && p.y < 80) {
          boss.hp = Math.min(boss.maxHp, boss.hp + boss.maxHp * 0.08)
          this.antonPunish(0.35, boss.x, '与厄伽勒对视！')
        } else this.floatText(p.x, p.z, p.y + 90, '背对躲眼成功', '#8dff9a', 16)
      }
    } else if (mech === 'hatch') {
      const worm = byDef('anton_worm')
      if (!worm) return
      const turtle = byDef('anton_turtle')
      const shell = this.antonCircles[0]
      if (this.antonPhase === 'stalk') {
        if (this.antonSubT <= 0) {
          this.antonSubT = 7
          warnAt(p.x, p.z, 130, 72, 0.9, '#8dff9a', () => skillHit(worm, 2.2, p.x, p.z, 140))
        }
        if (this.antonMechT <= 0) {
          this.antonPhase = 'chargeWarn'; this.antonMechT = 1.1
          this.antonData.lockX = p.x; this.antonData.lockZ = p.z
          this.say(turtle ? '熔岩虫锁定冲锋！先杀巨龟留壳' : '熔岩虫锁定冲锋！站到龟壳后引他撞壳')
          audio.warn()
        }
      } else if (this.antonPhase === 'chargeWarn' && this.antonMechT <= 0) {
        this.antonPhase = 'charging'; this.antonMechT = 2.2
        this.antonData.chargeHit = 0
      } else if (this.antonPhase === 'charging') {
        const tx = this.antonData.lockX ?? p.x, tz = this.antonData.lockZ ?? p.z
        const d = dist2(tx, tz, worm.x, worm.z) || 1
        worm.x += ((tx - worm.x) / d) * 860 * dt
        worm.z += ((tz - worm.z) / d) * 860 * dt
        worm.facing = tx >= worm.x ? 1 : -1
        if (!this.antonData.chargeHit && Math.abs(p.z - worm.z) < 76 && Math.abs(p.x - worm.x) < 120 && p.y < 70) {
          this.antonData.chargeHit = 1
          this.hurtPlayer(Math.round(worm.atk * 3), worm.x)
        }
        if (shell && dist2(worm.x, worm.z, shell.x, shell.z) < 150) {
          this.antonPhase = 'broken'; this.antonMechT = 9
          this.antonShield.delete(worm.id)
          this.antonVuln.set(worm.id, 1.4)
          worm.broken = Math.max(worm.broken, 3.5)
          this.antonCircles = []
          this.floatText(worm.x, worm.z, worm.y + worm.height + 30, '撞上龟壳·破防！', '#ffe14a', 21)
          this.say('熔岩虫撞壳眩晕！9 秒全力输出')
          audio.break()
        } else if (d < 60 || this.antonMechT <= 0) {
          this.antonPhase = 'stalk'; this.antonMechT = 7
          if (!shell) this.say('没龟壳撞不破防！先杀熔岩巨龟')
        }
      } else if (this.antonPhase === 'broken' && this.antonMechT <= 0) {
        this.antonPhase = 'stalk'; this.antonMechT = 7
        this.antonShield.add(worm.id)
        this.antonVuln.delete(worm.id)
        if (!byDef('anton_turtle')) this.spawnEnemy('anton_turtle', 620, 150)
        this.say('熔岩虫恢复无敌！再杀巨龟引撞壳')
      }
    } else if (mech === 'matega') {
      const boss = byDef('anton_matega')
      if (!boss) return
      // 字跟随轮换（金土血风）
      if (this.antonWord) {
        if ((this.antonWordT -= dt) <= 0) {
          this.antonWord = ''
          this.say('字消散了！再等出拳窗口打字')
        } else if ((this.antonData.wordCycleT = (this.antonData.wordCycleT ?? 1.1) - dt) <= 0) {
          this.antonData.wordCycleT = 1.1
          const words = ['金', '土', '血', '风']
          this.antonWord = words[(words.indexOf(this.antonWord) + 1) % 4]
        }
        const circle = this.antonCircles.find((c) => !c.word && dist2(p.x, p.z, c.x, c.z) < 120)
        // 精英/属性阶段不再接受放字：否则残留字印可在属性阶段再召唤精英、阶段回退。
        if (circle && this.antonWord && this.antonPhase !== 'elite' && this.antonPhase !== 'phase2') {
          circle.word = this.antonWord
          this.floatText(circle.x, circle.z, 110, `放入「${circle.word}」`, '#ffe14a', 19)
          this.antonWord = ''
          const filled = this.antonCircles.filter((c) => c.word)
          if (filled.length === 3) {
            if (filled.every((c) => c.word === filled[0].word)) {
              const names: Record<string, string> = { 金: '金之阿托尔', 土: '土之梅尔塔', 血: '血之邪念体', 风: '风之熔岩虫' }
              const eliteSprites: Record<string, string> = { 金: 'anton_krat', 土: 'anton_turtle', 血: 'anton_taioli', 风: 'anton_worm' }
              this.spawnEnemy(eliteSprites[filled[0].word] ?? 'anton_creef', 1050, 150)
              const elite = this.actors[this.actors.length - 1]
              elite.name = names[filled[0].word] ?? '孵化精英'
              elite.hp = elite.maxHp = Math.round(boss.maxHp * 0.16)
              this.antonData.eliteId = elite.id
              this.antonPhase = 'elite'
              this.say(`三字同为「${filled[0].word}」！击杀${elite.name}让玛特伽破防`)
              audio.epic()
            } else {
              for (const c of this.antonCircles) c.word = ''
              this.antonPunish(0.3, boss.x, '打错字！三字不一致')
              this.say('三字不一致，字阵清空重打！')
            }
          } else this.say(`已放入 ${filled.length}/3 个字，继续出拳打字凑同字`)
        }
      }
      if (this.antonPhase === 'shield') {
        if (this.antonSub === 'punch') {
          if ((this.antonData.punchT -= dt) <= 0) {
            this.antonSub = ''
            this.antonShield.add(boss.id)
            this.antonMechT = 6
            if (!this.antonWord) this.say('没在出拳瞬间打中他！等下一次出拳')
          }
        } else if (this.antonMechT <= 0) {
          const fx = boss.x + boss.facing * 240
          this.floatText(boss.x, boss.z, boss.y + boss.height + 24, '玛特伽出拳！打他得字', '#ffe14a', 18)
          warnAt(fx, boss.z, 260, 78, 0.75, '#ff5a3a', () => {
            skillHit(boss, 2.6, fx, boss.z, 270)
            this.antonSub = 'punch'
            this.antonData.punchT = 1.4
            this.antonShield.delete(boss.id)
          })
          this.antonMechT = 999
        }
      } else if (this.antonPhase === 'elite') {
        if (!byId(this.antonData.eliteId ?? -1)) {
          this.antonPhase = 'broken'; this.antonMechT = 10
          this.antonShield.delete(boss.id)
          this.antonVuln.set(boss.id, 1.4)
          boss.broken = Math.max(boss.broken, 3)
          for (const c of this.antonCircles) c.word = ''
          this.floatText(boss.x, boss.z, boss.y + boss.height + 30, '玛特伽蹲地破防！', '#ffe14a', 21)
          this.say('精英已死，玛特伽破防 10 秒！锁血段已解除一段')
          audio.break()
        }
      } else if (this.antonPhase === 'broken' && this.antonMechT <= 0) {
        this.antonVuln.delete(boss.id)
        this.antonLock = Math.max(0, this.antonLock - 0.25)
        if (this.antonLock <= 0.25) {
          this.antonPhase = 'phase2'; this.antonSubT = 3
          this.say('玛特伽进入属性阶段：火圈/冰箭/落雷/暗域轮换，罩子已破！')
          audio.epic()
        } else {
          this.antonPhase = 'shield'; this.antonMechT = 6
          this.antonShield.add(boss.id)
          this.say(`玛特伽重新张开反伤罩（锁血 ${Math.round(this.antonLock * 100)}%）！继续打字`)
        }
      } else if (this.antonPhase === 'phase2' && this.antonSubT <= 0) {
        this.antonSubT = 7
        const cycle = (this.antonCount = (this.antonCount + 1) % 4)
        if (cycle === 0) {
          this.say('火属性：玛特伽火圈，远离他！')
          warnAt(boss.x, boss.z, 330, 130, 1, '#ff7a3a', () => skillHit(boss, 2.5, boss.x, boss.z, 340))
        } else if (cycle === 1) {
          this.say('冰属性：冰箭落下，走位躲开！')
          for (let i = 0; i < 4; i++) {
            const x = p.x + rand(-360, 360), z = clamp(p.z + rand(-70, 70), ROOM_Z0 + 20, ROOM_Z1 - 20)
            warnAt(x, z, 110, 62, 0.95, '#7ee7ff', () => skillHit(boss, 2.2, x, z, 120))
          }
        } else if (cycle === 2) {
          this.say('光属性：落雷追踪，持续移动！')
          for (let i = 0; i < 3; i++) {
            const x = p.x + rand(-220, 220), z = clamp(p.z + rand(-50, 50), ROOM_Z0 + 20, ROOM_Z1 - 20)
            warnAt(x, z, 100, 60, 0.8 + i * 0.35, '#ffe14a', () => skillHit(boss, 2.2, x, z, 110))
          }
        } else {
          this.say('暗属性：暗域禁锢，跑出黑圈！')
          const x = p.x, z = p.z
          warnAt(x, z, 190, 96, 1.1, '#c99aff', () => {
            if (dist2(p.x, p.z, x, z) < 200 && p.y < 70) {
              p.hitstun = Math.max(p.hitstun, 1.2)
              this.hurtPlayer(Math.round(boss.atk * 2.2), boss.x)
            }
          })
        }
      }
    } else if (mech === 'heart') {
      const boss = byDef('anton_heart')
      if (!boss) return
      const enrage = boss.hp < boss.maxHp * 0.3
      if (this.antonPhase === 'weak' && this.antonMechT <= 0) {
        this.antonPhase = 'lava'; this.antonMechT = enrage ? 7 : 9
        this.antonVuln.delete(boss.id)
        this.antonShield.add(boss.id)
        this.antonSubT = 3
        this.say('心脏被熔岩甲壳包覆！躲红圈与脉冲，等弱点暴露')
        for (let i = 0; i < 5; i++) {
          const w: Omit<Warning, 't' | 'fired'> = {
            x: 360 + Math.random() * 1200, z: 80 + Math.random() * 150,
            rx: 150, rz: 66, delay: 1.15, followPlayer: i === 0, followId: 0, color: '#ff5a3a',
            onFire: () => {
              this.booms.push({ x: w.x, z: w.z, r: 150, life: 0.4, max: 0.4, color: '#ff5a3a' })
              if (this.player.y < 55 && dist2(this.player.x, this.player.z, w.x, w.z) < 150) {
                this.antonPunish(0.4, w.x, '熔岩喷发！')
              }
            },
          }
          this.warn(w)
        }
      } else if (this.antonPhase === 'lava') {
        if (this.antonSubT <= 0) {
          this.antonSubT = enrage ? 4 : 5.5
          warnAt(boss.x, boss.z, 430, 150, 1, '#ff7a3a', () => skillHit(boss, 2.4, boss.x, boss.z, 440))
          this.say('心脏脉冲！跑出大圈')
        }
        if (this.antonMechT <= 0) {
          this.antonPhase = 'weak'; this.antonMechT = 10
          this.antonShield.delete(boss.id)
          this.antonVuln.set(boss.id, 1.3)
          this.floatText(boss.x, boss.z, boss.y + boss.height + 30, '弱点暴露！', '#ffe14a', 22)
          this.say('心脏弱点暴露！10 秒全力输出')
          audio.break()
        }
      }
    }
  }

  /** 进入深渊裂缝房：高密度精英 + 影子Boss，限时90秒，材料集中在宝箱结算。 */
  private enterRift(): void {
    this.riftOriginLoots = this.loots
    this.riftState = 'inside'
    this.riftT = 90
    this.roomName = '深渊裂缝'
    this.bossRoom = false
    this.portalOn = false
    this.bullets = []
    this.warnings = []
    this.actors = []
    this.loots = []
    this.beams = []
    this.orbital = null
    this.action = null
    this.nenCharge = null
    this.voidZones = []
    this.tempestZones = []
    this.player.x = 230
    this.player.z = 150
    this.player.y = 0
    this.player.vx = 0
    this.player.vz = 0
    this.fade = 1
    this.cam = clamp(this.player.x - 390, 0, ROOM_W - VIEW_W)
    const antonKit = { elites: ['anton_creef', 'anton_turtle', 'anton_zombie'], fodder: ['anton_imp', 'anton_gunner', 'anton_zombie'], boss: 'anton_taioli' }
    const kit = this.theme === 'anton' ? antonKit : (() => {
      const pools = dungeonPools(this.dungeonId)
      return { elites: pools.elite, fodder: pools.normal, boss: pools.boss }
    })()
    // 与期望模型构成一致：10 精英 + 8 普通 + 影子 Boss。
    // 种类轮换采样：单种精英上限 2、普通上限 3，不刷满屏同一种。
    const sample = (pool: string[], count: number, cap: number): string[] => {
      const deck = [...pool].sort(() => Math.random() - 0.5)
      const out: string[] = []
      const counts = new Map<string, number>()
      let i = 0
      while (out.length < count && i < count * 30) {
        const id = deck[i++ % deck.length]
        if ((counts.get(id) ?? 0) >= cap) continue
        counts.set(id, (counts.get(id) ?? 0) + 1)
        out.push(id)
      }
      return out
    }
    const ids = [...sample(kit.elites, 10, 2), ...sample(kit.fodder, 8, 3)]
      .sort(() => Math.random() - 0.5)
    ids.forEach((id, i) => {
      this.spawnEnemy(id, 620 + (i % 6) * 190 + rand(-40, 40), 84 + (i % 4) * 52)
    })
    // 影子Boss：现有Boss放大血量/攻击，紫色染色区分。
    this.spawnEnemy(kit.boss, 1500, 150)
    const shadow = this.actors[this.actors.length - 1]
    if (shadow) {
      const mul = 1.35 + (this.diff?.luck ?? 0) * 0.25
      shadow.hp = Math.round(shadow.hp * mul)
      shadow.maxHp = shadow.hp
      shadow.atk = Math.round(shadow.atk * 1.25)
      shadow.name = `影子·${shadow.name}`
      shadow.tint = '#8a5cff'
    }
    this.flash = Math.max(this.flash, 0.4)
    this.say('深渊裂缝：90秒内清完拿宝箱，材料集中结算！')
    audio.epic()
  }

  private riftReward(): void {
    const chest = riftChest(this.dungeonId, this.diff?.luck ?? 0)
    const gotCore = Math.random() < chest.coreChance
    profile.addWallet(chest.wallet)
    if (gotCore) profile.addWallet({ cores: 1 })
    if (this.session) this.session.gold += chest.wallet.gold
    const text = formatWallet({ ...chest.wallet, cores: gotCore ? 1 : 0 }, { signed: true })
    this.floatText(this.player.x, this.player.z, this.player.y + 110, `裂缝宝箱：${text}`, '#c99aff', 18)
    this.say(`裂缝宝箱开启：${text}`)
    audio.epic()
  }

  /** 回到原房间：恢复房间名与原掉落，正常出口开启。 */
  private exitRift(cleared: boolean): void {
    this.riftState = 'done'
    this.riftT = 0
    this.roomName = this.route[this.roomIndex]?.name ?? this.roomName
    this.bossRoom = false
    this.actors = []
    this.bullets = []
    this.warnings = []
    this.action = null
    this.nenCharge = null
    this.voidZones = []
    this.tempestZones = []
    this.loots = [...this.riftOriginLoots, ...this.loots]
    this.riftOriginLoots = []
    this.portalOn = true
    this.gateArm = 0.45
    this.player.x = this.riftX
    this.player.z = 155
    this.player.y = 0
    this.player.vx = 0
    this.player.vz = 0
    this.fade = 1
    if (cleared) this.say('裂缝已征服，传送门已开启')
  }

  private spawnEnemy(id: string, x: number, z: number): void {
    const def = getEnemy(id)
    // 怪物血量（再乘难度）：用户 2026-12-21 要求全体 ×10——普通 ×22、精英 ×25、
    // Boss ×26（原 ×2.2/2.5/2.6 的十倍）；安图恩机制怪 ×12.5（挑战性重做上调）。
    const tierHp = def.id.startsWith('anton_') ? 12.5 : def.boss ? 26 : def.elite ? 25 : 22
    // 装备四池上线同步抬怪血（2026-12-23）：毕业总增益 ×1.8–2.2，
    // 普通副本按难度 +30%/+40%/+50%（低难度玩家四池未成型，抬幅克制）；
    // 安图恩机制怪 +35% 单独校准——破防窗口击杀时间略快于改版前但锁血/阶段
    // 机制仍强制走流程，不会被一窗打穿，也不会变成打不完。
    const poolHp = this.dungeonId === 'anton' ? 1.35 : [1.3, 1.4, 1.5][Math.max(0, Math.min(2, this.aggression))]
    const hpMul = (this.diff?.hp ?? 1) * tierHp * poolHp * (def.boss ? 1 : 1 + this.roomIndex * 0.08)
    // 安图恩伤害大幅提升（2026-12-22 用户反馈不痛不痒）：原 atkMul 仅 ×2.27，
    // 毕业装（约6200血/410防）被精英普攻只掉约1%。机制精英/Boss 改 ×12
    // （普攻约9%血、AI技能1.25-1.65倍约12-15%、机制技能2.2-3倍约22-30%），
    // 小怪 ×4（自爆/炮手约2-5%），传送柱/球/僵尸不吃精英倍率。
    const antonElite = this.dungeonId === 'anton' && def.id.startsWith('anton_') && !!def.elite && def.id !== 'anton_pillar'
    const eliteRouteMul = this.runMode === 'farming' && this.runRoute === 'elite' && this.dungeonId !== 'anton' ? 1.15 : 1
    const atkMul = (this.diff?.atk ?? 1) * 1.08 * (antonElite ? 12 : this.dungeonId === 'anton' ? 4 : 1) * eliteRouteMul
    const actor: Actor = {
      id: this.nid++,
      team: 'enemy',
      defId: def.id,
      name: def.name,
      x,
      z,
      y: 70,
      vx: 0,
      vz: 0,
      vy: 0,
      facing: -1,
      hp: Math.round(def.hp * hpMul),
      maxHp: Math.round(def.hp * hpMul),
      mp: 0,
      maxMp: 0,
      defense: def.defense,
      atk: Math.round(def.atk * atkMul),
      speed: Math.round(def.speed * (1 + 0.06 * this.aggression)),
      radius: def.radius,
      height: def.height,
      hitstun: 0,
      invuln: 0,
      flash: 0,
      dead: false,
      deathT: 0,
      burn: 0,
      essenceT: 0,
      burnDps: 0,
      burnTick: 0.4,
      shock: 0,
      telegraph: 0,
      attackT: 0,
      swung: false,
      superArmor: false,
      saTimer: 0,
      boss: !!def.boss,
      elite: !!def.elite,
      breakGauge: 0,
      // 破防条随血量档位缩放：breakMax 是血量 ×10 之前的数值，击破只需累计
      // breakMax/0.055 伤害——安图恩 Boss 仅占其血量 0.3–0.75%，毕业装下
      // Boss 近乎永久虚弱（AI 停转+易伤），霸体/压制/机制全被绕过。
      // 按 tierHp/2.6 缩放恢复原设计占比（普通 Boss 约 9%、安图恩约 3.6%）。
      breakMax: Math.round((def.breakMax ?? 0) * tierHp / 2.6),
      broken: 0,
      ai: def.ai,
      sprite: def.sprite,
      scale: fittedScale(def.sprite, def.scale),
      tint: def.tint,
      cd: 0.4 + Math.random() * 0.4,
      pattern: 0,
      patternT: def.ai === 'boss_goblin' ? 1.45 : def.ai === 'boss_mech' ? 1.55 : 0,
      patternAge: 0,
      mode: 'chase',
      fuse: false,
      contactCd: 0,
    }
    // 精英随机强化词缀：疾风/吸血/护盾/爆裂（难度越高越常见）。
    // 安图恩机制精英不吃随机词缀：吸血克瑞夫/护盾传送柱会让机制计时随机变难，
    // 玛特伽召唤精英还会把词缀藏在改名之后（实测 60 只机制精英 54 只带词缀）。
    const affixChance = 0.5 + this.aggression * 0.18 + (this.runMode === 'farming' && this.runRoute === 'elite' ? 0.25 : 0)
    if (def.elite && !def.boss && !def.id.startsWith('anton_') && Math.random() < affixChance) {
      const affixes = [
        { id: 'swift', label: '疾风' },
        { id: 'vampiric', label: '吸血' },
        { id: 'shield', label: '护盾' },
        { id: 'explosive', label: '爆裂' },
      ]
      const a = affixes[Math.floor(Math.random() * affixes.length)]
      actor.affix = a.id
      actor.name = `${a.label}·${actor.name}`
      if (a.id === 'swift') actor.speed = Math.round(actor.speed * 1.32)
      if (a.id === 'shield') actor.defense += 18
    }
    this.actors.push(actor)
  }

  private startVictory(): void {
    this.victoryStarted = true
    this.victoryT = 1.2
    const session = this.session!
    const rank = this.calcRank()
    const mult = RANK_MULT[rank] ?? 1
    const diffMul = this.diff.id === 'abyss' ? 1.35 : this.diff.id === 'hard' ? 1.15 : 1
    const clearGold = Math.round((CLEAR_GOLD[this.dungeonId] ?? CLEAR_GOLD.forest) * diffMul * mult)
    const clearExp = Math.round((CLEAR_EXP[this.dungeonId] ?? CLEAR_EXP.forest) * diffMul * mult)
    const exp = session.exp + clearExp
    profile.addGold(clearGold)
    if (this.dungeonId !== 'anton') {
      // 非安图恩通关稳定产出 1 张深渊门票；搬砖路线再发路线通关包。
      profile.addWallet({ tickets: 1 })
      if (this.runMode === 'farming' && this.runRoute) {
        const bundle = routeClearBundle(this.dungeonId, this.diff.luck, this.runRoute)
        profile.addWallet(bundle.wallet)
        if (bundle.coreChance > 0 && Math.random() < bundle.coreChance) profile.addWallet({ cores: 1 })
        if (bundle.wallet.gold) session.gold += bundle.wallet.gold
      }
    }
    const leveled = profile.gainExp(exp)
    if (leveled) audio.level()
    const luck = this.diff.luck
    const items = [
      createRandomItem({ level: profile.level, luck, boss: true, classId: profile.classId, dungeonId: this.dungeonId }),
      createRandomItem({ level: profile.level, luck, boss: true, classId: profile.classId, dungeonId: this.dungeonId }),
    ]
    if (luck >= 1 || Math.random() < 0.45) items.push(createRandomItem({ level: profile.level, luck, boss: luck > 0, classId: profile.classId, dungeonId: this.dungeonId }))
    if (this.dungeonId === 'anton') {
      // 安图恩通关宝箱（稀缺化后）：魔能石 1/2 颗保底，贪食件 8%/12% 概率，
      // 荒古只走玛特伽/心脏直掉与魔能石兑换攒进度。
      const stones = this.diff.id === 'abyss' ? 2 : 1
      profile.addMaterials(0, 0, { magic: stones })
      const greedDrop = Math.random() < (this.diff.id === 'abyss' ? 0.12 : 0.08)
      if (greedDrop) items.push(randomAntonGreed(profile.level, profile.classId))
      this.say(`安图恩攻坚成功！魔能石 +${stones}${greedDrop ? '，贪食装备入箱！' : '（攒魔能石兑换毕业装）'}`)
    }
    const shown = []
    for (const item of items) {
      const noticeBefore = profile.notice
      profile.addItem(item)
      if (profile.notice !== noticeBefore && (profile.notice.startsWith('背包已满') || profile.notice.includes('装备包'))) this.say(profile.notice)
      shown.push(item)
      if (['epic','mythic','infinite'].includes(item.rarity)) audio.epic()
      else if (item.rarity === 'unique') audio.unique()
      this.loots.push({
        uid: this.nid++,
        item,
        x: this.player.x + rand(-40, 90),
        z: this.player.z + rand(-24, 24),
        y: 50,
        vy: 260,
        age: 0,
        secured: true,
      })
    }
    profile.noteRank(`${this.dungeonId}|${this.diff.id}`, rank)
    const entryWallet = this.entryWallet ?? profile.wallet()
    this.reward = {
      rank,
      score: this.rankScore(),
      gold: session.gold,
      bonusGold: clearGold,
      exp,
      items: shown,
      time: session.time,
      maxCombo: session.maxCombo,
      kills: session.kills,
      dungeonName: this.dungeonName,
      diffName: this.diffName,
      leveled,
      mode: this.runMode,
      route: this.runRoute,
      materials: diffWallet(profile.wallet(), entryWallet),
      flipCards: this.dungeonId === 'anton' ? [] : flipCards(this.dungeonId, this.diff.luck, this.runRoute),
      claimedFlipId: null,
      ticketSpent: this.ticketSpent,
      guaranteedRift: this.guaranteedRift,
      targetProgress: this.entryTarget
        ? {
            target: this.entryTarget,
            before: this.entryTargetProgress,
            after: targetProgress(this.entryTarget.cost, profile.wallet()),
          }
        : null,
    }
    audio.fanfare()
  }

  private rankScore(): number {
    const s = this.session
    if (!s) return 0
    const timeScore = clamp(30 - (s.time - 35) * 0.22, -12, 30)
    const comboScore = Math.min(42, s.maxCombo * 1.15)
    const tank = (s.dmgTaken / Math.max(1, this.player.maxHp)) * 24
    const noHit = s.dmgTaken <= 0 ? 10 : 0
    return Math.round(58 + comboScore + timeScore + Math.min(12, s.kills * 0.35) + noHit - tank)
  }

  private calcRank(): string {
    const score = this.rankScore()
    if (score >= 118) return 'SSS'
    if (score >= 102) return 'SS'
    if (score >= 88) return 'S'
    if (score >= 74) return 'A'
    if (score >= 60) return 'B'
    return 'C'
  }

  private hurtEnemy(e: Actor, spec: HitSpec): void {
    if (e.dead || e.hp <= 0) return
    const s = this.computed.stats
    const mods = this.computed.mods
    let crit = false
    let counter = false
    let amount: number
    if (spec.flat) {
      let flat = spec.flat
      if (spec.antonGate) {
        if (this.antonShield.has(e.id)) flat *= 0.12
        const vulnMul = this.antonVuln.get(e.id)
        if (vulnMul) flat *= vulnMul
      }
      amount = Math.max(1, Math.round(flat))
    } else {
      // 女气功混合伤害：百分比权重×魔法攻击 + 固伤权重×固伤单位(受智力影响)，增伤倍率作用于总和。
      const basePower = this.isPriest()
        ? priestPower(this.wisdomT > 0 ? { ...s, str: s.str + HOLY.wisdom.str + HOLY.wisdom.perLevel * profile.level, intel: s.intel + HOLY.wisdom.intel + HOLY.wisdom.perLevel * profile.level } : s) * (this.blessT > 0 ? 1 + HOLY.courage.atk : 1)
        : this.isNen()
          ? nenHybridBase(s, profile.level, spec.skillId).total
          : attackPower(s)
      let dmg = basePower * (spec.coeff ?? 1)
      if (spec.skillId) dmg *= skillDamageMul(profile.classId, getClass(profile.classId).skillIds, profile.skillLevels[profile.classId] ?? {}, spec.skillId)
      // 风之气息→龙虎拳关联：龙虎拳命中以 nbasic 结算，单独补上（此前为死关联）。
      if (this.isNen() && spec.skillId === 'nbasic' && this.tigerT > 0) dmg *= 1 + (profile.skillLevels[profile.classId]?.nwind ?? 0) * 0.03
      // 中央乘区：套装全部伤害 + 等级里程碑全部伤害（覆盖普攻/念力环绕等全部 coeff 命中；
      // skillAtk 在下方只覆盖非普攻。proc 追加为 amount 百分比，已间接继承里程碑，不重复乘）。
      dmg *= mods.infinityDmg * mods.voidDmg * mods.epicDmg * mods.antonDmg * mods.levelDmg
      // 装备四池：黄字（伤害增加，加算池）与属强（递减曲线）异类乘算；
      // 爆伤在下方暴击倍率里（1.5+critDmg），白字在主伤害结算后独立跳字。
      dmg *= (1 + s.dmgUp) * elemFactor(profile.classId, spec.element, s.elem)
      // 荒古魔能释放期间技能伤害再 +20%。
      if (this.magicReleaseT > 0 && !spec.basic) dmg *= 1.2
      // 安图恩机制护盾/虚弱窗口：护盾中几乎免伤，破防窗口增伤。
      if (this.antonShield.has(e.id)) dmg *= 0.12
      const vulnMul = this.antonVuln.get(e.id)
      if (vulnMul) dmg *= vulnMul
      // 无限·永恒「永恒回响」：连锁每层全部伤害 +3%。
      if (mods.infinity) dmg *= 1 + this.eternalChain * 0.03
      // 无限·虚空「虚空领域」：领域内敌人受到的伤害 +15%（领域自身切割为 flat，不重复吃）。
      if (this.voidZones.some((zn) => dist2(e.x, e.z, zn.x, zn.z) < 200)) dmg *= 1.15
      if (mods.affixes.has('mythic_overlord')) dmg *= 1.25
      // 神话·血怒：生命越低伤害越高（最多 +45%）。
      if (mods.affixes.has('mythic_crimson')) dmg *= 1 + (1 - this.player.hp / Math.max(1, this.player.maxHp)) * 0.45
      if (e.affix === 'shield') dmg *= 0.72
      if (!spec.basic) {
        let skill = s.skillAtk + (spec.heavy ? mods.heavySkill : 0)
        if (this.buffT > 0) skill += TUNE.buff.skillAtk
        dmg *= 1 + skill
        if (spec.skillId === 'gatling') dmg *= mods.gatlingMul
        if (spec.heavy && (this.buffT > 0 || this.bladeT > 0 || this.honorT > 0 || this.blessT > 0 || this.frenzyT > 0 || this.furyT > 0) && mods.affixes.has('overcharge')) dmg *= 1 + AFFIX_NUM.overcharge
      }
      if (this.isPriest() && this.honorT > 0) dmg *= 1 + HOLY.apocalypse.power
      if (this.isPriest() && this.blessT > 0 && (e.elite || e.boss)) dmg *= 1 + 0.08 * this.pScale('p_judgment_light')
      // 职业被动伤害倍率（静态部分；叠层在命中后结算，见下方 proc 区）。
      if (this.isNen()) {
        dmg *= 1 + this.nenFlowers * sanhuaStats(profile.passiveLevel('p_sanhua')).dmgPerFlower
        const toggles = this.nenToggleCount()
        dmg *= 1 + toggles * NEN_AFFINITY.dmgPerToggle * this.pScale('p_nen_affinity') + (toggles >= 4 ? NEN_AFFINITY.allOnDmg * this.pScale('p_nen_affinity') : 0)
      }
      if (profile.classId === 'launcher') {
        if (!spec.basic) dmg *= 1 + this.passive.heat * HEAVY_MASTERY.dmgPerStack * this.pScale('p_heavy_mastery')
        if (this.passive.suppressId === e.id) dmg *= 1 + this.passive.suppress * SUPPRESSION.dmgPerStack * this.pScale('p_suppression')
      }
      if (this.isPriest() && (e.elite || e.boss)) dmg *= 1 + JUDGMENT_LIGHT.eliteBossDmg * this.pScale('p_judgment_light')
      if (this.isBerserker()) {
        const missing = 1 - this.player.hp / Math.max(1, this.player.maxHp)
        dmg *= 1 + missing * BLOOD_AWAKEN.maxDmg * this.pScale('p_blood_awaken')
        dmg *= 1 + this.passive.tide * BLOOD_TIDE.dmgPerStack * this.pScale('p_blood_tide')
        if (!spec.basic && this.passive.furyT > 0) dmg *= 1 + FURY_HEART.skillDmg * this.pScale('p_fury_heart')
        if (this.frenzyT > 0) dmg *= 1 + BLOOD.frenzy.power
      if (this.furyT > 0) dmg *= 1 + BLOOD.fury.power
        if (this.bloodT > 0) dmg *= 1 + BLOOD.bloodlust.power
      }
      if (this.isNen() && this.bladeT > 0) dmg *= 1 + NEN.blade.power
      // 史诗套 3 件核心技能强化：女气功光之兵刃/风之气息、女圣骑士勇气祝福期间增伤。
      if (this.isNen() && mods.epicNen >= 3 && (this.bladeT > 0 || this.windT > 0)) dmg *= 1.08
      if (this.isPriest() && mods.epicPriest >= 3 && this.blessT > 0) dmg *= 1.08
      if (this.isBerserker() && !spec.basic) dmg *= mods.bloodMul
      if (this.isBerserker() && spec.basic && this.furyT > 0) dmg *= mods.dualBasicMul
      if (this.isPriest() && ['hhammer', 'hjustice', 'hcross', 'horb', 'haura', 'hhonor', 'hjudge'].includes(spec.skillId)) dmg *= mods.holyMul
      if (mods.affixes.has('execute') && e.hp < e.maxHp * AFFIX_NUM.executeHp) dmg *= AFFIX_NUM.executeMul
      // 神话·处刑：对 30% 血量以下敌人，技能变为处决形态 +35%。
      if (mods.affixes.has('mythic_executioner') && !spec.basic && e.hp < e.maxHp * 0.3) dmg *= 1.35
      if (e.defId === 'aegis_mech' && (this.player.x - e.x) * e.facing > 0) dmg *= 0.35
      if ((e.burn > 0 || e.shock > 0) && mods.affixes.has('dot_amp')) dmg *= 1 + AFFIX_NUM.dotAmp
      if (e.shock > 0) dmg *= 1.12 + mods.shockBonus
      if (!spec.noCrit) {
        const chance = clamp(
          s.critRate + (this.buffT > 0 && !spec.basic ? TUNE.buff.crit : 0) + (this.frenzyT > 0 ? BLOOD.frenzy.crit : 0) + (this.furyT > 0 ? BLOOD.fury.crit : 0) + (this.isBerserker() ? (1 - this.player.hp / Math.max(1, this.player.maxHp)) * BLOOD_AWAKEN.maxCrit * this.pScale('p_blood_awaken') : 0) + (this.bladeT > 0 ? NEN.blade.crit + this.computed.mods.bladeCrit : 0),
          0,
          0.9,
        )
        if (Math.random() < chance) {
          crit = true
          dmg *= 1.5 + s.critDmg + (mods.affixes.has('mythic_executioner') ? 0.5 : 0)
        }
      }
      if (e.telegraph > 0 && !(e.superArmor && e.broken <= 0)) {
        counter = true
        dmg *= 1.5
      }
      dmg *= 100 / (100 + e.defense)
      if (e.broken > 0) dmg *= 1.5
      amount = Math.max(1, Math.round(dmg))
    }
    // 玛特伽锁血段：逐段解除，破防窗口也只能打到下一段下限。
    const lockFloor = this.mategaFloor(e)
    if (lockFloor > 0 && e.hp - amount < lockFloor) amount = Math.max(0, e.hp - lockFloor)
    e.hp -= amount
    if (this.session) this.session.dmgDealt += amount
    // 白字（附加伤害）：每次 coeff 命中按主伤害百分比独立结算、单独跳白色小字。
    // 双破双暴：白字可独立破招（×1.25）与独立暴击（固定 ×1.5，不吃爆伤池），
    // 与主伤害的破招/暴击互不影响。proc 追加（flat）不再触发白字，防递归膨胀；
    // 玛特伽锁血段同样钳制白字，不能靠白字烧穿锁血线。
    if (!spec.flat && spec.proc !== false && s.addDmg > 0 && amount > 0 && e.hp > 0) {
      let white = amount * s.addDmg
      let whiteTag = ''
      if (e.telegraph > 0 && !(e.superArmor && e.broken <= 0)) { white *= 1.25; whiteTag = '破招 ' }
      if (!spec.noCrit && Math.random() < clamp(s.critRate, 0, 0.75)) { white *= 1.5; whiteTag += '暴击 ' }
      if (lockFloor > 0) white = Math.min(white, Math.max(0, e.hp - lockFloor))
      const whiteAmt = Math.round(white)
      if (whiteAmt > 0) {
        e.hp -= whiteAmt
        if (this.session) this.session.dmgDealt += whiteAmt
        this.floatText(e.x + rand(10, 26), e.z, e.y + e.height - 6, `${whiteTag}${whiteAmt}`, '#ffffff', whiteTag ? 13 : 11)
      }
    }
    // 玛特伽反伤罩：护盾期强行攻击反伤（0.5 秒内冷，单次上限 10% 最大生命真伤）。
    if (e.defId === 'anton_matega' && this.antonShield.has(e.id) && amount > 0 && this.time - (this.antonData.reflectAt ?? -9) > 0.5) {
      this.antonData.reflectAt = this.time
      this.floatText(this.player.x, this.player.z, this.player.y + 84, '反伤罩！', '#7ee7ff', 15)
      this.hurtPlayer(Math.round(Math.min(this.player.maxHp * 0.1, amount * 0.05 + this.player.maxHp * 0.04)), e.x, true)
    }
    // 玛特伽出拳瞬间被打中：得字（金土血风轮换），引到字阵。
    if (e.defId === 'anton_matega' && this.antonSub === 'punch' && !this.antonWord && this.antonPhase === 'shield') {
      this.antonWord = '金'
      this.antonWordT = 22
      this.antonData.wordCycleT = 1.1
      this.floatText(this.player.x, this.player.z, this.player.y + 104, '得字「金」轮换中', '#ffe14a', 18)
      this.say('得字了！字在金土血风间轮换，走到字阵放入同字')
    }
    if (this.player.hp > 0) {
      let drain = 0
      if (this.isBerserker() && this.bloodT > 0) drain += BLOOD.bloodlust.lifesteal
      if (mods.affixes.has('blood_drain')) drain += AFFIX_NUM.bloodDrain
      if (mods.bloodDrain > 0) drain += mods.bloodDrain * (1 + (1 - this.player.hp / Math.max(1, this.player.maxHp)))
      if (mods.affixes.has('mythic_immortal')) drain += 0.05
      if (drain > 0) {
        const healed = amount * drain
        const room = Math.max(0, this.player.maxHp - this.player.hp)
        this.player.hp += Math.min(room, healed)
        // 神话·不朽：吸血溢出转化为护盾（上限 20% 生命）。
        if (mods.affixes.has('mythic_immortal') && healed > room) {
          this.shield = Math.min(this.player.maxHp * 0.2, this.shield + (healed - room))
        }
      }
    }
    if (spec.proc !== false && mods.judgmentPillar && this.isPriest() && !spec.basic && Math.random() < 0.22 && e.hp > 0) {
      this.stamp('bolt', e.x, e.z, 0, 0.45, 0.9, true, 1)
      this.hurtEnemy(e, { flat: Math.max(1, amount * 0.5), element: 'light', skillId: 'judgment', proc: false, noCrit: true })
    }
    // 神话形态特效：追加伤害一律 proc:false，不再触发自身/其他神话。
    if (spec.proc !== false && !spec.basic && e.hp > 0) {
      if (spec.heavy && mods.affixes.has('mythic_overlord') && this.mythicCd.overlord <= 0) {
        // 霸主：重型技能命中时霸主巨爪从天拍下，范围追加+击飞。
        this.mythicCd.overlord = 2.5
        this.stamp('nen-lion', e.x, e.z, e.y + 110, 0.55, 1.35, true, this.player.facing)
        this.stamp('ring', e.x, e.z, e.y + 30, 0.45, 1.5, true, 1)
        this.floatText(e.x, e.z, e.y + e.height + 34, '霸主巨爪', '#ffd36a', 17)
        this.explode(e.x, e.z, 164, { flat: Math.max(1, Math.round(amount * 0.55)), element: 'light', skillId: 'mythic_overlord', proc: false, noCrit: true, knock: 280, launch: 460, hitstun: 0.5, hitstop: 0.06, shake: 0.55 })
      }
      if (crit && mods.affixes.has('mythic_executioner') && this.mythicCd.executioner <= 0 && e.hp > 0) {
        // 处刑：暴击召唤断头台落刃追加一击。
        this.mythicCd.executioner = 1.8
        this.stamp('blood-cross-v', e.x, e.z, e.y + 110, 0.45, 1.25, true, 1)
        this.stamp('lightning', e.x, e.z, 0, 0.4, 1.0, true, 1)
        this.floatText(e.x, e.z, e.y + e.height + 34, '断头台', '#ff5a5a', 17)
        this.hurtEnemy(e, { flat: Math.max(1, Math.round(amount * 0.7)), element: 'phys', skillId: 'mythic_executioner', proc: false, noCrit: true, knock: 120, launch: 200, hitstun: 0.35, hitstop: 0.05, shake: 0.4 })
      }
      if (mods.affixes.has('mythic_tempest') && this.mythicCd.tempest <= 0 && e.hp > 0) {
        // 风暴：技能命中处留下一道旋风残影，持续切割 1.4 秒。
        this.mythicCd.tempest = 3
        this.tempestZones.push({ x: e.x, z: e.z, t: 1.4, tick: 0.01, amount: amount * 0.18 })
        this.stamp('nen-vortex', e.x, e.z, 70, 0.5, 1.1, true, 1)
        this.floatText(e.x, e.z, e.y + e.height + 34, '疾风残影', '#9be7ff', 15)
      }
      if (mods.affixes.has('mythic_meteor') && this.mythicCd.meteor <= 0 && e.hp > 0) {
        // 星陨：陨石雨轰击目标区域。
        this.mythicCd.meteor = 3
        for (let i = 0; i < 5; i++) {
          this.stamp('bolt', e.x + rand(-130, 130), e.z + rand(-46, 46), 120, 0.5, 1.1, true, 1)
        }
        this.floatText(e.x, e.z, e.y + e.height + 34, '星陨', '#ffb15a', 17)
        this.explode(e.x, e.z, 190, { flat: Math.max(1, Math.round(amount * 0.9)), element: 'fire', skillId: 'mythic_meteor', proc: false, noCrit: true, knock: 200, launch: 420, hitstun: 0.45, hitstop: 0.05, shake: 0.5 })
      }
      if (mods.affixes.has('mythic_timewarp') && this.mythicCd.timewarp <= 0 && e.hp > 0) {
        // 时滞：冻结周围敌人（Boss 只减速），返还全部技能 1 秒冷却。
        this.mythicCd.timewarp = 4
        for (const o of this.actors) {
          if (o.dead || dist2(o.x, o.z, e.x, e.z) > 240) continue
          o.slowT = Math.max(o.slowT ?? 0, o.boss ? 2.2 : 1.2)
        }
        for (const id of Object.keys(this.cooldowns)) this.cooldowns[id] = Math.max(0, this.cooldowns[id] - 1)
        this.stamp('ring', e.x, e.z, 60, 0.55, 1.7, true, 1)
        this.floatText(e.x, e.z, e.y + e.height + 34, '时滞冻结', '#9ad7ff', 16)
      }
      if (mods.affixes.has('mythic_crimson') && this.mythicCd.crimson <= 0 && e.hp > 0) {
        // 血怒：血爆追加并吸血。
        this.mythicCd.crimson = 2
        this.stamp('blood-cross-v', e.x, e.z, e.y + 70, 0.45, 1.15, true, 1)
        this.floatText(e.x, e.z, e.y + e.height + 34, '血爆', '#ff4d6a', 16)
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + amount * 0.04)
        this.explode(e.x, e.z, 140, { flat: Math.max(1, Math.round(amount * 0.4)), element: 'phys', skillId: 'mythic_crimson', proc: false, noCrit: true, knock: 160, launch: 300, hitstun: 0.35, hitstop: 0.04, shake: 0.35 })
      }
    }
    // 史诗防具套 5 件触发（DNF 式条件形态，proc:false 防递归，强度低于神话/无限）。
    if (spec.proc !== false && !spec.basic && e.hp > 0) {
      if (profile.classId === 'launcher' && spec.heavy && mods.epicLauncher >= 5 && this.mythicCd.epicLauncher <= 0) {
        this.mythicCd.epicLauncher = 4
        this.stamp('bolt', e.x, e.z, 120, 0.45, 1.0, true, 1)
        this.floatText(e.x, e.z, e.y + e.height + 34, '惊雷导弹', '#ffb15a', 16)
        this.explode(e.x, e.z, 150, { flat: Math.max(1, Math.round(amount * 0.45)), element: 'fire', skillId: 'epic_launcher', proc: false, noCrit: true, knock: 180, launch: 340, hitstun: 0.4, hitstop: 0.04, shake: 0.4 })
      }
      if (this.isPriest() && mods.epicPriest >= 5 && this.mythicCd.epicPriest <= 0) {
        this.mythicCd.epicPriest = 3
        this.stamp('nen-pillar', e.x, e.z, e.y + 130, 0.55, 1.3, true, 1)
        this.floatText(e.x, e.z, e.y + e.height + 34, '裁决光柱', '#fff3bf', 16)
        this.shield = Math.max(this.shield, Math.round(this.player.maxHp * 0.06))
        this.hurtEnemy(e, { flat: Math.max(1, Math.round(amount * 0.5)), element: 'light', skillId: 'epic_priest', proc: false, noCrit: true, knock: 100, launch: 220, hitstun: 0.35, hitstop: 0.04, shake: 0.35 })
      }
      if (this.isBerserker() && mods.epicBerserker >= 5 && this.player.hp < this.player.maxHp * 0.5 && this.mythicCd.epicBerserker <= 0) {
        this.mythicCd.epicBerserker = 3
        this.stamp('blood-cross-v', e.x, e.z, e.y + 70, 0.45, 1.1, true, 1)
        this.floatText(e.x, e.z, e.y + e.height + 34, '血怒血爆', '#ff4d6a', 16)
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + amount * 0.03)
        this.explode(e.x, e.z, 140, { flat: Math.max(1, Math.round(amount * 0.45)), element: 'phys', skillId: 'epic_berserker', proc: false, noCrit: true, knock: 160, launch: 300, hitstun: 0.35, hitstop: 0.04, shake: 0.35 })
      }
    }
    // 荒古武器·魔能：技能命中吸收魔能，充满自动释放（释放期间不再充能）。
    if (spec.proc !== false && !spec.basic && mods.affixes.has('anton_magic') && this.magicReleaseT <= 0 && this.magicIcd <= 0) {
      this.magicIcd = 0.4
      this.magicEnergy = Math.min(100, this.magicEnergy + 9)
      if (this.magicEnergy >= 100) {
        this.magicEnergy = 0
        this.magicReleaseT = 12
        this.floatText(this.player.x, this.player.z, this.player.y + 100, '魔能释放！', '#ff7a3a', 21)
        this.stamp('nen-pillar', this.player.x, this.player.z, this.player.y + 160, 0.8, 2.0, true, 1)
        this.flash = Math.max(this.flash, 0.45)
        audio.explosion(true)
      }
    }
    // 贪食套 5 件「贪食」：技能命中附加吞噬伤害并吸血（2 秒内冷）。
    if (spec.proc !== false && !spec.basic && mods.antonCount >= 5 && this.greedIcd <= 0 && e.hp > 0) {
      this.greedIcd = 2
      this.floatText(e.x, e.z, e.y + e.height + 34, '贪食', '#ff5a3a', 16)
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + amount * 0.03)
      this.hurtEnemy(e, { flat: Math.max(1, Math.round(amount * 0.2)), element: 'fire', skillId: 'anton_greed', proc: false, noCrit: true, knock: 60, launch: 120, hitstun: 0.2, hitstop: 0.02, shake: 0.15 })
    }
    // 无限套装特效（套装规则型，与神话单件触发区分）：击杀命中也触发，不因目标死亡而哑火。
    if (spec.proc !== false && !spec.basic) {
      if (mods.infinityVoid && this.mythicCd.voidRift <= 0) {
        // 无限·虚空 7/7「虚空领域」：撕开持续 3 秒的领域，吸附+切割+易伤（套装规则，非单件触发）。
        this.mythicCd.voidRift = 4
        this.voidZones = [{ x: e.x, z: e.z, t: 3, tick: 0.01, amount: amount * 0.22 }]
        this.stamp('nen-vortex', e.x, e.z, 90, 0.6, 1.9, true, 1)
        this.stamp('ring', e.x, e.z, 40, 0.55, 2.1, true, 1)
        this.floatText(e.x, e.z, e.y + e.height + 34, '虚空领域', '#c99aff', 18)
      }
      if (mods.infinity && spec.skillId && (this.eternalIcd[spec.skillId] ?? 0) <= 0) {
        // 无限·永恒 7/7「永恒回响」：技能命中积攒连锁（每技能 1.5 秒内冷，防多段刷满），跨房间不清零；
        // 满 10 层触发回响：重置全部技能冷却 + 回复 50% 魔力，连锁回落至 5 层（不清零）。
        this.eternalIcd[spec.skillId] = 1.5
        this.eternalChain = Math.min(10, this.eternalChain + 1)
        if (this.eternalChain >= 10) {
          this.eternalChain = 5
          for (const id of Object.keys(this.cooldowns)) this.cooldowns[id] = 0
          this.player.mp = Math.min(this.player.maxMp, this.player.mp + this.player.maxMp * 0.5)
          this.floatText(this.player.x, this.player.z, this.player.y + 96, '永恒回响 · 冷却重置', '#7dffd4', 19)
          this.stamp('nen-pillar', this.player.x, this.player.z, this.player.y + 150, 0.7, 1.8, true, 1)
          this.stamp('ring', this.player.x, this.player.z, this.player.y + 40, 0.6, 1.9, true, 1)
          this.flash = Math.max(this.flash, 0.35)
          audio.explosion(true)
        } else if (this.eternalChain % 5 === 0) {
          this.floatText(this.player.x, this.player.z, this.player.y + 88, `永恒连锁 ${this.eternalChain} 层`, '#7dffd4', 15)
        }
      }
    }
    // 职业被动触发（proc:false 的追加伤害不重复触发；击杀命中也是命中，照常触发）。
    if (spec.proc !== false) {
      const ps = this.passive
      if (profile.classId === 'launcher') {
        if (spec.heavy && ps.heatIcd <= 0) {
          ps.heatIcd = HEAVY_MASTERY.icd
          ps.heat = Math.min(HEAVY_MASTERY.maxStacks, ps.heat + 1)
          ps.heatT = HEAVY_MASTERY.dur
          if (ps.heat >= HEAVY_MASTERY.maxStacks) this.floatText(this.player.x, this.player.z, this.player.y + 84, '热能满层', '#ffb15a', 15)
        }
        if (ps.suppressId === e.id) ps.suppress = Math.min(SUPPRESSION.maxStacks, ps.suppress + 1)
        else { ps.suppressId = e.id; ps.suppress = 1 }
        ps.suppressT = SUPPRESSION.dur
        if (crit && ps.ammoIcd <= 0 && Math.random() < AMMO_REFINE.chance * this.pScale('p_ammo_refine')) {
          ps.ammoIcd = AMMO_REFINE.icd
          this.player.mp = Math.min(this.player.maxMp, this.player.mp + AMMO_REFINE.mpRefund)
          for (const id of Object.keys(this.cooldowns)) this.cooldowns[id] = Math.max(0, this.cooldowns[id] - AMMO_REFINE.cdRefund)
          this.floatText(this.player.x, this.player.z, this.player.y + 84, '弹药改良', '#ffe9a8', 14)
        }
      }
      if (this.isPriest() && !spec.basic && ps.pietyIcd <= 0) {
        ps.pietyIcd = PIETY.icd
        this.player.mp = Math.min(this.player.maxMp, this.player.mp + Math.round(PIETY.mpRestore * this.pScale('p_piety')))
        for (const id of Object.keys(this.cooldowns)) this.cooldowns[id] = Math.max(0, this.cooldowns[id] - PIETY.cdRefund)
      }
    }
    const label = counter && crit ? '破招暴击 ' : counter ? '破招 ' : crit ? '暴击 ' : ''
    const color = counter ? '#ffe14a' : crit ? '#ffd15a' : spec.element === 'fire' ? '#ff8a3a' : spec.element === 'elec' ? '#7ee7ff' : spec.element === 'light' ? '#fff3bf' : '#fff6ea'
    this.floatText(e.x + rand(-6, 6), e.z, e.y + e.height + 8, `${label}${amount}`, color, crit || counter ? 18 : 14)
    if (spec.burn) {
      let dur = spec.burn
      let dps = (this.isPriest() ? priestPower(s) : attackPower(s)) * 0.22 * mods.burnMul
      if (mods.affixes.has('burn_master')) {
        dur *= AFFIX_NUM.burnDur
        dps *= AFFIX_NUM.burnDmg
      }
      e.burn = Math.max(e.burn, dur)
      e.burnDps = Math.max(e.burnDps, dps)
    }
    if (spec.shock) e.shock = Math.max(e.shock, spec.shock)
    if (spec.pierceSa) {
      if (!e.boss) {
        e.superArmor = false
        e.saTimer = 0
        e.broken = Math.max(e.broken, 1.7)
      } else if (e.breakMax > 0 && e.broken <= 0) {
        e.breakGauge += e.breakMax * 0.46
        if (e.breakGauge >= e.breakMax) {
          e.breakGauge = 0
          e.broken = 4.6
          e.superArmor = false
          this.floatText(e.x, e.z, e.y + e.height + 28, '虚弱', '#9ad7ff', 20)
          audio.break()
        }
      }
    }
    // 受击僵直：普通怪被命中短暂僵直并打断攻击前摇（连击压制）；
    // 精英僵直只有普通怪的约两成（上限 0.06 秒）且不打断前摇；
    // Boss/机制怪与真霸体（冲锋/喷火/傀儡等）攻击不停止，但连击叠加压制减速放慢动作。
    // 防无限连：僵直/浮空期间连续受击使僵直递减，计数达上限触发短暂霸体脱离。
    const trueSa = !spec.pierceSa && (e.superArmor || e.saTimer > 0) && e.broken <= 0
    const bossArmor = (e.boss || this.dungeonId === 'anton') && e.broken <= 0
    const guard = (e.stunGuardT ?? 0) > 0 && e.broken <= 0
    if (trueSa || bossArmor || guard) {
      // 霸体压制：每受击叠一层减速（普攻 +6%、技能 +8%、重击 +12%、触发型 +3%），
      // 上限 -50%，脱离受击 1 秒后衰减。攻击不打断，只被连击放慢。
      // 同技能 0.15 秒内冷：格林/喷火等高频 tick 标 heavy，每 tick +12% 会在
      // 0.3 秒内叠满（实测 5 tick 满层），与普攻约 1.5 秒叠满差 5 倍；
      // 内冷只挡同技能多段，触发型追加（不同 skillId）照常叠。
      const gain = spec.proc === false ? 0.03 : spec.heavy ? 0.12 : spec.basic ? 0.06 : 0.08
      if (!((e.armorSlowIcd ?? 0) > 0 && e.armorSlowSkill === spec.skillId)) {
        e.armorSlow = Math.min(0.5, (e.armorSlow ?? 0) + gain)
        e.armorSlowIcd = 0.15
        e.armorSlowSkill = spec.skillId
      }
      e.armorSlowT = 1
    } else {
      let stun = Math.max(spec.hitstun ?? 0, spec.basic ? 0.3 : spec.heavy ? 0.38 : 0.32)
      if (e.elite) stun = Math.min(0.06, stun * 0.18)
      const chain = e.hitstun > 0 || e.y > 8 || (e.stunChainT ?? 0) > 0 ? (e.stunChain ?? 0) : 0
      stun *= Math.pow(0.82, chain)
      e.stunChain = chain + 1
      e.stunChainT = 0.4
      const dir = Math.sign(e.x - this.player.x || this.player.facing)
      const knockMul = e.elite ? 0.2 : 1
      e.vx += dir * (spec.knock ?? 0) * knockMul
      if ((spec.launch ?? 0) > 0) e.vy = Math.max(e.vy, (e.y > 10 ? (spec.launch ?? 0) * 0.62 : spec.launch ?? 0) * knockMul)
      else if (spec.basic && e.y > 8 && !e.elite) {
        e.vy = Math.max(e.vy, 240)
        stun = Math.max(stun, 0.28 * Math.pow(0.82, chain))
      }
      e.hitstun = Math.max(e.hitstun, stun)
      if (!e.elite) {
        // 打断前摇：取消未出手的攻击/自爆引信/突进蓄力，回到追击状态。
        if (e.attackT > 0 && !e.swung) e.attackT = 0
        e.swung = false
        if (e.mode === 'windup') e.mode = 'chase'
        e.fuse = false
        e.telegraph = 0
      }
      // 霸体脱离：连击计数达上限，本次僵直结束后短暂霸体并击退拉开距离。
      const chainCap = e.elite ? 12 : 9
      if (e.stunChain >= chainCap) {
        e.stunChain = 0
        e.stunGuardT = e.hitstun + (e.elite ? 0.8 : 1.2)
        e.vx += dir * 260
        this.floatText(e.x, e.z, e.y + e.height + 24, '霸体脱离', '#ffd35a', 13)
      }
    }
    e.flash = 0.09
    this.impactSparks(e, spec.element, !!(crit || counter), spec.skillId)
    this.addHitstop(spec.hitstop ?? 0)
    this.addShake(spec.shake ?? 0)
    if ((spec.hitstop ?? 0) > 0.02 || crit || counter) audio.hit()
    this.combo++
    this.comboTimer = 1.65
    this.maxCombo = Math.max(this.maxCombo, this.combo)
    if (this.session) this.session.maxCombo = this.maxCombo
    if (spec.proc !== false && crit && mods.affixes.has('crit_cdr')) this.reduceCds()
    if (spec.proc !== false && mods.affixes.has('chain_lightning') && this.chainCd <= 0 && Math.random() < AFFIX_NUM.chainChance) {
      this.chainFrom(e, amount)
    }
    if (
      spec.proc !== false &&
      !spec.basic &&
      spec.skillId !== 'missile' &&
      mods.affixes.has('skill_explosion') &&
      Math.random() < AFFIX_NUM.explodeChance
    ) {
      this.explode(e.x, e.z, AFFIX_NUM.explodeRadius, {
        flat: Math.max(1, Math.round(amount * AFFIX_NUM.explodeRatio)),
        element: 'fire',
        skillId: 'proc',
        proc: false,
        noCrit: true,
        knock: 24,
        launch: 120,
        hitstop: 0.02,
        shake: 0.14,
      })
    }
    if (e.boss && e.broken <= 0 && e.breakMax > 0 && !spec.pierceSa) {
      e.breakGauge += amount * 0.055
      if (e.breakGauge >= e.breakMax) {
        e.breakGauge = 0
        e.broken = 4.6
        e.superArmor = false
        e.hitstun = 0.45
        this.floatText(e.x, e.z, e.y + e.height + 28, '虚弱', '#9ad7ff', 20)
        audio.break()
        this.addHitstop(0.07)
        this.addShake(0.5)
      }
    }
    if (e.hp <= 0) this.killEnemy(e)
  }

  private chainFrom(from: Actor, amount: number): void {
    this.chainCd = 0.16
    const jumped: Actor[] = []
    let origin = from
    for (let i = 0; i < AFFIX_NUM.chainJumps; i++) {
      let best: Actor | null = null
      let bestD = 170
      for (const e of this.actors) {
        if (e.dead || e.id === origin.id || jumped.includes(e)) continue
        const d = dist2(e.x, e.z, origin.x, origin.z)
        if (d < bestD) {
          bestD = d
          best = e
        }
      }
      if (!best) break
      jumped.push(best)
      origin = best
    }
    if (!jumped.length) return
    this.arcs.push({
      points: [{ x: from.x, z: from.z, y: from.y + 28 }, ...jumped.map((v) => ({ x: v.x, z: v.z, y: v.y + 28 }))],
      life: 0.16,
      max: 0.16,
    })
    audio.spark()
    for (const v of jumped) {
      this.hurtEnemy(v, {
        flat: Math.max(1, Math.round(amount * AFFIX_NUM.chainRatio)),
        element: 'elec',
        skillId: 'chain',
        proc: false,
        noCrit: true,
        knock: 10,
        hitstun: 0.12,
        hitstop: 0.02,
        shake: 0.08,
      })
    }
  }

  private killEnemy(e: Actor): void {
    if (e.dead) return
    e.dead = true
    // 安图恩机制钩子：打碎封印水晶点亮光阵 / 传送柱削厄伽勒血 / 巨龟留龟壳。
    if (this.dungeonId === 'anton') {
      if (e.defId === 'anton_orb' && this.antonMech === 'gate' && this.antonPhase === 'zombies' && e.name.includes('封印水晶')) {
        const circle = this.antonCircles.find((c) => c.word !== 'lit' && dist2(e.x, e.z, c.x, c.z) < 190)
        if (circle) {
          circle.word = 'lit'
          this.floatText(circle.x, circle.z, 120, `${circle.label}点亮！`, '#ffe14a', 19)
          audio.buff()
        }
      } else if (e.defId === 'anton_pillar' && this.antonMech === 'energy') {
        const boss = this.actors.find((a) => a.defId === 'anton_egale' && !a.dead)
        if (boss) {
          // 每根按原始血量 -13%（三根共 -39%，剩 61% 与文案一致；
          // 此前按当前 maxHp 复利削减，实际剩 65.9%）。
          const cut = Math.round((this.antonData.egaleMax0 ?? boss.maxHp) * 0.13)
          boss.maxHp -= cut
          boss.hp = Math.max(1, boss.hp - cut)
          this.floatText(boss.x, boss.z, boss.y + boss.height + 24, '传送柱破坏·厄伽勒血量 -13%', '#ffe14a', 17)
          if (!this.actors.some((a) => a.defId === 'anton_pillar' && !a.dead && a.id !== e.id)) {
            this.antonShield.delete(boss.id)
            // broken 窗口中拆完最后一根不要覆盖阶段：否则虚弱永不清除（+35% 永久）。
            // 窗口结束分支会因柱子已空转入 free 并清虚弱。
            if (this.antonPhase === 'pillars') this.antonPhase = 'free'
            this.say('传送柱全碎！厄伽勒能量护盾解除（血量只剩约 61%）')
          }
        }
      } else if (e.defId === 'anton_turtle') {
        this.antonCircles = [{ x: e.x, z: e.z, word: 'shell', label: '龟壳' }]
        this.floatText(e.x, e.z, 100, '龟壳留下！引熔岩虫撞它', '#8dff9a', 17)
      }
    }
    e.hp = 0
    e.deathT = 0.55
    e.vy = 200
    e.vx = this.player.facing * 80
    const mechObject = e.defId === 'anton_orb'
    if (this.session && !mechObject) {
      this.session.kills++
      this.session.exp += e.boss ? 60 : e.elite ? 22 : 9
    }
    if (!e.boss && !mechObject) {
      // 击杀金币走 farming.ts 同源公式：只看怪物基础 HP，绝不吃缩放后 maxHp
      // （HP×10 与难度/房间/四池倍率曾让单只精英掉数千金币，经济失真）。
      const gold = killGoldForEnemy(getEnemy(e.defId), {
        dungeonId: this.dungeonId,
        luck: this.diff?.luck ?? 0,
        mode: this.runMode,
        route: this.runRoute,
        inRift: this.riftState === 'inside',
      })
      profile.addGold(gold)
      if (this.session) this.session.gold += gold
      this.floatText(e.x, e.z, e.y + 36, `+${gold} 金币`, '#ffd56a', 12)
    }
    // 被动·嗜血狂潮：击杀回血叠层。
    if (this.isBerserker() && this.player.hp > 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * BLOOD_TIDE.healRatio * this.pScale('p_blood_tide'))
      this.passive.tide = Math.min(BLOOD_TIDE.maxStacks, this.passive.tide + 1)
      this.passive.tideT = BLOOD_TIDE.dur
      if (this.passive.tide >= BLOOD_TIDE.maxStacks) this.floatText(this.player.x, this.player.z, this.player.y + 84, '血潮满层', '#ff4d6a', 15)
    }
    if (this.computed.mods.affixes.has('kill_heal') && this.player.hp > 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * AFFIX_NUM.killHeal)
      this.killHaste = AFFIX_NUM.killHasteDur
      this.floatText(this.player.x, this.player.z, this.player.y + 52, '生命回复', '#8dff9a', 13)
    }
    if (e.affix === 'explosive') {
      this.booms.push({ x: e.x, z: e.z, r: 110, life: 0.35, max: 0.35, color: '#ff7a4a' })
      this.floatText(e.x, e.z, e.y + 70, '爆裂!', '#ff7a4a', 15)
      if (this.player.y < 60 && dist2(this.player.x, this.player.z, e.x, e.z) < 110) this.hurtPlayer(Math.round(e.atk * 0.9), e.x)
    }
    if (!mechObject) this.dropMaterials(e)
    const chance = mechObject ? 0 : itemDropChance(this.runMode, this.runRoute, !!e.elite, !!e.boss)
    if (Math.random() < chance) this.dropItem(e.x + rand(-8, 8), e.z, !!e.boss)
  }

  /** 制造材料掉落：普通怪小概率碎片、精英较高、Boss 必掉碎片+概率核心，luck 越高越多。 */
  private dropMaterials(e: Actor): void {
    const inRift = this.riftState === 'inside'
    const luck = (this.diff?.luck ?? 0) + (inRift ? 1 : 0)
    const d = MATERIAL_DROP
    let shards = 0
    let cores = 0
    let ice = 0
    let ember = 0
    let void_ = 0
    if (e.boss) {
      shards = d.bossShards(luck)
      if (Math.random() < d.bossCoreChance(luck)) {
        cores = 1 + (Math.random() < d.bossCoreExtraChance(luck) ? 1 : 0)
      }
    } else if (e.elite) {
      if (Math.random() < d.eliteShardChance(luck)) {
        shards = 1 + (Math.random() < d.eliteShardExtraChance(luck) ? 1 : 0)
      }
      if (Math.random() < d.eliteCoreChance(luck)) cores = 1
    } else if (Math.random() < d.normalShardChance(luck)) {
      shards = 1
    }
    // 特色材料按地下城产出：冰雪→冰晶核心，熔火→熔火精华，裂缝→虚空残片。
    const themed = this.dungeonId === 'frost' ? 'ice' : this.dungeonId === 'ember' ? 'ember' : ''
    let themedN = 0
    if (themed) {
      if (e.boss) themedN = d.bossThemed(luck)
      else if (e.elite && Math.random() < d.eliteThemedChance(luck)) {
        themedN = 1 + (Math.random() < d.eliteThemedExtraChance ? 1 : 0)
      } else if (Math.random() < d.normalThemedChance(luck)) themedN = 1
      if (themed === 'ice') ice = themedN
      else ember = themedN
      if (e.boss) void_ += d.bossVoid
    }
    let magic = 0
    if (this.dungeonId === 'anton') {
      // 魔能石：安图恩专属兑换材料，稀缺化后只有小概率掉落（期望约 0.87 颗/局，
      // 加通关宝箱 1/2 颗，攻坚期望约 1.87 颗/局、灭杀约 2.87 颗/局）。
      if (e.boss) magic = Math.random() < 0.1 ? 1 : 0
      else if (e.elite) magic = Math.random() < 0.03 ? 1 : 0
      else if (Math.random() < 0.005) magic = 1
    }
    if (this.dungeonId !== 'anton') {
      // 全模式统一材料保留率：材料路线最高，挑战接近但不反超，精英路线
      // 靠结晶/核心/门票定位；裂缝材料集中在宝箱，击杀不再翻倍。
      // 安图恩魔能石不走此缩放，保持团本稀缺节奏。
      const scale = materialScale(this.runMode, this.runRoute, inRift)
      const keep = (n: number) => {
        let kept = 0
        for (let i = 0; i < n; i++) if (Math.random() < scale) kept++
        return kept
      }
      shards = keep(shards); cores = keep(cores); ice = keep(ice); ember = keep(ember); void_ = keep(void_)
      if (inRift) {
        if (Math.random() < d.riftVoidChance * scale) void_ += 1
        if (e.boss && Math.random() < scale) void_ += d.riftBossVoid
      }
    }
    // 深渊门票：非安图恩、非裂缝内产出，击杀上限 2 张/局，通关再保底 1 张。
    let tickets = 0
    if (this.dungeonId !== 'anton' && !inRift && this.killTickets < d.ticketKillCap) {
      const chance = e.boss
        ? this.runMode === 'farming' ? d.ticketBossChance : d.ticketChallengeBossChance
        : e.elite
          ? this.runMode !== 'farming'
            ? d.ticketChallengeEliteChance
            : this.runRoute === 'elite'
              ? d.ticketEliteRouteChance
              : d.ticketEliteChance
          : 0
      if (chance > 0 && Math.random() < chance) {
        tickets = 1
        this.killTickets++
      }
    }
    if (shards <= 0 && cores <= 0 && ice <= 0 && ember <= 0 && void_ <= 0 && magic <= 0 && tickets <= 0) return
    profile.addMaterials(shards, cores, { ice, ember, void: void_, magic, tickets })
    const parts = [
      shards ? `神话碎片 +${shards}` : '',
      cores ? `无限核心 +${cores}` : '',
      ice ? `冰晶核心 +${ice}` : '',
      ember ? `熔火精华 +${ember}` : '',
      void_ ? `虚空残片 +${void_}` : '',
      magic ? `魔能石 +${magic}` : '',
      tickets ? `深渊门票 +${tickets}` : '',
    ].filter(Boolean).join(' ')
    this.floatText(e.x, e.z, e.y + 58, parts, magic ? '#ff7a3a' : tickets ? '#c99aff' : void_ ? '#c99aff' : cores ? '#7dffd4' : ice ? '#9ad7ff' : ember ? '#ffb15a' : '#ff8a8a', 14)
  }

  private dropItem(x: number, z: number, boss: boolean): void {
    // 安图恩专属掉落：只有玛特伽 4%/心脏 8% 直掉荒古武器；
    // 贪食件只走通关宝箱 8%/12% 与魔能石兑换。
    if (this.dungeonId === 'anton' && boss) {
      const mech = this.route[this.roomIndex]?.mech
      const roll = Math.random()
      const antonItem =
        (mech === 'heart' && roll < 0.08) || (mech === 'matega' && roll < 0.04)
          ? createAntonWeapon(antonWeaponFor(profile.classId), profile.level)
          : null
      if (antonItem) {
        this.loots.push({ uid: this.nid++, item: antonItem, x, z, y: 42, vy: 250, age: 0 })
        audio.epic()
        this.say(`安图恩掉落：${antonItem.name}`)
        return
      }
    }
    const item = createRandomItem({
      level: Math.max(1, profile.level),
      luck: (this.diff?.luck ?? 0) + (this.riftState === 'inside' ? 1 : 0),
      boss,
      classId: profile.classId,
      dungeonId: this.dungeonId,
    })
    this.loots.push({ uid: this.nid++, item, x, z, y: 42, vy: 250, age: 0 })
    if (item.rarity === 'epic') {
      audio.epic()
      this.say(`史诗掉落：${item.name}`)
    } else if (item.rarity === 'unique') audio.unique()
  }

  private pickup(auto: boolean): void {
    const p = this.player
    if (!auto && this.riftState === 'available' && this.roomIndex === this.riftRoom && Math.abs(p.x - this.riftX) < 110 && Math.abs(p.z - 155) < 80) {
      this.enterRift()
      return
    }
    for (const l of [...this.loots]) {
      const d = dist2(l.x, l.z, p.x, p.z)
      if (l.secured) continue
      if (d > (auto ? 40 : 76)) continue
      if (auto && l.item.rarity === 'epic' && l.age < 1.25) continue
      if (auto && l.item.rarity === 'unique' && l.age < 0.5) continue
      if (!auto && d > 76) continue
      if (profile.addItem(l.item)) {
        this.loots = this.loots.filter((x) => x !== l)
        audio.pickup()
        // 满包自动分解的说明在 profile.notice，副本 HUD 只显示 game.notice，
        // 不转发就会假报「获得」而装备其实已被分解（安图恩/神话件尤其坑）。
        this.say(profile.notice.startsWith('背包已满') || profile.notice.includes('装备包') ? profile.notice : `获得 ${l.item.name}`)
        if (auto) continue
        return
      }
      return
    }
  }

  private pellet(o: {
    coeff: number
    skillId: string
    basic?: boolean
    heavy?: boolean
    pierce?: number
    knock?: number
    launch?: number
    hitstop?: number
    shake?: number
    spread?: number
    speed?: number
    life?: number
    burn?: number
    element?: Element
  }): void {
    const p = this.player
    this.bullets.push(
      this.makeBullet({
        kind: 'pellet',
        x: p.x + p.facing * 30,
        z: p.z + (o.spread ?? 0),
        y: p.y + 30,
        vx: p.facing * (o.speed ?? 940),
        life: o.life ?? 0.7,
        coeff: o.coeff,
        pierce: o.pierce ?? 1,
        element: o.element ?? 'phys',
        skillId: o.skillId,
        basic: !!o.basic,
        heavy: !!o.heavy,
        knock: o.knock ?? 24,
        launch: o.launch ?? 0,
        hitstop: o.hitstop ?? 0,
        shake: o.shake ?? 0.08,
        burn: o.burn ?? 0,
        radius: 12,
      }),
    )
    this.muzzle = o.skillId === 'gatling' ? 0.04 : 0.08
    this.muzzleColor = o.skillId === 'gatling' ? '#ffe7a0' : o.skillId === 'basic' ? '#fff6c8' : '#fff'
    this.muzzleLen = o.skillId === 'gatling' ? 16 : (o.shake ?? 0.1) > 0.15 ? 22 : 12
    this.brass(p.x + p.facing * 8, p.z, p.y + 28, p.facing)
  }

  private makeBullet(p: Partial<Bullet> & { x: number; z: number; y: number }): Bullet {
    return {
      id: this.nid++,
      team: p.team ?? 'player',
      kind: p.kind ?? 'pellet',
      x: p.x,
      z: p.z,
      y: p.y,
      vx: p.vx ?? 0,
      vz: p.vz ?? 0,
      vy: p.vy ?? 0,
      life: p.life ?? 1,
      age: 0,
      delay: p.delay ?? 0,
      radius: p.radius ?? 10,
      coeff: p.coeff ?? 0,
      flat: p.flat ?? 0,
      pierce: p.pierce ?? 1,
      hits: [],
      element: p.element ?? 'phys',
      skillId: p.skillId ?? '',
      basic: p.basic ?? false,
      heavy: p.heavy ?? false,
      proc: p.proc ?? true,
      knock: p.knock ?? 0,
      launch: p.launch ?? 0,
      hitstun: p.hitstun ?? 0.16,
      hitstop: p.hitstop ?? 0,
      shake: p.shake ?? 0,
      burn: p.burn ?? 0,
      shock: p.shock ?? 0,
      explodeR: p.explodeR ?? 0,
      pull: p.pull ?? 0,
      charge: p.charge ?? 0,
      fuse: p.fuse ?? 0,
      stickId: p.stickId ?? 0,
    }
  }

  private makePlayer(computed: Computed): Actor {
    const s = computed.stats
    return {
      id: 1,
      team: 'player',
      defId: profile.classId,
      name: getClass(profile.classId).name,
      x: 230,
      z: 150,
      y: 0,
      vx: 0,
      vz: 0,
      vy: 0,
      facing: 1,
      hp: s.hp,
      maxHp: s.hp,
      mp: s.mp,
      maxMp: s.mp,
      defense: s.defense,
      atk: s.patk,
      speed: 260,
      radius: 16,
      height: 52,
      hitstun: 0,
      invuln: 0,
      flash: 0,
      dead: false,
      deathT: 0,
      burn: 0,
      essenceT: 0,
      burnDps: 0,
      burnTick: 0,
      shock: 0,
      telegraph: 0,
      attackT: 0,
      swung: false,
      superArmor: false,
      saTimer: 0,
      boss: false,
      elite: false,
      breakGauge: 0,
      breakMax: 0,
      broken: 0,
      ai: 'player',
      sprite: 'player.idle',
      scale: 1.6,
      cd: 0,
      pattern: 0,
      patternT: 0,
      patternAge: 0,
      mode: '',
      fuse: false,
      contactCd: 0,
    }
  }

  private spend(mp: number): boolean {
    if (mp <= 0) return true
    if (this.player.mp < mp) {
      this.noMp()
      return false
    }
    this.player.mp -= mp
    return true
  }

  private noMp(): void {
    if (this.noticeT > 1.2 && this.notice === '魔力不足') return
    this.say('魔力不足')
    audio.deny()
  }

  private startCd(id: string, base: number): void {
    let cd = base * (1 - this.computed.stats.cdr)
    if (id === 'nuke' || id === 'orb') cd *= this.computed.mods.quantumCd
    this.cooldowns[id] = cd
    this.cdMax[id] = cd
  }

  private reduceCds(): void {
    for (const id of Object.keys(this.cooldowns)) this.cooldowns[id] = Math.max(0, this.cooldowns[id] - AFFIX_NUM.critCdr)
    if (this.cdrText <= 0) {
      this.floatText(this.player.x, this.player.z, this.player.y + 70, '冷却缩减', '#9ad7ff', 12)
      this.cdrText = 0.4
    }
  }

  private stepShell(b: Bullet, dt: number): void {
    if (b.fuse > 0) {
      b.fuse -= dt
      b.life = Math.max(b.life, 0.08)
      const host = b.stickId ? this.actors.find((e) => e.id === b.stickId && !e.dead) : undefined
      if (host) {
        b.x = host.x
        b.z = host.z
        b.y = Math.max(18, host.y + host.height * 0.45)
      }
      if (b.fuse <= 0) this.detonateShell(b)
      return
    }
    b.x += b.vx * dt
    if (Math.random() < 0.85) {
      this.fx({
        x: b.x - Math.sign(b.vx || 1) * 14,
        z: b.z + rand(-3, 3),
        y: b.y,
        vx: -b.vx * 0.03,
        vy: rand(8, 26),
        color: Math.random() > 0.45 ? '#eeeae2' : '#9a968e',
        life: 0.34,
        size: 4,
        round: true,
        g: -8,
      })
    }
    for (const e of this.actors) {
      if (e.dead || e.team !== 'enemy') continue
      if (Math.abs(b.x - e.x) > b.radius + e.radius) continue
      if (Math.abs(b.z - e.z) > 33 + e.radius * 0.45) continue
      if (e.y > 160) continue
      this.latchShell(b, e.id)
      return
    }
    if (b.life <= 0) this.latchShell(b, 0)
  }

  private latchShell(b: Bullet, id: number): void {
    b.fuse = TUNE.cannon.fuse
    b.stickId = id
    b.vx = Math.sign(b.vx || 1) * 0.01
    b.life = TUNE.cannon.fuse + 0.12
    const host = id ? this.actors.find((e) => e.id === id && !e.dead) : undefined
    if (host) {
      b.x = host.x
      b.z = host.z
      b.y = Math.max(18, host.y + host.height * 0.45)
    }
  }

  private detonateShell(b: Bullet): void {
    this.explode(b.x, b.z, b.explodeR, {
      coeff: b.coeff,
      element: 'fire',
      skillId: 'cannon',
      heavy: true,
      pierceSa: true,
      knock: b.knock,
      launch: b.launch,
      hitstop: b.hitstop,
      shake: b.shake,
      hitstun: b.hitstun,
    })
    this.flash = Math.max(this.flash, 0.32)
    for (let i = 0; i < 16; i++) {
      this.fx({
        x: b.x + rand(-8, 8),
        z: b.z,
        y: rand(6, 36),
        vx: rand(-110, 110),
        vz: rand(-50, 50),
        vy: rand(40, 160),
        color: i % 3 === 0 ? '#141210' : '#3a3632',
        life: rand(0.45, 0.95),
        size: i % 2 ? 7 : 5,
        g: 30,
        round: true,
      })
    }
    this.decals.push({ kind: 'shock', x: b.x, z: b.z, rx: b.explodeR * 0.9, life: 0.42, max: 0.42, color: '#ff2a2a' })
    audio.explosion(false)
    b.life = -1
    b.fuse = 0
  }

  private pullToMuzzle(reach: number): void {
    const p = this.player
    const mouth = p.x + p.facing * 72
    for (const e of this.actors) {
      if (e.dead || e.team !== 'enemy') continue
      const d = dist2(e.x, e.z, mouth, p.z)
      if (d >= reach || d <= 8) continue
      // 与黑洞吸附同一口径：Boss/安图恩全程霸体/霸体脱离只吃弱吸附，
      // 此前只认 superArmor 标记，Boss 会被枪口吸附全速拉走（实测 vx=-220）。
      const hard = (e.superArmor || e.boss || this.dungeonId === 'anton' || (e.stunGuardT ?? 0) > 0) && e.broken <= 0
      const sp = hard ? 78 : 220
      e.vx = ((mouth - e.x) / d) * sp
      e.vz = ((p.z - e.z) / d) * sp * 0.65
    }
  }

  private updateOrbital(dt: number): void {
    const o = this.orbital
    if (!o) return
    o.t += dt
    const target = this.orbitalTarget()
    if (target) {
      const k = Math.min(1, dt * 3.6)
      o.x += (target.x - o.x) * k
      o.z += (target.z - o.z) * k
    }
    const step = o.dur / TUNE.satellite.ticks
    while (o.shot < TUNE.satellite.ticks && o.t >= (o.shot + 1) * step) {
      this.orbitalHit()
      o.shot++
    }
    if (o.t >= o.dur) {
      this.flash = Math.max(this.flash, 0.5)
      this.orbital = null
    }
  }

  private orbitalTarget(): Actor | null {
    const o = this.orbital
    if (!o) return null
    const alive = this.actors.filter((e) => !e.dead && e.team === 'enemy')
    const boss = alive.find((e) => e.boss)
    if (boss) return boss
    let best: Actor | null = null
    let bestD = 1e9
    for (const e of alive) {
      const d = dist2(e.x, e.z, o.x, o.z)
      if (d < bestD) {
        best = e
        bestD = d
      }
    }
    return best
  }

  private orbitalHit(): void {
    const o = this.orbital
    if (!o) return
    for (const e of this.actors) {
      if (e.dead || e.team !== 'enemy') continue
      if (dist2(e.x, e.z, o.x, o.z) > 96 + e.radius * 0.4) continue
      this.hurtEnemy(e, {
        coeff: TUNE.satellite.coeff,
        element: 'light',
        skillId: 'satellite',
        heavy: true,
        knock: 8,
        hitstun: 0.06,
        hitstop: 0,
        shake: o.shot % 4 === 0 ? 0.18 : 0.05,
        burn: 0.7,
      })
    }
    if (o.shot % 2 === 0) {
      this.booms.push({ x: o.x, z: o.z, r: 36, life: 0.22, max: 0.22, color: '#ff8a3a', style: 'fire' })
    }
    this.addShake(o.shot % 4 === 0 ? 0.16 : 0.04)
  }

  private nearestEnemy(): Actor | null {
    let best: Actor | null = null
    let bestD = 1200
    for (const e of this.actors) {
      if (e.dead) continue
      const dx = (e.x - this.player.x) * this.player.facing
      const d = dist2(e.x, e.z, this.player.x, this.player.z) + (dx < 0 ? 240 : 0)
      if (d < bestD) {
        bestD = d
        best = e
      }
    }
    return best
  }

  private say(text: string): void {
    this.notice = text
    this.noticeT = 2.1
  }

  private addHitstop(s: number): void {
    if (s <= 0) return
    this.hitstop = Math.max(this.hitstop, Math.min(0.14, s))
  }

  private addShake(v: number): void {
    if (!profile.settings.shake || v <= 0) return
    this.shake = Math.min(1, Math.max(this.shake, v))
  }

  private fx(p: Partial<Particle> & { x: number; z: number; y: number; color: string }): void {
    const life = p.life ?? 0.35
    this.particles.push({
      x: p.x,
      z: p.z,
      y: p.y,
      vx: p.vx ?? 0,
      vz: p.vz ?? 0,
      vy: p.vy ?? 0,
      life,
      max: life,
      color: p.color,
      size: p.size ?? 2,
      g: p.g ?? 0,
      round: p.round,
    })
    if (this.particles.length > 520) this.particles.splice(0, this.particles.length - 520)
  }

  private dust(x: number, z: number, n: number): void {
    for (let i = 0; i < n; i++) {
      this.fx({
        x: x + rand(-8, 8),
        z,
        y: rand(1, 6),
        vx: rand(-50, 50),
        vz: rand(-20, 20),
        vy: rand(16, 50),
        color: '#cbb892',
        life: rand(0.16, 0.32),
        size: 2,
        g: 180,
      })
    }
  }

  private stamp(
    clip: string,
    x: number,
    z: number,
    y: number,
    life: number,
    scale: number,
    additive: boolean,
    facing: 1 | -1,
    spin = 0,
  ): void {
    this.spriteFx.push({ clip, x, z, y, life, max: life, scale, facing, additive, spin })
    if (this.spriteFx.length > 64) this.spriteFx.splice(0, this.spriteFx.length - 64)
  }

  /** 金色念气电弧：从中心向外锯齿放射（觉醒技能用）。 */
  private nenArcs(x: number, z: number, y: number, r: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const ang = rand(0, Math.PI * 2)
      const pts: { x: number; z: number; y: number }[] = []
      const segs = 5
      for (let j = 0; j <= segs; j++) {
        const t = j / segs
        pts.push({
          x: x + Math.cos(ang) * r * t + rand(-16, 16),
          z: z + rand(-10, 10),
          y: y + Math.sin(ang) * r * 0.55 * t + rand(-18, 18),
        })
      }
      this.arcs.push({ points: pts, life: 0.22, max: 0.22 })
    }
    if (this.arcs.length > 40) this.arcs.splice(0, this.arcs.length - 40)
  }

  /** 螺旋粒子：绕中心旋转上升（龙卷/双龙盘旋感），数量有界。 */
  private spiralFx(x: number, z: number, r: number, n: number, up: number, colors: string[]): void {
    for (let i = 0; i < n; i++) {
      const ang = rand(0, Math.PI * 2)
      const rr = r * rand(0.35, 1)
      this.fx({
        x: x + Math.cos(ang) * rr, z: z + Math.sin(ang) * 30, y: rand(4, 60),
        vx: -Math.sin(ang) * rand(220, 420), vz: Math.cos(ang) * 60, vy: up * rand(0.7, 1.3),
        color: colors[i % colors.length], life: rand(0.45, 0.85), size: 4,
      })
    }
  }

  private brass(x: number, z: number, y: number, facing: number): void {
    this.fx({
      x,
      z: z + rand(-4, 4),
      y,
      vx: -facing * rand(50, 130),
      vz: rand(-30, 30),
      vy: rand(80, 170),
      color: Math.random() > 0.35 ? '#e6b15a' : '#f4e2b0',
      life: 0.42,
      size: 2,
      g: 980,
    })
  }

  private impactSparks(e: Actor, element: Element, heavy: boolean, skillId: string): void {
    const sign = Math.sign(e.x - this.player.x)
    const facing: 1 | -1 = sign < 0 ? -1 : 1
    const y = e.y + e.height * 0.55
    const plasma = this.buffT > 0
    if (skillId === 'laser') this.stamp('hits', e.x, e.z, y, 0.22, 1.3, true, facing)
    else if (skillId.startsWith('b')) this.stamp('blood-slash-red', e.x, e.z, y, 0.16, skillId === 'bcrash' ? 0.72 : 0.5, true, facing)
    else if (skillId === 'kick') this.stamp('slash', e.x, e.z, y, 0.18, 1.25, true, facing)
    else if (skillId === 'basic' || (skillId === 'gatling' && Math.random() < 0.55)) {
      this.stamp(plasma ? 'muzzle-ion' : 'muzzle-fire', e.x, e.z, y, 0.1, skillId === 'gatling' ? 0.65 : 0.75, true, facing)
    }
    if ((skillId === 'gatling' || skillId === 'flame') && Math.random() > 0.28) return
    const color =
      skillId.startsWith('b') ? '#ff3344' : skillId === 'gatling' ? '#ffe14a' : element === 'fire' ? '#ff8a3a' : element === 'elec' ? '#9be7ff' : element === 'light' ? '#fff3bf' : '#fff6ea'
    const n = heavy ? 6 : 3
    const dir = Math.sign(e.x - this.player.x || this.player.facing)
    for (let i = 0; i < n; i++) {
      this.fx({
        x: e.x,
        z: e.z,
        y: e.y + e.height * 0.55,
        vx: dir * rand(40, 160),
        vz: rand(-40, 40),
        vy: rand(20, 120),
        color: i === 0 ? '#fff' : color,
        life: 0.16,
        size: heavy ? 3 : 2,
        g: 420,
      })
    }
  }

  private floatText(x: number, z: number, y: number, text: string, color: string, size: number): void {
    this.texts.push({ x, z, y, vy: 28, text, color, life: 0.7, max: 0.7, size })
    if (this.texts.length > 48) this.texts.splice(0, this.texts.length - 48)
  }

  private tickHoly(dt: number): void {
    const p = this.player
    if (!p || p.dead) return
    if (this.blessT > 0) this.blessT -= dt
    if (this.fortT > 0) this.fortT -= dt
    if (this.wisdomT > 0) this.wisdomT -= dt
    if (this.angelT > 0) this.angelT -= dt
    if (this.honorT > 0) this.honorT -= dt
    if (this.frenzyT > 0) {
      this.frenzyT -= dt
      if (Math.random() < 0.75) this.fx({ x:p.x+rand(-30,30), z:p.z+rand(-12,12), y:rand(2,70), vx:rand(-36,36), vy:rand(70,190), color:Math.random()>0.35?'#e0112f':'#ffb0a0', life:0.34, size:3 })
    }
    if (this.furyT > 0) {
      this.furyT -= dt
      p.hp = Math.max(1, p.hp - p.maxHp * BLOOD.fury.drain * dt)
      if (Math.random() < 0.6) this.fx({ x:p.x+rand(-34,34), z:p.z+rand(-12,12), y:rand(2,84), vx:rand(-30,30), vy:rand(60,170), color:Math.random()>0.3?'#ff2233':'#ffd0c8', life:0.3, size:3 })
      if (this.furyT <= 0) this.floatText(p.x, p.z, p.y + 76, '双刀消散', '#ff8a7a', 14)
    }
    if (this.comboWindowT > 0) { this.comboWindowT -= dt; if (this.comboWindowT <= 0) this.comboNext = 0 }
    if (this.bloodT > 0) this.bloodT -= dt
    if (this.deathT > 0) this.deathT -= dt
    if (this.bladeT > 0) {
      if (Math.random() < 0.5) this.fx({ x:p.x+rand(-26,26), z:p.z+rand(-10,10), y:rand(4,76), vx:rand(-24,24), vy:rand(50,140), color:Math.random()>0.4?'#ffd36a':'#fff6d0', life:0.3, size:3 })
    }
    if (this.windT > 0) {
      if (Math.random() < 0.6) this.fx({ x:p.x+rand(-36,36), z:p.z+rand(-14,14), y:rand(2,60), vx:-p.facing*rand(60,160), vy:rand(-10,40), color:'#b6ffd8', life:0.28, size:2 })
    }
    if (this.domeT > 0) this.domeT -= dt
    if (this.orbitT > 0 && this.isNen()) {
      this.orbitTick -= dt
      // Three nen orbs circle the body; stamp them so they read in game.
      for (let i = 0; i < 3; i++) {
        const ang = this.time * 3.4 + (i * Math.PI * 2) / 3
        if (Math.random() < 0.55) this.stamp('nen-orb', p.x + Math.cos(ang) * 74, p.z + Math.sin(ang) * 30, 44 + Math.sin(ang * 2) * 16, 0.16, 0.52, true, 1)
      }
      if (this.orbitTick <= 0) {
        this.orbitTick = 0.42
        this.explode(p.x, p.z, NEN.orbit.radius + this.computed.mods.orbitRadius, { coeff: NEN.orbit.coeff * this.computed.mods.orbitMul, element: 'light', skillId: 'norbit', knock: 30, hitstun: 0.18, hitstop: 0, shake: 0.06 })
      }
    }
    if (this.guardT > 0) { this.guardT -= dt; if (this.guardT <= 0) this.shield = 0 }
    if (this.shieldCd > 0) this.shieldCd -= dt
    if (this.honorT > 0 && this.isPriest() && p.hp > 0 && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.008 * this.computed.mods.healMul * dt)
    }
    if (this.blessT > 0 && this.isPriest() && Math.random() < 0.7) {
      this.fx({ x: p.x + rand(-26, 26), z: p.z + rand(-10, 10), y: rand(4, 84), vx: rand(-24, 24), vy: rand(60, 170), color: Math.random() > 0.4 ? '#ffd36a' : '#fff6d0', life: 0.32, size: 3 })
    }
    // 圣光天启持续光域
    for (const zn of this.priestZones) {
      zn.t -= dt; zn.tick -= dt
      if (zn.follow) { zn.x = p.x; zn.z = p.z }
      if (Math.random() < 0.8) this.fx({ x: zn.x + rand(-zn.radius, zn.radius) * 0.8, z: zn.z + rand(-40, 40), y: rand(2, 90), vx: rand(-30, 30), vy: rand(70, 200), color: Math.random() > 0.35 ? '#ffd36a' : '#fff6d0', life: 0.36, size: 3 })
      if (zn.tick <= 0 && zn.t > 0) {
        zn.tick = 0.42
        this.explode(zn.x, zn.z, zn.radius, { coeff: zn.coeff, element: 'light', skillId: zn.skillId, heavy: true, knock: 26, hitstun: 0.22, hitstop: 0.02, shake: 0.18 })
        this.beams.push({ x: zn.x + rand(-zn.radius, zn.radius) * 0.5, z: zn.z + rand(-24, 24), y: 0, len: 300, dir: 1, thick: 30, life: 0.4, max: 0.4, color: '#fff6d0', tx: zn.x, tz: zn.z, vertical: true, style: 'judgment' })
        this.booms.push({ x: zn.x, z: zn.z, r: zn.radius * 0.42, life: 0.3, max: 0.3, color: '#ffe9a8' })
        this.holyPush('seal', zn.x, zn.z, 0, zn.radius * 0.8, 0.5)
      }
    }
    this.priestZones = this.priestZones.filter((zn) => zn.t > 0)
  }

  private holyAuras(): { id: string; name: string; t: number; color: string }[] {
    const rows = [
      { id: 'hbless', name: '勇气祝福', t: this.blessT, color: '#ffe08a' },
      { id: 'hfort', name: '守护祝福', t: this.fortT, color: '#9ad7ff' },
      { id: 'hwisdom', name: '智慧祝福', t: this.wisdomT, color: '#c8a8ff' },
      { id: 'hangel', name: '天使祝福', t: this.angelT, color: '#fff3bf' },
      { id: 'haura', name: '圣光天启', t: this.honorT, color: '#ffd36a' },
      { id: 'bfrenzy', name: '暴走', t: this.frenzyT, color: '#ff3344' },
      { id: 'bfury', name: '狂暴之力', t: this.furyT, color: '#ff2233' },
      { id: 'bblood', name: '嗜血', t: this.bloodT, color: '#c1122f' },
      { id: 'bdeath', name: '死亡抗拒', t: this.deathT, color: '#ff6a5a' },
      { id: 'nblade', name: '光之兵刃', t: this.bladeT, color: '#ffd36a' },
      { id: 'nwind', name: '风之气息', t: this.windT, color: '#b6ffd8' },
      { id: 'norbit', name: '念力环绕', t: this.orbitT, color: '#ffb15a' },
      { id: 'ntiger', name: '龙虎拳', t: this.tigerT, color: '#ffb15a' },
    ]
    return rows.filter((row) => row.t > 0)
  }

  private wantHolyBasic(): void {
    if (this.player.hitstun > 0 || this.player.dead) return
    if (this.player.y > 14) {
      this.holyAir()
      return
    }
    if (this.dashT > 0.02) {
      this.holyDash()
      return
    }
    if (this.action?.kind === 'basic' && this.action.skillId === 'hbasic' && this.action.step < 2) {
      this.action.queue = true
      return
    }
    if (this.action && !this.action.cancelable) {
      this.buf = 'hbasic'
      this.bufT = 0.28
      return
    }
    this.startHolyBasic(0)
  }

  private startHolyBasic(step: number): void {
    this.action = {
      kind: 'basic',
      skillId: 'hbasic',
      t: 0,
      dur: [0.24, 0.24, 0.36][step] / this.atkMul(),
      step,
      fired: false,
      queue: false,
      cancelable: false,
      allowJump: false,
      allowMove: false,
      superArmor: false,
      shot: 0,
    }
  }

  private tickHolyBasic(a: ActionState): void {
    if (!a.fired && a.t >= 0.06) {
      a.fired = true
      a.allowJump = true
      const step = a.step
      const hits = this.holySwing(step === 2 ? 156 : 138, 62, {
        coeff: HOLY.basic[step],
        element: 'light',
        skillId: 'hbasic',
        basic: true,
        knock: [48, 70, 150][step],
        launch: step === 2 ? 280 : 0,
        hitstop: step === 2 ? 0.05 : 0.016,
        shake: step === 2 ? 0.28 : 0.08,
      })
      this.holySlash(step === 2 ? 118 : 96, step)
      for (const e of hits.slice(0, 3)) this.holyBurst(e.x, e.z, 44, step === 2 ? 1.5 : 0.8)
      audio.kick()
    }
    if (a.t > a.dur * 0.58) a.cancelable = true
    if (a.t >= a.dur) {
      if (a.queue && a.step < 2) this.startHolyBasic(a.step + 1)
      else this.action = null
    }
  }

  private holyAir(): void {
    if (this.airUsed) return
    if (this.action && !this.action.cancelable && this.action.kind !== 'basic') return
    this.airUsed = true
    this.action = null
    const airHits = this.holySwing(138, 56, {
      coeff: HOLY.air,
      element: 'light',
      skillId: 'hbasic',
      basic: true,
      knock: 20,
      launch: 280,
      hitstop: 0.03,
      shake: 0.14,
    })
    this.holySlash(92, 1)
    for (const e of airHits.slice(0, 2)) this.holyBurst(e.x, e.z, 40, 0.9)
    audio.kick()
  }

  private holyDash(): void {
    if (this.action && !this.action.cancelable && this.action.kind !== 'basic') return
    this.dashT = 0.04
    const dashHits = this.holySwing(148, 60, {
      coeff: HOLY.dash,
      element: 'light',
      skillId: 'hbasic',
      basic: true,
      knock: 110,
      hitstop: 0.05,
      shake: 0.28,
    })
    this.holySlash(108, 0)
    for (const e of dashHits.slice(0, 3)) this.holyBurst(e.x, e.z, 42, 1.1)
    audio.kick()
    this.action = {
      kind: 'dashshot',
      skillId: 'hbasic',
      t: 0,
      dur: 0.18,
      step: 0,
      fired: true,
      queue: false,
      cancelable: true,
      allowJump: true,
      allowMove: false,
      superArmor: false,
      shot: 0,
    }
  }

  private wantHolyStrike(): void {
    if (this.player.hitstun > 0 || this.player.dead) return
    if ((this.cooldowns.hhammer ?? 0) > 0) return
    if (this.action && !this.action.cancelable) {
      this.buf = 'hhammer'
      this.bufT = 0.28
      return
    }
    if (!this.spend(SKILLS.hhammer.mp)) return
    this.startCd('hhammer', SKILLS.hhammer.cd)
    this.maybeMissiles()
    this.holyPush('hammer', this.player.x + this.player.facing * 56, this.player.z, 0, 78, 0.55, 0, 0.18)
    this.action = {
      kind: 'kick',
      skillId: 'hhammer',
      t: 0,
      dur: 0.36,
      step: 0,
      fired: false,
      queue: false,
      cancelable: false,
      allowJump: false,
      allowMove: false,
      superArmor: true,
      shot: 0,
    }
    audio.kick()
  }

  private tickHolyStrike(a: ActionState): void {
    if (!a.fired && a.t >= 0.1) {
      a.fired = true
      const p = this.player
      const x = p.x + p.facing * 56
      this.explode(x, p.z, HOLY.hammer.radius, {
        coeff: HOLY.hammer.coeff,
        element: 'light',
        skillId: 'hhammer', heavy: true,
        launch: HOLY.hammer.launch,
        knock: 36,
        hitstun: 0.5,
        hitstop: 0.07,
        shake: 0.42,
      })
      this.holyPush('seal', x, p.z, 0, HOLY.hammer.radius, 0.55)
      this.holyBurst(x, p.z, 26, 2)
      this.booms.push({ x, z: p.z, r: HOLY.hammer.radius, life: 0.4, max: 0.4, color: '#ffe9a8' })
      this.beams.push({
        x,
        z: p.z,
        y: 0,
        len: 180,
        dir: 1,
        thick: 22,
        life: 0.28,
        max: 0.28,
        color: '#fff6d0',
        tx: x,
        tz: p.z,
        vertical: true,
        style: 'judgment',
      })
    }
    if (a.t > 0.2) {
      a.cancelable = true
      a.allowJump = true
    }
    if (a.t >= a.dur) this.action = null
  }

  private priestGate(id: string): boolean {
    if (this.player.hitstun > 0 || this.player.dead) return false
    if (this.action && !this.action.cancelable) { this.buf = id; this.bufT = 0.28; return false }
    const def = SKILLS[id]
    if (!def || (this.cooldowns[id] ?? 0) > 0) return false
    if (!this.spend(def.mp)) return false
    this.startCd(id, def.cd)
    if (def.heavy) this.maybeMissiles()
    return true
  }

  private priestAction(id: string, dur = 0.32): void {
    if (this.angelT > 0) dur /= 1 + HOLY.angel.cast
    this.action = { kind: 'recoil', skillId: id, t: 0, dur, step: 0, fired: true, queue: false, cancelable: false, allowJump: false, allowMove: false, superArmor: true, shot: 0 }
  }

  private castHoly(id: string): void {
    if (id === 'hbasic') { this.wantHolyBasic(); return }
    if (id === 'hhammer') { this.wantHolyStrike(); return }
    if (id === 'hjudge') {
      if (this.player.hitstun > 0 || this.player.dead) return
      if (this.action && !this.action.cancelable) { this.buf = 'hjudge'; this.bufT = 0.28; return }
      this.beginThird(id); return
    }
    // buff 技能：四祝福（勇气/守护/智慧/天使）
    if (id === 'hbless') {
      this.applyHolyBuff(id, () => { this.blessT = HOLY.courage.dur })
      return
    }
    if (id === 'hfort') {
      this.applyHolyBuff(id, () => { this.fortT = HOLY.guardian.dur })
      return
    }
    if (id === 'hwisdom') {
      this.applyHolyBuff(id, () => { this.wisdomT = HOLY.wisdom.dur })
      return
    }
    if (id === 'hangel') {
      this.applyHolyBuff(id, () => { this.angelT = HOLY.angel.dur })
      return
    }
    if (!this.priestGate(id)) return
    const p = this.player
    if (id === 'hcross') {
      // 神光十字：十字架砸地光晕爆发，命中延长全部祝福 buff（原版机制）
      const tx = clamp(p.x + p.facing * 130, 100, ROOM_W - 100)
      const before = this.actors.filter((e) => !e.dead && e.team === 'enemy').reduce((a, e) => a + e.hp, 0)
      this.explode(tx, p.z, HOLY.divineCross.radius, { coeff: HOLY.divineCross.coeff, element: 'light', skillId: id, heavy: true, knock: 180, launch: 420, hitstop: 0.09, shake: 0.7, pierceSa: true })
      const after = this.actors.filter((e) => !e.dead && e.team === 'enemy').reduce((a, e) => a + e.hp, 0)
      if (after < before) {
        const ext = HOLY.divineCross.extend
        if (this.blessT > 0) this.blessT += ext
        if (this.fortT > 0) this.fortT += ext
        if (this.wisdomT > 0) this.wisdomT += ext
        if (this.angelT > 0) this.angelT += ext
        if (this.honorT > 0) this.honorT += ext
        this.floatText(p.x, p.z, p.y + 92, `祝福延长 +${ext}s`, '#ffe08a', 15)
      }
      this.beams.push({ x: tx, z: p.z, y: 0, len: 380, dir: 1, thick: 64, life: 0.5, max: 0.5, color: '#fff6d0', tx, tz: p.z, vertical: true, style: 'judgment' })
      this.booms.push({ x: tx, z: p.z, r: HOLY.divineCross.radius, life: 0.45, max: 0.45, color: '#ffe9a8' })
      this.holyPush('seal', tx, p.z, 0, HOLY.divineCross.radius, 0.8)
      this.holyBurst(tx, p.z, 40, 2.6)
      this.stamp('ring', tx, p.z, 30, 0.55, 1.7, true, 1)
      this.priestAction(id, 0.42); audio.explosion(true); return
    }
    if (id === 'hjustice') {
      // 正义裁决：圣光之锤三记天降重砸，最后一记大范围爆开
      for (let i = 0; i < HOLY.justice.hits; i++) {
        const wx = clamp(p.x + p.facing * (110 + i * 90), 90, ROOM_W - 90)
        const last = i === HOLY.justice.hits - 1
        const delay = 0.16 + i * 0.22
        this.holyPush('hammer', wx, p.z, 0, last ? 150 : 116, delay + 0.42, 0, delay / (delay + 0.42))
        this.warn({ x: wx, z: p.z, rx: HOLY.justice.radius, rz: 84, delay, followPlayer: false, followId: 0, color: '#ffe08a',
          onFire: () => {
            this.explode(wx, p.z, HOLY.justice.radius, { coeff: HOLY.justice.coeff / HOLY.justice.hits, element: 'light', skillId: id, heavy: true, knock: last ? 260 : 90, launch: last ? 480 : 160, hitstop: 0.06, shake: last ? 0.7 : 0.4, pierceSa: last })
            this.beams.push({ x: wx, z: p.z, y: 0, len: 420, dir: 1, thick: last ? 72 : 48, life: 0.45, max: 0.45, color: '#fff6d0', tx: wx, tz: p.z, vertical: true, style: 'judgment' })
            this.booms.push({ x: wx, z: p.z, r: HOLY.justice.radius * 0.85, life: 0.36, max: 0.36, color: '#ffe9a8' })
            this.holyPush('seal', wx, p.z, 0, HOLY.justice.radius * (last ? 1.15 : 0.85), 0.65)
            this.holyBurst(wx, p.z, 36, last ? 3 : 2)
            this.stamp('ring', wx, p.z, 40, 0.45, 1.4, true, 1)
            audio.explosion(last)
          } })
      }
      this.floatText(p.x, p.z, p.y + 96, '正义裁决', '#ffe08a', 17)
      this.priestAction(id, 0.46); audio.kick(); return
    }
    if (id === 'horb') {
      // 胜利之矛：投掷光矛贯穿并钉住，矛身爆开
      const tx = clamp(p.x + p.facing * 330, 100, ROOM_W - 100)
      this.holyPush('spear', p.x + p.facing * 30, p.z, p.y + 58, 330, 0.44)
      this.holyParticles(p.x + p.facing * 60, p.z, p.y + 46, 1.2, 30)
      this.warn({ x: tx, z: p.z, rx: 120, rz: 76, delay: 0.22, followPlayer: false, followId: 0, color: '#ffe08a',
        onFire: () => {
          this.explode(tx, p.z, 128, { coeff: HOLY.spear.coeff, element: 'light', skillId: id, heavy: true, knock: 40, launch: 200, hitstun: 0.65, hitstop: 0.08, shake: 0.55, pierceSa: true })
          this.beams.push({ x: tx, z: p.z, y: 0, len: 340, dir: 1, thick: 40, life: 0.45, max: 0.45, color: '#fff6d0', tx, tz: p.z, vertical: true, style: 'judgment' })
          this.holyPush('seal', tx, p.z, 0, 128, 0.6)
          this.holyBurst(tx, p.z, 52, 2.4)
          audio.explosion(false)
        } })
      // 沿途贯穿
      this.holySwing(360, 64, { coeff: HOLY.spear.coeff * 0.35, element: 'light', skillId: id, heavy: true, knock: 30, hitstun: 0.3, hitstop: 0.02, shake: 0.15 })
      this.priestAction(id, 0.36); audio.kick(); return
    }
    if (id === 'haura') {
      // 圣光天启（一觉）：十字架落下持续光域 + 自身增伤回血窗口
      const tx = clamp(p.x + p.facing * 150, 120, ROOM_W - 120)
      this.priestZones.push({ x: tx, z: p.z, t: HOLY.apocalypse.ticks * 0.42, tick: 0.01, coeff: HOLY.apocalypse.coeff, radius: HOLY.apocalypse.radius, skillId: id, follow: false, burn: 0 })
      this.honorT = HOLY.apocalypse.window
      this.floatText(p.x, p.z, p.y + 96, '圣光天启', '#ffe08a', 18)
      this.beams.push({ x: tx, z: p.z, y: 0, len: 460, dir: 1, thick: 80, life: 0.6, max: 0.6, color: '#fff6d0', tx, tz: p.z, vertical: true, style: 'judgment' })
      this.holyPush('seal', tx, p.z, 0, HOLY.apocalypse.radius, 1.1)
      this.holyBurst(tx, p.z, 60, 3)
      this.priestAction(id, 0.5); audio.explosion(true); return
    }
    if (id === 'hhonor') {
      // 救赎彼岸：惩戒圣枪（二觉）：圣枪天降大半屏
      const tx = clamp(p.x + p.facing * 170, 130, ROOM_W - 130)
      this.holyPush('skyspear', tx, p.z, 0, HOLY.salvation.radius, 0.95, 0, 0.47)
      this.warn({ x: tx, z: p.z, rx: HOLY.salvation.radius, rz: HOLY.salvation.radius * 0.62, delay: 0.45, followPlayer: false, followId: 0, color: '#ffe08a',
        onFire: () => {
          this.explode(tx, p.z, HOLY.salvation.radius, { coeff: HOLY.salvation.coeff, element: 'light', skillId: id, heavy: true, knock: 260, launch: 640, hitstun: 0.8, hitstop: 0.16, shake: 1.1, pierceSa: true })
          this.beams.push({ x: tx, z: p.z, y: 0, len: 500, dir: 1, thick: 96, life: 0.65, max: 0.65, color: '#fff6d0', tx, tz: p.z, vertical: true, style: 'judgment' })
          for (let i = 0; i < 6; i++) this.beams.push({ x: tx + rand(-260, 260), z: p.z + rand(-40, 40), y: 0, len: 360, dir: 1, thick: 34, life: 0.5, max: 0.5, color: '#ffe9a8', tx, tz: p.z, vertical: true, style: 'judgment' })
          this.holyPush('seal', tx, p.z, 0, HOLY.salvation.radius, 1)
          this.holyBurst(tx, p.z, 70, 3.6)
          this.flash = Math.max(this.flash, 0.55)
          audio.explosion(true)
        } })
      this.floatText(p.x, p.z, p.y + 96, '救赎彼岸：惩戒圣枪', '#ffe08a', 18)
      this.priestAction(id, 0.55); audio.kick(); return
    }
  }

  private applyHolyBuff(id: string, apply: () => void): void {
    if (this.player.dead) return
    const def = SKILLS[id]
    if (!def || (this.cooldowns[id] ?? 0) > 0) return
    if (this.action && !this.action.cancelable) return
    if (!this.spend(def.mp)) return
    this.startCd(id, def.cd)
    apply()
    this.buffPop = 0.28
    // 四祝福各自施放特效：勇气上升箭羽/守护护盾环/智慧书页光/天使羽翼（render 按 step 区分）
    const step = id === 'hbless' ? 0 : id === 'hfort' ? 1 : id === 'hwisdom' ? 2 : 3
    this.holyPush('buff', this.player.x, this.player.z, this.player.y, 64, 0.75, step)
    this.holyParticles(this.player.x, this.player.z, this.player.y + 30, 1.6, 44)
    audio.buff()
    this.floatText(this.player.x, this.player.z, this.player.y + 64, def.name, '#fff3bf', 15)
  }

  private holySwing(reach: number, width: number, spec: HitSpec): Actor[] {
    const p = this.player
    const hits: Actor[] = []
    for (const e of this.actors) {
      if (e.dead) continue
      const dx = (e.x - p.x) * p.facing
      if (dx > -12 && dx < reach && Math.abs(e.z - p.z) < Math.min(150, width * 1.4) && e.y < 96) { this.hurtEnemy(e, spec); hits.push(e) }
    }
    return hits
  }

  /** 圣光特效入队（上限防粒子爆炸时刷屏）。 */
  private holyPush(kind: HolyFx['kind'], x: number, z: number, y: number, r: number, life: number, step = 0, hitAt = 0.55): void {
    this.holyFx.push({ kind, x, z, y, r, dir: this.player.facing, life, max: life, step, hitAt })
    if (this.holyFx.length > 40) this.holyFx.splice(0, this.holyFx.length - 40)
  }

  /** 圣光粒子：金白双色、上飘+外散，密度随 power（1 普攻 / 3 大招）。 */
  private holyParticles(x: number, z: number, y: number, power: number, spread = 60): void {
    const n = Math.round(8 * power)
    for (let i = 0; i < n; i++) {
      const ang = rand(0, Math.PI * 2)
      this.fx({
        x: x + rand(-spread, spread) * 0.6, z: z + rand(-18, 18), y: y + rand(0, 40),
        vx: Math.cos(ang) * rand(30, 150) * Math.min(2, power * 0.7),
        vy: rand(60, 260) * Math.min(1.8, power * 0.6),
        color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffd36a' : '#fff3bf',
        life: rand(0.25, 0.55), size: i % 4 === 0 ? 4 : 3,
      })
    }
  }

  /** 命中爆闪：十字光爆 + 粒子，power 决定大小。 */
  private holyBurst(x: number, z: number, y: number, power = 1): void {
    this.holyPush('crossburst', x, z, y, 26 + power * 16, 0.3 + power * 0.05)
    this.holyParticles(x, z, y, power)
  }

  /** 大十字挥舞光弧：step 0 横扫 / 1 反手上挑 / 2 下劈终结（带地面光纹）。 */
  private holySlash(reach: number, step = 0): void {
    const p = this.player
    this.holyPush('arc', p.x, p.z, p.y, reach, step === 2 ? 0.42 : 0.34, step)
    this.holyParticles(p.x + p.facing * reach * 0.55, p.z, p.y + 30, step === 2 ? 1.6 : 0.8, reach * 0.5)
    if (step === 2) this.holyPush('seal', p.x + p.facing * reach * 0.72, p.z, 0, reach * 0.62, 0.5)
  }

  private wantBloodBasic(): void {
    if (this.player.hitstun > 0 || this.player.dead) return
    if (this.player.y > 14) { this.bloodAir(); return }
    if (this.dashT > 0.02) { this.bloodDash(); return }
    // Pressing X any time during a swing queues the next combo step; the
    // combo also survives a short window after the swing ends, DNF-style.
    if (this.action?.kind === 'basic' && this.action.skillId === 'bbasic' && this.action.step < 3) { this.action.queue = true; return }
    if (this.action && !this.action.cancelable) { this.buf = 'bbasic'; this.bufT = 0.35; return }
    this.startBloodBasic(this.comboWindowT > 0 ? this.comboNext : 0)
  }

  private startBloodBasic(step: number): void {
    // Four-step combo: 横斩 -> 反手斩 -> 上挑 -> 收尾重劈.
    // Each step is quicker than the last until the heavy finisher.
    const dual = this.furyT > 0
    const dur = (dual ? [0.24, 0.22, 0.26, 0.44] : [0.31, 0.29, 0.33, 0.54])[step] / this.atkMul()
    this.comboWindowT = 0
    this.action = { kind:'basic', skillId:'bbasic', t:0, dur, step, fired:false, queue:false, cancelable:false, allowJump:false, allowMove:false, superArmor:step===3, shot:0 }
  }

  private tickBloodBasic(a: ActionState): void {
    const dual = this.furyT > 0
    const finisher = a.step === 3
    const hitAt = (dual ? [0.1, 0.09, 0.12, 0.19] : [0.14, 0.12, 0.15, 0.24])[a.step] / this.atkMul()
    if (!a.fired && a.t >= hitAt) {
      a.fired = true; a.allowJump = true
      const p = this.player
      p.x = clamp(p.x + p.facing * [38, 34, 42, 60][a.step], 56, ROOM_W - 56)
      const reach = [198, 192, 206, 244][a.step]
      // Small knockback on the first three hits keeps enemies inside the
      // combo; the finisher launches them away.
      this.bloodSwing(reach, finisher ? 96 : 84, {
        coeff: BLOOD.basic[a.step] * (dual ? 1.12 : 1), element:'phys', skillId:'bbasic', basic:true,
        knock: [42, 52, 68, 230][a.step], launch: [0, 0, 400, 780][a.step],
        hitstun: finisher ? 0.62 : 0.4, hitstop: [0.04, 0.04, 0.055, 0.12][a.step],
        shake: [0.24, 0.26, 0.36, 0.78][a.step], burn: 2.4,
      })
      if (a.step === 0) this.bloodArc('blood-slash-blue', 94, 62, 1.08)
      else if (a.step === 1) this.bloodArc('blood-slash-red', 90, 32, 1.06)
      else if (a.step === 2) this.bloodArc('blood-slash-blue', 98, 70, 1.14)
      else {
        this.bloodArc('blood-slash-blue', 100, 70, 1.16)
        this.bloodArc('blood-slash-red', 96, 34, 1.1)
        this.stamp('blood-eruption', p.x + p.facing * 98, p.z, 0, 0.5, 0.78, false, p.facing)
        this.flash = Math.max(this.flash, 0.16)
      }
      audio.kick()
    }
    // Queued next step cancels the recovery, so mashing X flows as one combo.
    if (a.queue && a.step < 3 && a.t >= a.dur * 0.58) { this.startBloodBasic(a.step + 1); return }
    if (a.t > a.dur * (finisher ? 0.68 : 0.5)) a.cancelable = true
    if (a.t >= a.dur) {
      if (a.step < 3) { this.comboNext = a.step + 1; this.comboWindowT = 0.45 }
      else { this.comboNext = 0; this.comboWindowT = 0 }
      this.action = null
    }
  }

  private bloodAir(): void {
    if (this.airUsed) return
    if (this.action && !this.action.cancelable && this.action.kind !== 'basic') return
    this.airUsed = true; this.action = null
    this.bloodSwing(196, 78, { coeff:BLOOD.air, element:'phys', skillId:'bbasic', basic:true, knock:60, launch:420, hitstop:0.05, shake:0.3, burn:2.4 })
    this.bloodArc('blood-slash-blue', 90, 48, 1.05)
    if (this.furyT > 0) this.bloodArc('blood-slash-red', 86, 22, 1)
    audio.kick()
  }

  private bloodDash(): void {
    if (this.action && !this.action.cancelable && this.action.kind !== 'basic') return
    this.dashT = 0.04
    const p = this.player
    p.x = clamp(p.x + p.facing * 54, 56, ROOM_W - 56)
    this.bloodSwing(224, 84, { coeff:BLOOD.dash, element:'phys', skillId:'bbasic', basic:true, knock:190, launch:300, hitstop:0.07, shake:0.45, burn:2.8 })
    this.bloodArc('blood-slash-red', 104, 36, 1.2)
    this.bloodArc('blood-slash-blue', 96, 64, 0.95)
    audio.kick()
    this.action = { kind:'dashshot', skillId:'bbasic', t:0, dur:0.24, step:0, fired:true, queue:false, cancelable:true, allowJump:true, allowMove:false, superArmor:true, shot:0 }
  }

  private wantMountain(): void {
    if (this.player.hitstun > 0 || this.player.dead) return
    if ((this.cooldowns.bmountain ?? 0) > 0) return
    if (this.action && !this.action.cancelable) { this.buf = 'bmountain'; this.bufT = 0.35; return }
    if (!this.spend(SKILLS.bmountain.mp)) return
    this.startCd('bmountain', SKILLS.bmountain.cd)
    this.player.vy = Math.max(this.player.vy, 560)
    this.action = { kind:'kick', skillId:'bmountain', t:0, dur:0.66, step:0, fired:false, queue:false, cancelable:false, allowJump:false, allowMove:false, superArmor:true, shot:0 }
    audio.kick()
  }

  private tickMountain(a: ActionState, dt: number): void {
    const p = this.player
    if (a.t < 0.34) {
      p.x = clamp(p.x + p.facing * 360 * dt, 56, ROOM_W - 56)
      if (a.t > 0.2) p.vy = Math.min(p.vy, 90) // brief hang at the top before the slam
    }
    if (!a.fired && a.t >= 0.4) {
      a.fired = true; p.vy = Math.min(p.vy, -760); p.y = Math.min(p.y, 26)
      const x = p.x + p.facing * 66
      this.explode(x, p.z, BLOOD.mountain.radius, { coeff:BLOOD.mountain.coeff, element:'phys', skillId:'bmountain', launch:780, knock:80, hitstun:0.5, hitstop:0.1, shake:0.8, burn:3.2 })
      this.stamp('blood-eruption', x, p.z, 0, 0.55, 0.92, false, p.facing)
      this.decals.push({ kind:'scorch', x, z:p.z, rx:BLOOD.mountain.radius * 0.85, life:3.2, max:3.2, color:'#8f0f22' })
      this.flash = Math.max(this.flash, 0.16)
      audio.explosion(false)
    }
    if (a.t > 0.54) { a.cancelable = true; a.allowJump = true }
    if (a.t >= a.dur) this.action = null
  }

  private castBlood(id: string): void {
    if (id === 'bbasic') { this.wantBloodBasic(); return }
    if (id === 'bmountain') { this.wantMountain(); return }
    if (this.player.dead || this.player.hitstun > 0) return
    const def = SKILLS[id]
    if (!def || (this.cooldowns[id] ?? 0) > 0) return
    if (this.action && !this.action.cancelable) { this.buf = id; this.bufT = 0.35; return }
    if (!this.spend(def.mp)) return
    this.startCd(id, def.cd)
    if (def.heavy) this.maybeMissiles()
    const p = this.player
    if (id === 'bfrenzy' || id === 'bfury' || id === 'bblood' || id === 'bdeath') {
      if (id === 'bfrenzy') this.frenzyT = BLOOD.frenzy.dur * this.computed.mods.frenzyDur
      if (id === 'bfury') this.furyT = BLOOD.fury.dur * this.computed.mods.frenzyDur
      if (id === 'bblood') this.bloodT = BLOOD.bloodlust.dur
      if (id === 'bdeath') {
        const heal = Math.round(p.maxHp * BLOOD.death.heal)
        p.hp = Math.min(p.maxHp, p.hp + heal)
        this.shield = Math.max(this.shield, Math.round(p.maxHp * BLOOD.death.shield))
        this.guardT = Math.max(this.guardT, BLOOD.death.dur)
        this.deathT = BLOOD.death.dur
        p.saTimer = Math.max(p.saTimer, 0.8)
        this.floatText(p.x, p.z, p.y + 84, `+${heal}`, '#7dffb0', 17)
        for (let i = 0; i < 16; i++) this.fx({ x:p.x+rand(-34,34), z:p.z+rand(-14,14), y:rand(10,90), vx:rand(-24,24), vy:rand(40,110), color:i%3?'#7dffb0':'#eaffea', life:0.55, size:3 })
      }
      this.buffPop = 0.4; audio.buff()
      this.floatText(p.x, p.z, p.y + 76, id === 'bfury' ? '狂暴之力 · 双刀' : def.name, '#ff5a4a', 17)
      this.stamp('blood-pool', p.x, p.z, 0, 0.7, 0.82, false, p.facing)
      this.stamp('blood-eruption', p.x, p.z, 0, 0.5, 0.72, true, p.facing)
      this.flash = Math.max(this.flash, id === 'bfury' ? 0.24 : id === 'bfrenzy' ? 0.18 : 0.12)
      const dur = id === 'bfury' || id === 'bfrenzy' ? 0.58 : 0.46
      this.action = { kind:'recoil', skillId:id, t:0, dur, step:0, fired:true, queue:false, cancelable:false, allowJump:false, allowMove:false, superArmor:true, shot:1 }
      return
    }
    if (id === 'bdoom') { this.beginThird(id, true); return }
    const dur = id === 'bcrash' ? 0.98 : id === 'bcross' ? 0.6 : id === 'bhand' ? 0.68 : id === 'brage' ? 0.76 : 0.56
    if (id === 'bcrash') p.vy = Math.max(p.vy, 800)
    if (id === 'brage') this.decals.push({ kind:'shock', x:p.x, z:p.z, rx:BLOOD.rage.radius, life:0.34, max:0.34, color:'#ff5a3c' })
    this.action = { kind:'recoil', skillId:id, t:0, dur, step:0, fired:false, queue:false, cancelable:false, allowJump:false, allowMove:false, superArmor:true, shot:0 }
    audio.kick()
  }

  private tickBloodSkill(a: ActionState, dt: number): void {
    const p = this.player
    const id = a.skillId
    if (id === 'bcross') {
      const times = [0.17, 0.38]
      while (a.shot < 2 && a.t >= times[a.shot]) {
        p.x = clamp(p.x + p.facing * 46, 56, ROOM_W - 56)
        this.bloodSwing(232, 88, { coeff:BLOOD.cross.coeff, element:'phys', skillId:id, knock:a.shot?270:150, launch:a.shot?560:0, hitstun:0.42, hitstop:a.shot?0.09:0.06, shake:a.shot?0.62:0.42, burn:3.6 })
        if (a.shot === 0) this.stamp('blood-cross-h', p.x + p.facing * 118, p.z, p.y + 54, 0.3, 1.02, true, p.facing)
        else this.stamp('blood-cross-v', p.x + p.facing * 112, p.z, p.y + 62, 0.34, 0.92, true, p.facing)
        audio.kick(); a.shot++
      }
    } else if (id === 'bhand') {
      const x = p.x + p.facing * 84
      if (a.shot === 0 && a.t >= 0.16) {
        a.shot = 1
        // Demon hand reaches in and pins everything it catches before the crush.
        for (const e of this.actors) {
          if (e.dead) continue
          const dx = (e.x - p.x) * p.facing
          if (dx > -10 && dx < 168 && Math.abs(e.z - p.z) < 110 && e.y < 150) {
            // 霸体目标（Boss/安图恩全程霸体/真霸体/霸体脱离）不被抓取位移与定身，
            // 只闪一下表示命中；后续爆炸照常结算并叠压制。
            const armored = (e.superArmor || e.boss || this.dungeonId === 'anton' || (e.stunGuardT ?? 0) > 0) && e.broken <= 0
            if (!armored) {
              e.x += (x - e.x) * 0.55; e.z += (p.z - e.z) * 0.55
              e.vx = 0; e.vz = 0; e.hitstun = Math.max(e.hitstun, 0.34)
            }
            e.flash = 0.12
          }
        }
        this.stamp('blood-claw', x, p.z, p.y + 52, 0.52, 0.92, false, p.facing)
      }
      if (!a.fired && a.t >= 0.44) {
        a.fired = true
        const hit = this.actors.some((e) => !e.dead && dist2(e.x, e.z, x, p.z) < BLOOD.hand.radius)
        this.explode(x, p.z, BLOOD.hand.radius, { coeff:BLOOD.hand.coeff, element:'phys', skillId:id, launch:520, knock:40, hitstun:0.55, hitstop:0.1, shake:0.72, burn:3.4 })
        if (hit) {
          const heal = Math.round(p.maxHp * BLOOD.hand.heal)
          p.hp = Math.min(p.maxHp, p.hp + heal)
          this.floatText(p.x, p.z, p.y + 80, `+${heal}`, '#ff8a7a', 16)
        }
        this.flash = Math.max(this.flash, 0.18)
        audio.explosion(false)
      }
    } else if (id === 'brage') {
      const times = [0.3, 0.42, 0.54]
      while (a.shot < 3 && a.t >= times[a.shot]) {
        const off = [-104, 0, 104][a.shot]
        this.stamp('blood-eruption', p.x + off, p.z + (a.shot === 1 ? 0 : a.shot === 0 ? 18 : -18), 0, 0.55, a.shot === 1 ? 1.05 : 0.82, false, p.facing)
        a.shot++
      }
      if (!a.fired && a.t >= 0.42) {
        a.fired = true
        this.explode(p.x, p.z, BLOOD.rage.radius, { coeff:BLOOD.rage.coeff, element:'phys', skillId:id, launch:860, knock:120, hitstun:0.58, hitstop:0.1, shake:0.85, burn:3.8 })
        this.stamp('blood-pool', p.x, p.z, 0, 0.8, 1.08, false, p.facing)
        this.flash = Math.max(this.flash, 0.2)
        audio.explosion(true)
      }
    } else if (id === 'bblade' && !a.fired && a.t >= 0.2) {
      a.fired = true
      p.x = clamp(p.x + p.facing * 30, 56, ROOM_W - 56)
      this.bullets.push(this.makeBullet({ kind:'pellet', x:p.x+p.facing*56, z:p.z, y:46, vx:p.facing*BLOOD.blade.speed, life:BLOOD.blade.life, radius:48, coeff:BLOOD.blade.coeff, element:'phys', skillId:id, pierce:10, knock:140, launch:340, hitstop:0.06, shake:0.5, hitstun:0.46, burn:4 }))
      this.stamp('blood-cross-h', p.x + p.facing * 102, p.z, p.y + 50, 0.26, 0.95, true, p.facing)
      audio.kick()
    } else if (id === 'bcrash') {
      if (a.t < 0.46) {
        p.x = clamp(p.x + p.facing * 300 * dt, 56, ROOM_W - 56)
        if (a.t > 0.28) p.vy = Math.min(p.vy, 110)
      }
      if (!a.fired && a.t >= 0.56) {
        a.fired = true; p.vy = Math.min(p.vy, -860); p.y = Math.min(p.y, 30)
        const x = p.x + p.facing * 72
        this.explode(x, p.z, BLOOD.crash.radius, { coeff:BLOOD.crash.coeff, element:'phys', skillId:id, heavy:true, launch:940, knock:190, hitstun:0.7, hitstop:0.14, shake:1, burn:4.8, pierceSa:true })
        this.stamp('blood-crater', x, p.z, 0, 0.85, 1.22, false, p.facing)
        this.stamp('blood-cross-v', x, p.z, 72, 0.4, 1.0, true, p.facing)
        this.decals.push({ kind:'scorch', x, z:p.z, rx:BLOOD.crash.radius * 0.9, life:5.5, max:5.5, color:'#8f0f22' })
        this.flash = Math.max(this.flash, 0.34)
        audio.explosion(true)
      }
      if (a.fired && a.shot === 0 && a.t >= 0.76) {
        a.shot = 1
        const x = p.x + p.facing * 72
        this.stamp('blood-eruption', x, p.z, 0, 0.6, 1.05, false, p.facing)
        this.explode(x, p.z, BLOOD.crash.radius * 0.62, { coeff:BLOOD.crash.coeff * 0.32, element:'phys', skillId:id, heavy:true, launch:620, knock:90, hitstun:0.45, hitstop:0.06, shake:0.55, burn:3 })
      }
    }
    if (a.t > a.dur * 0.74) { a.cancelable = true; a.allowJump = true }
    if (a.t >= a.dur) this.action = null
  }

  private bloodSwing(reach: number, width: number, spec: HitSpec): void {
    const p = this.player
    for (const e of this.actors) {
      if (e.dead) continue
      const dx = (e.x - p.x) * p.facing
      if (dx > -26 && dx < reach && Math.abs(e.z - p.z) < Math.min(170, width * 1.4) && e.y < 150) this.hurtEnemy(e, spec)
    }
  }

  private bloodArc(clip: string, reach: number, height: number, scale: number): void {
    const p = this.player
    this.stamp(clip, p.x + p.facing * reach, p.z, p.y + height, 0.3, scale, true, p.facing)
    for (let i = 0; i < 12; i++) {
      this.fx({ x:p.x+p.facing*rand(20,reach+70), z:p.z+rand(-16,16), y:p.y+rand(6,86), vx:p.facing*rand(70,210), vy:rand(-20,90), color:i%3?'#e0112f':'#ffb0a0', life:0.24, size:i%4?2:4 })
    }
  }

  // ---- Female nen master ----
  private wantNenBasic(): void {
    if (this.player.hitstun > 0 || this.player.dead) return
    if (this.player.y > 14) {
      if (this.airUsed) return
      this.airUsed = true
      this.action = null
      this.nenCharge = null
      this.bloodSwing(190, 80, { coeff: NEN.air, element: 'light', skillId: 'nbasic', basic: true, knock: 70, launch: 380, hitstop: 0.05, shake: 0.3 })
      this.stamp('nen-orb', this.player.x + this.player.facing * 80, this.player.z, this.player.y + 44, 0.3, 0.8, true, this.player.facing)
      audio.kick()
      return
    }
    if (this.dashT > 0.02) {
      this.dashT = 0.04
      const p = this.player
      p.x = clamp(p.x + p.facing * 58, 56, ROOM_W - 56)
      this.bloodSwing(216, 84, { coeff: NEN.dash, element: 'light', skillId: 'nbasic', basic: true, knock: 180, launch: 300, hitstop: 0.07, shake: 0.45 })
      this.stamp('nen-tiger', p.x + p.facing * 90, p.z, p.y + 46, 0.34, 0.9, true, p.facing)
      audio.kick()
      this.action = { kind: 'dashshot', skillId: 'nbasic', t: 0, dur: 0.24, step: 0, fired: true, queue: false, cancelable: true, allowJump: true, allowMove: false, superArmor: true, shot: 0 }
      return
    }
    if (this.action?.kind === 'basic' && this.action.skillId === 'nbasic' && this.action.step < 3) { this.action.queue = true; return }
    if (this.action && !this.action.cancelable) { this.buf = 'nbasic'; this.bufT = 0.35; return }
    this.startNenBasic(this.comboWindowT > 0 ? this.comboNext : 0)
  }

  private startNenBasic(step: number): void {
    const dur = [0.24, 0.24, 0.3, 0.46][step] / this.atkMul()
    this.comboWindowT = 0
    this.action = { kind: 'basic', skillId: 'nbasic', t: 0, dur, step, fired: false, queue: false, cancelable: false, allowJump: false, allowMove: false, superArmor: step === 3, shot: 0 }
  }

  private tickNenBasic(a: ActionState): void {
    const finisher = a.step === 3
    const hitAt = [0.1, 0.1, 0.13, 0.2][a.step] / this.atkMul()
    if (!a.fired && a.t >= hitAt) {
      a.fired = true
      a.allowJump = true
      const p = this.player
      p.x = clamp(p.x + p.facing * [34, 34, 40, 52][a.step], 56, ROOM_W - 56)
      const tiger = this.tigerT > 0
      this.bloodSwing([152, 152, 164, 186][a.step] + (tiger ? 30 + this.computed.mods.tigerReach : 0), (finisher ? 84 : 74) + (tiger ? 10 : 0), {
        coeff: NEN.basic[a.step] * (tiger ? NEN.tiger.coeff * this.computed.mods.tigerMul : 1), element: 'light', skillId: 'nbasic', basic: true,
        knock: [40, 48, 70, 220][a.step], launch: [0, 0, 260, 640][a.step],
        hitstun: finisher ? 0.55 : 0.38, hitstop: [0.035, 0.035, 0.05, 0.1][a.step],
        shake: [0.2, 0.22, 0.32, 0.66][a.step],
      })
      if (!tiger) this.stamp(finisher ? 'nen-roar' : 'nen-orb', p.x + p.facing * 86, p.z, p.y + 48, 0.3, finisher ? 0.72 : 0.62, true, p.facing)
      if (this.bladeT > 0 && !tiger) this.stamp('nen-tiger', p.x + p.facing * 96, p.z, p.y + 52, 0.26, 0.66, true, p.facing)
      if (tiger && finisher && this.computed.mods.tigerFinisherBlast) {
        this.explode(p.x + p.facing * 150, p.z, 120, { coeff: 1.6, element: 'light', skillId: 'nbasic', knock: 260, launch: 520, proc: false })
        this.stamp('nen-roar', p.x + p.facing * 150, p.z, p.y + 52, 0.36, 0.9, true, p.facing)
      }
      audio.kick()
    }
    if (a.queue && a.step < 3 && a.t >= a.dur * 0.55) { this.startNenBasic(a.step + 1); return }
    if (a.t > a.dur * (finisher ? 0.66 : 0.5)) a.cancelable = true
    if (a.t >= a.dur) {
      if (a.step < 3) { this.comboNext = a.step + 1; this.comboWindowT = 0.45 }
      else { this.comboNext = 0; this.comboWindowT = 0 }
      this.action = null
    }
  }

  /**
   * 女气功可蓄力攻击技能：仅狮子吼/聚念气功波（攒三花的手段）。
   * 二觉念帝旋天破与三觉念印幻流破取消蓄力，点按即放。
   */
  private static readonly NEN_CHARGEABLE = ['nroar', 'nwave']

  private releaseNenCharge(): void {
    const nc = this.nenCharge
    if (!nc) return
    this.nenCharge = null
    this.action = null
    const tier = nc.t >= 1.5 ? 3 : nc.t >= 0.9 ? 2 : nc.t >= 0.4 ? 1 : 0
    let dmg = [1, 1.25, 1.5, 1.8][tier]
    const range = [1, 1.15, 1.32, 1.5][tier] * this.rangeMul()
    if (tier >= 3) {
      // 气功精通：满蓄伤害额外提升；三花聚顶：满蓄释放凝聚一朵花。
      dmg *= 1 + NEN_MASTERY.fullChargeDmg * this.pScale('p_nen_mastery')
      if (this.computed.mods.epicNen >= 5) {
        // 百花凌光 5 件：满蓄释放展开念气罩护盾。
        const p = this.player
        this.shield = Math.max(this.shield, Math.round(p.maxHp * 0.12))
        this.floatText(p.x, p.z, p.y + 96, '念气罩', '#b6ffd8', 17)
        this.stamp('ring', p.x, p.z, p.y + 50, 0.6, 1.6, true, 1)
      }
      if (this.nenFlowers < SANHUA.maxFlowers) {
        this.nenFlowers++
        const p = this.player
        this.floatText(p.x, p.z, p.y + 118, `三花聚顶 ✿×${this.nenFlowers}`, '#ffb7d5', 18)
        this.stamp('nen-petals', p.x, p.z, p.y + 84, 0.7, 1.1, true, p.facing)
        audio.buff()
      }
    }
    this.castNen(nc.id, { dmg, range })
  }

  private castNen(id: string, charge?: { dmg: number; range: number }): void {
    if (id === 'nbasic') { this.wantNenBasic(); return }
    if (this.player.dead || this.player.hitstun > 0) return
    const def = SKILLS[id]
    if (!def || (this.cooldowns[id] ?? 0) > 0) return
    if (this.action && !this.action.cancelable) { this.buf = id; this.bufT = 0.35; return }
    // 按住蓄力：键还按着且未带蓄力倍率时先进入蓄力（不扣蓝、不进冷却，释放时才结算）。
    // 点按松开即以 1.0 倍释放，手感与数值不变；缓冲触发时键已松开则直接释放。
    if (!charge && Game.NEN_CHARGEABLE.includes(id)) {
      const code = binds(profile.settings.wasd, 'nen').skills[id]
      if (code && this.input.down.has(code)) {
        if (this.player.mp < def.mp) { this.noMp(); return }
        this.nenCharge = { id, t: 0, tier: 0 }
        this.action = { kind: 'charge', skillId: id, t: 0, dur: 1.5, step: 0, fired: false, queue: false, cancelable: false, allowJump: false, allowMove: false, superArmor: true, shot: 0 }
        return
      }
    }
    // 开关类关闭免费且不进 CD（此前关闭也要扣蓝，蓝不够时关不掉）。
    const toggleOn = id === 'nblade' ? this.bladeT > 0 : id === 'nwind' ? this.windT > 0 : id === 'ntiger' ? this.tigerT > 0 : id === 'norbit' ? this.orbitT > 0 : false
    if (toggleOn) {
      if (id === 'nblade') this.bladeT = 0
      if (id === 'nwind') this.windT = 0
      if (id === 'ntiger') this.tigerT = 0
      if (id === 'norbit') this.orbitT = 0
      this.floatText(this.player.x, this.player.z, this.player.y + 78, `${def.name} 关闭`, '#ffd36a', 17)
      audio.buff()
      return
    }
    if (!this.spend(def.mp)) return
    this.startCd(id, def.cd)
    if (def.heavy) this.maybeMissiles()
    const p = this.player
    if (id === 'nblade' || id === 'nwind' || id === 'norbit' || id === 'ntiger') {
      const ON = 9999
      if (id === 'nblade') this.bladeT = this.bladeT > 0 ? 0 : ON
      if (id === 'nwind') this.windT = this.windT > 0 ? 0 : ON
      if (id === 'ntiger') this.tigerT = this.tigerT > 0 ? 0 : ON
      if (id === 'norbit') { this.orbitT = this.orbitT > 0 ? 0 : ON; this.orbitTick = 0 }
      this.buffPop = 0.4
      audio.buff()
      const nowOn = id === 'nblade' ? this.bladeT > 0 : id === 'nwind' ? this.windT > 0 : id === 'ntiger' ? this.tigerT > 0 : id === 'norbit' ? this.orbitT > 0 : true
      this.floatText(p.x, p.z, p.y + 78, nowOn ? def.name : `${def.name} 关闭`, id === 'nwind' ? '#b6ffd8' : '#ffd36a', 17)
      if (nowOn && this.nenToggleCount() >= 4) this.floatText(p.x, p.z, p.y + 100, '念气亲和·四气归元', '#b6ffd8', 17)
      this.stamp('nen-orb', p.x, p.z, p.y + 46, 0.55, 1.1, true, p.facing)
      this.action = { kind: 'recoil', skillId: id, t: 0, dur: 0.42, step: 0, fired: true, queue: false, cancelable: false, allowJump: false, allowMove: false, superArmor: true, shot: 0 }
      return
    }
    const dur = id === 'nroar' ? 0.66 : id === 'nwave' ? 1.85 : id === 'nsky' ? 2.1 : id === 'nlotus' ? 2.6 : 0.42
    if (id === 'nlotus') p.invuln = Math.max(p.invuln, dur)
    let chargeDmg = charge?.dmg ?? 1
    let chargeRange = charge?.range ?? 1
    let skyFlowers = 0
    if (id === 'nsky' && this.nenFlowers > 0) {
      // 三花聚顶：二觉自动消耗全部花朵，每朵大幅增伤并扩大范围。
      const flowers = this.nenFlowers
      skyFlowers = flowers
      this.nenFlowers = 0
      const sh = sanhuaStats(profile.passiveLevel('p_sanhua'))
      chargeDmg *= 1 + flowers * (sh.skyDmgPerFlower + (this.computed.mods.epicNen >= 5 ? 0.1 : 0))
      chargeRange *= 1 + flowers * sh.skyRangePerFlower
      this.floatText(p.x, p.z, p.y + 122, `三花齐放 ✿×${flowers} 二觉伤害 +${Math.round(flowers * (sh.skyDmgPerFlower + (this.computed.mods.epicNen >= 5 ? 0.1 : 0)) * 100)}%`, '#ffb7d5', 19)
      // 三花齐放：花瓣规模随花数盛大
      for (let i = 0; i < flowers; i++) {
        const off = (i - (flowers - 1) / 2) * 150
        this.stamp('nen-petals', p.x + off, p.z, p.y + 110, 1.1, 1.8 + flowers * 0.4, true, p.facing, i * 0.7)
      }
      this.stamp('nen-pillar', p.x, p.z, p.y + 210, 1, 2.3 + flowers * 0.35, true, p.facing)
      this.spiralFx(p.x, p.z, 240, 18 + flowers * 14, 340, ['#ffb7d5', '#ffd36a', '#ffffff'])
      this.flash = Math.max(this.flash, 0.5)
      audio.explosion(true)
    }
    this.action = { kind: 'recoil', skillId: id, t: 0, dur, step: 0, fired: false, queue: false, cancelable: false, allowJump: false, allowMove: false, superArmor: true, shot: 0, chargeDmg, chargeRange, flowers: skyFlowers }
    if ((charge?.dmg ?? 1) > 1) this.floatText(p.x, p.z, p.y + 104, `蓄力 ×${charge!.dmg}`, '#ffd36a', 16)
    if (id === 'nwave') this.floatText(p.x, p.z, p.y + 84, '聚念气功波', '#ffd36a', 18)
    if (id === 'nsky') {
      this.floatText(p.x, p.z, p.y + 92, '念帝旋天破', '#ffd36a', 19)
      p.vy = Math.max(p.vy, 620)
      this.booms.push({ x: p.x, z: p.z, r: NEN.sky.radius * chargeRange, life: 1.9, max: 1.9, color: '#ffd36a', style: 'tornado' })
      this.booms.push({ x: p.x, z: p.z, r: NEN.sky.radius * chargeRange, life: 1.9, max: 1.9, color: '#ffd36a', style: 'seal' })
    }
    if (id === 'nlotus') {
      this.floatText(p.x, p.z, p.y + 92, '念印幻流破', '#ffd36a', 19)
      this.booms.push({ x: p.x, z: p.z, r: NEN.lotus.radius * 0.55 * chargeRange, life: 1.1, max: 1.1, color: '#ffd36a', style: 'seal' })
      this.stamp('nen-petals', p.x, p.z, p.y + 60, 0.9, 2, true, p.facing)
      this.nenArcs(p.x, p.z, p.y + 90, 260, 6)
    }
  }

  private tickNenSkill(a: ActionState, dt: number): void {
    const p = this.player
    const id = a.skillId
    const cDmg = a.chargeDmg ?? 1
    const cRange = a.chargeRange ?? 1
    if (id === 'nlotus') {
      // 念印幻流破（DNF三觉双龙）：青龙/炎龙盘旋焚毁周围，蓄势后天地开辟终结一击。
      const ticks = 9
      // 前8段双龙盘旋焚毁大半屏，末段前留蓄势停顿后天地开辟
      const tickAt = (shot: number) => (shot < ticks - 1 ? 0.25 + shot * 0.2 : 2.05)
      while (a.shot < ticks && a.t >= tickAt(a.shot)) {
        const last = a.shot === ticks - 1
        const radius = (last ? NEN.lotus.radius : 180 + a.shot * 36) * cRange
        this.explode(p.x, p.z, radius, {
          coeff: NEN.lotus.coeff * cDmg * (last ? 0.45 : 0.55 / (ticks - 1)) * this.computed.mods.nenHeavyMul,
          element: 'light', skillId: id, heavy: true,
          knock: last ? 420 : 180, launch: last ? 680 : 260, hitstun: 0.7,
          hitstop: last ? 0.18 : 0.05, shake: last ? 1.3 : 0.55,
        })
        // 青龙/炎龙实体对位盘旋（非叠加渲染，龙身可辨识不泛白），轨道与体型逐段扩大
        const orbAng = a.shot * 0.95
        const dScale = (0.52 + a.shot * 0.065) * cRange
        const orbit = radius * 0.52
        for (const sgn of [1, -1] as const) {
          const ang = orbAng + (sgn > 0 ? 0 : Math.PI)
          const dx = Math.cos(ang) * orbit
          const dy = 105 + Math.sin(ang) * 62
          const facing = (-Math.sin(ang) >= 0 ? 1 : -1) as 1 | -1
          const tilt = Math.cos(ang) * 0.38 * facing
          const clip = sgn > 0 ? 'nen-dragon-azure' : 'nen-dragon-crimson'
          // 残影拖尾（叠加小一号）+ 实体龙身
          this.stamp(clip, p.x + dx * 0.92, p.z + Math.sin(ang) * 30, p.y + dy - 8, 0.34, dScale * 0.94, true, facing, tilt)
          this.stamp(clip, p.x + dx, p.z + Math.sin(ang) * 30, p.y + dy, 0.5, dScale, false, facing, tilt)
        }
        if (a.shot === 0 || a.shot === 4) this.stamp('nen-lotus', p.x, p.z, p.y + 60, 0.7, (1.1 + a.shot * 0.22) * cRange, true, p.facing, a.shot * 0.5)
        this.nenArcs(p.x, p.z, p.y + 100, radius * 0.9, last ? 8 : 2)
        this.spiralFx(p.x, p.z, radius, last ? 30 : 8, last ? 460 : 300, ['#7ce7ff', '#ff8a5c', '#ffd36a', '#ffffff'])
        if (last) {
          // 天地开辟：双龙自两侧俯冲合击 + 光柱 + 爆炸环
          this.stamp('nen-dragon-azure', p.x - 240, p.z, p.y + 220, 0.85, 1.25 * cRange, false, 1, 0.5)
          this.stamp('nen-dragon-crimson', p.x + 240, p.z, p.y + 220, 0.85, 1.25 * cRange, false, -1, -0.5)
          this.stamp('nen-pillar', p.x, p.z, p.y + 230, 0.8, 2.2, true, p.facing)
          this.stamp('explosion-large', p.x, p.z, p.y + 110, 0.7, 2.6, true, p.facing)
          this.booms.push({ x: p.x, z: p.z, r: radius, life: 0.7, max: 0.7, color: '#ffe9a8' })
          for (let i = 0; i < 42; i++) {
            const ang = rand(0, Math.PI * 2)
            this.fx({ x: p.x + Math.cos(ang) * rand(30, 340), z: p.z + rand(-46, 46), y: p.y + rand(10, 300), vx: Math.cos(ang) * rand(160, 560), vy: rand(60, 380), color: i % 3 ? '#ffd36a' : '#ffffff', life: rand(0.4, 0.9), size: 4 })
          }
        }
        if (last) this.stamp('nen-roar', p.x, p.z, p.y + 60, 0.5, (radius * 2) / 320, true, p.facing)
        if (a.shot === 0 || last) { this.flash = Math.max(this.flash, last ? 0.45 : 0.15); audio.explosion(true) }
        a.shot++
      }
      // 蓄势段（末段前）：法阵收束、粒子向中心汇聚
      if (a.shot === ticks - 1 && a.t > 1.65 && Math.random() < 0.9) {
        const ang = rand(0, Math.PI * 2)
        this.fx({ x: p.x + Math.cos(ang) * rand(180, 320), z: p.z + rand(-36, 36), y: rand(10, 200), vx: -Math.cos(ang) * 380, vy: 120, color: Math.random() > 0.4 ? '#ffd36a' : '#9be7ff', life: 0.32, size: 4 })
      }
    } else if (id === 'nsky') {
      // 念帝旋天破（DNF二觉）：跃起聚焦念气，巨型念气球/龙卷引爆席卷全屏并感电。
      const flowers = a.flowers ?? 0
      if (a.t < NEN.sky.charge) {
        p.vy = Math.max(p.vy, 240)
        // 念气向头顶巨球汇聚 + 螺旋上升
        for (let i = 0; i < 2; i++) {
          const ang = rand(0, Math.PI * 2)
          this.fx({ x: p.x + Math.cos(ang) * rand(90, 230), z: p.z + rand(-34, 34), y: p.y + 170 + Math.sin(ang) * rand(50, 130), vx: -Math.cos(ang) * 300, vy: -Math.sin(ang) * 220, color: Math.random() > 0.3 ? '#ffd36a' : '#fff6d0', life: 0.36, size: 4 })
        }
        this.spiralFx(p.x, p.z, 200 + flowers * 40, 3 + flowers * 2, 380, ['#ffd36a', '#ffb7d5', '#ffffff'])
        if (Math.random() < 0.85) this.stamp('nen-bigorb', p.x, p.z, p.y + 185, 0.22, 0.5 + (a.t / NEN.sky.charge) * (1.55 + flowers * 0.3), true, p.facing)
        if (Math.random() < 0.4) this.stamp('nen-vortex', p.x, p.z, p.y + 120, 0.4, 1.6 + (a.t / NEN.sky.charge) * 1.4, true, p.facing, a.t * 3)
        if (Math.random() < 0.3) this.nenArcs(p.x, p.z, p.y + 180, 190, 2)
      } else {
        const ticks = 5
        const boomT = a.t - NEN.sky.charge
        while (a.shot < ticks && boomT >= a.shot * 0.16) {
          const first = a.shot === 0
          const last = a.shot === ticks - 1
          this.explode(p.x, p.z, NEN.sky.radius * cRange, {
            coeff: (NEN.sky.coeff * cDmg / ticks) * this.computed.mods.nenHeavyMul, element: 'light', skillId: id, heavy: true,
            knock: 380, launch: 640, hitstun: 0.8, hitstop: first ? 0.16 : 0.05, shake: first ? 1.2 : 0.7,
          })
          this.stamp('nen-roar', p.x, p.z, p.y + 90, 0.7, (NEN.sky.radius * cRange * 2) / 320, true, p.facing)
          this.stamp('nen-vortex', p.x, p.z, p.y + 150, 0.7, 1.9 + a.shot * 0.42 + flowers * 0.25, true, p.facing, a.shot * 0.9)
          this.stamp('nen-petals', p.x, p.z, p.y + 80, 0.7, 1.3 + a.shot * 0.38 + flowers * 0.4, true, p.facing, -a.shot * 0.7)
          this.nenArcs(p.x, p.z, p.y + 160, NEN.sky.radius * cRange * 0.95, first || last ? 8 : 4)
          this.spiralFx(p.x, p.z, NEN.sky.radius * cRange, 22 + flowers * 8, 520, ['#ffd36a', '#ffe9a8', '#ffb7d5', '#ffffff'])
          if (last) {
            this.stamp('nen-pillar', p.x, p.z, p.y + 240, 1, 2.9 + flowers * 0.35, true, p.facing)
            this.stamp('nen-dhead', p.x + 240, p.z, p.y + 220, 0.8, 1.9, true, -1)
            this.stamp('nen-dhead', p.x - 240, p.z, p.y + 220, 0.8, 1.9, true, 1)
            this.booms.push({ x: p.x, z: p.z, r: NEN.sky.radius * cRange, life: 0.7, max: 0.7, color: '#ffe9a8' })
            this.flash = Math.max(this.flash, 0.7)
            for (let i = 0; i < 36; i++) {
              const ang = rand(0, Math.PI * 2)
              this.fx({ x: p.x + Math.cos(ang) * rand(30, 320), z: p.z + rand(-42, 42), y: p.y + rand(10, 320), vx: Math.cos(ang) * rand(140, 500), vy: rand(80, 420), color: i % 3 ? '#ffe9a8' : '#ffffff', life: rand(0.4, 0.9), size: 4 })
            }
          }
          if (first) { this.flash = Math.max(this.flash, 0.65); audio.explosion(true) }
          a.shot++
        }
      }
    } else if (id === 'nroar') {
      if (!a.fired && a.t >= 0.3) {
        a.fired = true
        this.explode(p.x, p.z, NEN.roar.radius * cRange, {
          coeff: NEN.roar.coeff * cDmg * this.computed.mods.nenHeavyMul, element: 'light', skillId: id, heavy: true,
          knock: 320, launch: 520, hitstun: 0.95, hitstop: 0.12, shake: 0.9,
        })
        this.stamp('nen-roar', p.x, p.z, p.y + 56, 0.65, (NEN.roar.radius * cRange * 2) / 320, true, p.facing)
        this.stamp('nen-lion', p.x, p.z, p.y + 62, 0.6, (NEN.roar.radius * cRange * 2) / 320, true, p.facing)
        this.flash = Math.max(this.flash, 0.22)
        audio.explosion(true)
      }
    } else if (id === 'nwave') {
      // Gather, then unleash a screen-wide dragon wave in ticks.
      if (a.t < NEN.wave.charge) {
        if (Math.random() < 0.9) {
          const ang = rand(0, Math.PI * 2)
          this.fx({ x: p.x + p.facing * 44 + Math.cos(ang) * rand(50, 120), z: p.z + rand(-26, 26), y: p.y + 52 + Math.sin(ang) * rand(30, 80), vx: -Math.cos(ang) * 190, vy: -Math.sin(ang) * 150, color: Math.random() > 0.35 ? '#ffd36a' : '#fff6d0', life: 0.34, size: 3 })
        }
        if (Math.random() < 0.6) this.stamp('nen-bigorb', p.x + p.facing * 52, p.z, p.y + 56, 0.2, 0.25 + (a.t / NEN.wave.charge) * 0.75, true, p.facing)
      } else {
        const ticks = 6
        const beamT = a.t - NEN.wave.charge
        while (a.shot < ticks && beamT >= a.shot * 0.13) {
          const first = a.shot === 0
          this.bloodSwing(ROOM_W, 150 * cRange, {
            coeff: (NEN.wave.coeff * cDmg / ticks) * this.computed.mods.nenHeavyMul, element: 'light', skillId: id, heavy: true,
            knock: 200, launch: 420, hitstun: 0.6, hitstop: first ? 0.14 : 0.04, shake: first ? 1 : 0.5,
          })
          this.beams.push({
            x: p.x + p.facing * 52, z: p.z, y: p.y + 56, len: ROOM_W, dir: p.facing,
            thick: 92 * cRange, life: 0.22, max: 0.22, color: '#ffd36a', tx: p.x, tz: p.z,
            vertical: false, style: 'nenbeam',
          })
          for (let i = 0; i < 8; i++) {
            this.fx({ x: p.x + p.facing * rand(80, 900), z: p.z + rand(-30, 30), y: p.y + 56 + rand(-70, 70), vx: p.facing * rand(240, 520), vy: rand(-40, 40), color: Math.random() > 0.4 ? '#ffd36a' : '#fff6d0', life: 0.3, size: 3 })
          }
          if (first) { this.flash = Math.max(this.flash, 0.4); audio.explosion(true) }
          a.shot++
        }
        p.x = clamp(p.x - p.facing * 26 * dt, 56, ROOM_W - 56)
      }
    }
    // 三觉念印幻流破全程锁定：72% 可取消点（1.87s）在终结一击（2.05s）之前，
    // 跳跃/其他技能会把 45% 终结段截掉，故三觉不开放提前取消。
    if (id !== 'nlotus' && a.t > a.dur * 0.72) { a.cancelable = true; a.allowJump = true }
    if (a.t >= a.dur) this.action = null
  }

  private atkMul(): number {
    const passiveAtk =
      (this.isBerserker() ? (1 - this.player.hp / Math.max(1, this.player.maxHp)) * BLOOD_AWAKEN.maxAtkSpeed * this.pScale('p_blood_awaken') : 0)
    return clamp(1 + this.computed.stats.atkSpeed + passiveAtk + (this.buffT > 0 ? 0.08 : 0) + (this.frenzyT > 0 ? BLOOD.frenzy.atk : 0) + (this.furyT > 0 ? BLOOD.fury.atk : 0) + (this.windT > 0 ? NEN.wind.atk : 0) + (this.isPriest() && this.angelT > 0 ? HOLY.angel.atk : 0), 0.75, 1.95)
  }

  private moveMul(): number {
    return clamp(
      1 + this.computed.stats.moveSpeed + (this.isNen() && this.nenToggleCount() >= 4 ? NEN_AFFINITY.allOnMove * this.pScale('p_nen_affinity') : 0) + (this.killHaste > 0 ? AFFIX_NUM.killHaste : 0) + (this.frenzyT > 0 ? BLOOD.frenzy.move : 0) + (this.furyT > 0 ? BLOOD.fury.move : 0) + (this.windT > 0 ? NEN.wind.move : 0) + (this.magicReleaseT > 0 ? 0.1 : 0),
      0.7,
      1.7,
    )
  }

  private rangeMul(): number {
    return this.computed.mods.affixes.has('charge_boost') ? AFFIX_NUM.chargeRange : 1
  }
}

const SCALE_HOST: Record<string, string> = {
  'enemy.spear': 'goblin_spear',
  'enemy.gunner': 'goblin_gun',
  'enemy.minotaur': 'minotaur',
  'enemy.sentry': 'sentry',
  'enemy.suicide': 'suicide',
  'enemy.guard': 'mech_guard',
  'enemy.boss_goblin': 'boss_goblin',
  'enemy.boss_mech': 'boss_mech',
}

/** Shared sheets get their on-screen size from the original species after the art loads. */
function fittedScale(sprite: string, fallback: number): number {
  const host = SCALE_HOST[sprite]
  if (!host) return fallback
  return getEnemy(host).scale || fallback
}

declare global {
  interface Window {
    __LAUNCHER__?: Game
  }
}
