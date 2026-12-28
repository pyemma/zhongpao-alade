import { useEffect, useState, useSyncExternalStore } from 'react'
import { audio } from '../game/audio/Synth'
import { CLASSES } from '../game/data/classes'
import { AFFIXES, AFFIX_NUM, affixById } from '../game/data/affixes'
import { SETS } from '../game/data/sets'
import { ANTON_GREED_COST, ANTON_GREED_DESC, ANTON_GREED_PIECES, ANTON_MAGIC_DESC, ANTON_WEAPON_COST, ANTON_WEAPONS, INFINITY_DESC, INFINITY_PIECES, INFINITY_VOID_DESC, INFINITY_VOID_PIECES, LEVEL_MILESTONES, MYTHIC_SPECIAL_DESC, MYTHICS, SKILL_LV_DMG, SKILL_LV_MAX, SYNERGY_PER_LV, infinityCraftCost, milestoneDmg, milestonePoints, mythicCraftCost, nextMilestone, synergiesFor, type CraftCost } from '../game/data/progression'
import { displayName, dismantleYield, enhanceCost, iconFor, itemStats, rerollCost, randomSpecial } from '../game/data/items'
import { DUNGEONS, getDungeon } from '../game/data/dungeons'
import {
  ABYSS_TICKET_COST,
  CURRENCY_COLOR,
  CURRENCY_LABEL,
  EXCHANGE_OFFERS,
  FARMING_ROUTES,
  antonGreedTargetId,
  antonWeaponTargetId,
  canAffordCost,
  canExchange,
  epicTargetId,
  estimateTargetPlan,
  formatWallet,
  infinityTargetId,
  mythicTargetId,
  resolveTarget,
  routeName,
  targetMissing,
  targetProgress,
  type CurrencyKey,
  type DungeonMode,
  type FarmingRoute,
} from '../game/data/farming'
import { BLOOD, ELEMENT_LABEL, HOLY, SKILLS } from '../game/data/skills'
import { NEN_MASTERY, PASSIVES, PASSIVE_LV_MAX, PASSIVE_LV_STEP, SANHUA, passiveLevelMul, passiveScale, sanhuaStats } from '../game/data/passives'
import { api } from '../game/engine/api'
import { computeStats, elemMul, estimateSkillDamage, magicPower, nenCastSpeed, nenChargeSpeed, NEN_HYBRID_SHARE } from '../game/engine/stats'
import { controlHelp, labelFor } from '../game/engine/input'
import { formatFinal, formatSigned, statRows } from '../game/format'
import { profile } from '../game/profile'
import {
  RARITY_COLOR,
  RARITY_LABEL,
  SLOT_LABEL,
  SLOT_ORDER,
  type EquipSlot,
  type Item,
  type StatKey,
} from '../game/types'
import { HeroStage, PixIcon } from './pix'

type Tab = 'gear' | 'skill' | 'forge' | 'craft' | 'merchant' | 'dungeon' | 'settings'
type Filter = 'all' | 'weapon' | 'armor' | 'jewel' | 'set'

const RARITY_RANK: Record<Item['rarity'], number> = { infinite: 7, mythic: 6, epic: 5, unique: 4, rare: 3, advanced: 2, common: 1 }

function useRev(): number {
  return useSyncExternalStore(profile.subscribe, () => profile.rev, () => profile.rev)
}

function clickSound(): void {
  audio.unlock()
  audio.ui()
}

function powerIf(item: Item): number {
  if (profile.equip[item.slot]?.uid === item.uid) return 0
  const cur = profile.stats().power
  const next = computeStats(profile.classId, profile.level, { ...profile.equip, [item.slot]: item }).power
  return next - cur
}

function matchFilter(item: Item, filter: Filter): boolean {
  if (filter === 'weapon') return item.slot === 'weapon'
  if (filter === 'armor') return ['shoulder', 'top', 'bottom', 'belt', 'shoes'].includes(item.slot)
  if (filter === 'jewel') return ['bracelet', 'necklace', 'ring', 'sub'].includes(item.slot)
  if (filter === 'set') return !!item.setId
  return true
}

export function Town({ initialTab }: { initialTab: Tab }) {
  const rev = useRev()
  void rev
  const [tab, setTab] = useState<Tab>(initialTab)
  const [sel, setSel] = useState<string | null>(profile.equip.weapon?.uid ?? null)
  const [filter, setFilter] = useState<Filter>('all')
  const [armBreak, setArmBreak] = useState<string | null>(null)
  const [forgeMsg, setForgeMsg] = useState('')
  const [armReset, setArmReset] = useState(false)
  const stats = profile.stats()
  const job = CLASSES.find((entry) => entry.id === profile.classId) ?? CLASSES[0]
  const found = sel ? profile.find(sel) : null

  return (
    <div className="town">
      <header className="topbar">
        <div className="brand">
          <strong>重炮阿拉德</strong>
          <span>{job.name} · 街机地下城</span>
        </div>
        <div className="resources">
          <span>Lv.{profile.level}</span>
          <span className="exp">
            <i style={{ width: `${Math.min(100, (profile.exp / profile.expMax()) * 100)}%` }} />
          </span>
          <span>金币 {profile.gold}</span>
          <span>强化石 {profile.stones}</span>
          <span>结晶 {profile.cubes}</span>
          <span style={{ color: RARITY_COLOR.mythic }}>碎片 {profile.mythicShards}</span>
          <span style={{ color: RARITY_COLOR.infinite }}>核心 {profile.infinityCores}</span>
          <span style={{ color: '#9ad7ff' }}>冰晶 {profile.iceCores}</span>
          <span style={{ color: '#ffb15a' }}>熔火 {profile.emberEssence}</span>
          <span style={{ color: '#c99aff' }}>虚空 {profile.voidShards}</span>
          <span style={{ color: '#ff7a3a' }}>魔能石 {profile.magicStones}</span>
          <span className="ticket-resource" style={{ color: '#c99aff' }}>
            <PixIcon id="item.abyss-ticket" size={22} /> 门票 {profile.abyssTickets}
            {profile.pendingAbyssRift ? ' · 保证裂缝已保留' : ''}
          </span>
          <span className="power">战斗力 {stats.power}</span>
        </div>
      </header>
      <div className="town-main">
        <aside className="side panel">
          <HeroStage />
          <div className="classes">
            {CLASSES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={c.id === profile.classId ? 'on' : c.playable ? '' : 'locked'}
                title={c.desc}
                disabled={!c.playable}
                onClick={() => {
                  clickSound()
                  profile.setClass(c.id)
                  setSel(profile.equip.weapon?.uid ?? null)
                }}
              >
                {c.name}
                {!c.playable && ' · 未开放'}
              </button>
            ))}
          </div>
          <div className="who-town">
            <b>{job.name}</b>
            <em>
              {job.title} · {job.weapon}
            </em>
          </div>
          <div className="mini-bars">
            <div className="bar hp">
              <i style={{ width: '100%' }} />
              <em>生命 {Math.round(stats.stats.hp)}</em>
            </div>
            <div className="bar mp">
              <i style={{ width: '100%' }} />
              <em>魔力 {Math.round(stats.stats.mp)}</em>
            </div>
          </div>
          <ul className="stat-grid">
            {statRows(stats.stats)
              .filter((row) => row.key !== 'hp' && row.key !== 'mp' && !(profile.classId === 'nen' && row.key === 'patk'))
              .map((row) => (
                <li key={row.key}>{formatFinal(row.key, row.value)}</li>
              ))}
            {profile.classId === 'nen' && (
              <>
                <li>魔法攻击 {Math.round(magicPower(stats.stats))}</li>
                <li>释放速度 +{Math.round(nenCastSpeed(stats.stats) * 100)}%（智力，三花每朵再 +{Math.round(sanhuaStats(profile.passiveLevel('p_sanhua')).castSpeedPerFlower * 100)}%）</li>
                <li>蓄力速度 +{Math.round(((1 + NEN_MASTERY.chargeSpeed * passiveScale(profile.level) * passiveLevelMul(profile.passiveLevel('p_nen_mastery')) + nenChargeSpeed(stats.stats) + (stats.mods.epicNen >= 3 ? 0.25 : 0)) * (stats.mods.affixes.has('charge_boost') ? AFFIX_NUM.chargeSpeed : 1) - 1) * 100)}%（含气功精通{stats.mods.epicNen >= 3 ? '、百花凌光3件' : ''}{stats.mods.affixes.has('charge_boost') ? '、蓄能核心' : ''}）</li>
              </>
            )}
          </ul>
          <div className="set-block">
            <div>
              <b style={{ color: '#ffe9a8' }}>装备四池（黄白爆 · 属强）</b>
              {(() => {
                const st = stats.stats
                const pct = (v: number) => `${Math.round(v * 1000) / 10}%`
                const critExp = 1 + Math.min(0.75, st.critRate) * (0.5 + st.critDmg)
                return (
                  <>
                    <p className="on">附加伤害（白字）+{pct(st.addDmg)}：每次命中独立跳小字，提升率 ×{(1 + st.addDmg).toFixed(3)}；再 +5% 白字 ≈ +{pct(0.05 / (1 + st.addDmg))} 伤害（同类加算稀释）</p>
                    <p className="on">伤害增加（黄字）+{pct(st.dmgUp)}：并入主伤害，提升率 ×{(1 + st.dmgUp).toFixed(3)}；再 +5% 黄字 ≈ +{pct(0.05 / (1 + st.dmgUp))} 伤害</p>
                    <p className="on">暴击伤害增加（爆伤）+{pct(st.critDmg)}：暴击 ×{Math.round((1.5 + st.critDmg) * 100)}%，按当前暴击率期望 ×{critExp.toFixed(3)}</p>
                    <p className="on">属性强化 {Math.round(st.elem)} 点：属性技能 +{pct(elemMul(st.elem) - 1)}（狂战血气按暗属性全额，其他物理技能吃一半）；再 +10 点 ≈ +{pct(elemMul(st.elem + 10) / elemMul(st.elem) - 1)} 伤害</p>
                    <p>四池同类相加、异类相乘：堆同一种会稀释，均衡搭配提升最高。白字在武器/首饰/辅助，黄字在项链/辅助/上衣，属强在首饰/辅助。</p>
                  </>
                )
              })()}
            </div>
          </div>
          <div className="set-block">
            <div>
              <b style={{ color: '#ffd56a' }}>等级里程碑（Lv.{profile.level}）</b>
              <p className="on">等级成长：基础属性 ×{Math.pow(1.02, profile.level - 1).toFixed(2)}（每级复利 +2%，装备不乘）</p>
              {LEVEL_MILESTONES.map((m) => {
                const reached = profile.level >= m.level
                return (
                  <p key={m.level} className={reached ? 'on' : ''}>
                    {reached ? '✓' : '○'} Lv.{m.level}：技能点 +{m.points}{m.dmg > 0 ? `、全部伤害 +${Math.round(m.dmg * 100)}%` : ''}
                  </p>
                )
              })}
              <p className="on">
                当前累计：里程碑技能点 +{milestonePoints(profile.level)}、全部伤害 +{Math.round(milestoneDmg(profile.level) * 100)}%
                {nextMilestone(profile.level)
                  ? `；下一档 Lv.${nextMilestone(profile.level)!.level}（技能点 +${nextMilestone(profile.level)!.points}${nextMilestone(profile.level)!.dmg > 0 ? `、全部伤害再 +${Math.round(nextMilestone(profile.level)!.dmg * 100)}%` : ''}）`
                  : '；里程碑已全部达成'}
              </p>
            </div>
            <div>
              <b style={{ color: RARITY_COLOR.infinite }}>无限·永恒 {stats.sets.infinity ?? 0}/7</b>
              <p className={(stats.sets.infinity ?? 0) >= 3 ? 'on' : ''}>{INFINITY_DESC}</p>
            </div>
            <div>
              <b style={{ color: '#c99aff' }}>无限·虚空 {stats.sets.infinity_void ?? 0}/7</b>
              <p className={(stats.sets.infinity_void ?? 0) >= 3 ? 'on' : ''}>{INFINITY_VOID_DESC}</p>
            </div>
            <div>
              <b style={{ color: '#ff7a3a' }}>贪食套装（安图恩） {stats.sets.anton_greed ?? 0}/5</b>
              <p className={(stats.sets.anton_greed ?? 0) >= 3 ? 'on' : ''}>{ANTON_GREED_DESC}</p>
            </div>
            {SETS.filter((set) => set.classId === profile.classId).map((set) => {
              const n = stats.sets[set.id] ?? 0
              return (
                <div key={set.id}>
                  <b>
                    {set.epic ? '史诗套 · ' : ''}{set.name} {n}/{set.pieces.length}
                  </b>
                  <p className={n >= 2 ? 'on' : ''}>{set.two}</p>
                  <p className={n >= 3 ? 'on' : ''}>{set.three}</p>
                  {set.five && <p className={n >= 5 ? 'on' : ''}>{set.five}</p>}
                </div>
              )
            })}
          </div>
        </aside>
        <section className="panel main-panel">
          <nav className="tabs">
            {(
              [
                ['gear', '装备背包'],
                ['skill', '技能'],
                ['forge', '强化洗练'],
                ['craft', '制造'],
                ['merchant', '兑换'],
                ['dungeon', '选择地下城'],
                ['settings', '设置'],
              ] as [Tab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={tab === id ? 'on' : ''}
                onClick={() => {
                  clickSound()
                  setTab(id)
                }}
              >
                {label}
              </button>
            ))}
          </nav>
          {profile.notice && <p className="notice-line">{profile.notice}</p>}
          <TargetCard onOpenCraft={() => setTab('craft')} onOpenDungeon={() => setTab('dungeon')} />
          {tab === 'gear' && (
            <div className="gear">
              <p className="meta gear-pack-note">{job.name}装备包（每职业独立穿戴与背包；金币/材料共享，掉落恒为当前职业装备）</p>
              <div className="doll">
                {SLOT_ORDER.map((slot) => {
                  const it = profile.equip[slot]
                  return (
                    <button
                      key={slot}
                      type="button"
                      className={`slot ${it ? `r-${it.rarity}` : ''} ${it && sel === it.uid ? 'on' : ''}`}
                      onClick={() => {
                        clickSound()
                        if (it) setSel(it.uid)
                      }}
                    >
                      {it ? <PixIcon id={`item.${iconFor(it)}`} size={30} /> : <PixIcon id={`slot.${slot}`} size={22} />}
                      <em>{SLOT_LABEL[slot]}</em>
                      {it && <strong style={{ color: RARITY_COLOR[it.rarity] }}>{it.enhance > 0 ? `+${it.enhance}` : '●'}</strong>}
                    </button>
                  )
                })}
              </div>
              <div className="bag-wrap">
                <div className="filters">
                  {(
                    [
                      ['all', '全部'],
                      ['weapon', '武器'],
                      ['armor', '防具'],
                      ['jewel', '首饰'],
                      ['set', '套装'],
                    ] as [Filter, string][]
                  ).map(([id, label]) => (
                    <button key={id} type="button" className={filter === id ? 'on' : ''} onClick={() => setFilter(id)}>
                      {label}
                    </button>
                  ))}
                  <button type="button" onClick={() => { clickSound(); profile.dismantleLow() }}>一键分解白/蓝/紫装</button>
                  <button type="button" onClick={() => {
                    const pink = profile.bag.filter((i) => i.rarity === 'unique')
                    const pinkSets = pink.filter((i) => i.setId).length
                    if (!pink.length) return
                    if (window.confirm(`确定分解背包全部 ${pink.length} 件粉装吗？${pinkSets ? `其中含套装件 ${pinkSets} 件。` : ''}此操作不可恢复。`)) { clickSound(); profile.dismantlePink() }
                  }}>一键分解粉装</button>
                  <button type="button" onClick={() => {
                    const bag = profile.bag
                    const hi = [
                      ['安图恩装备', bag.filter((i) => i.special === 'anton_magic' || i.setId === 'anton_greed').length],
                      ['无限', bag.filter((i) => i.rarity === 'infinite').length],
                      ['神话', bag.filter((i) => i.rarity === 'mythic').length],
                      ['史诗', bag.filter((i) => i.rarity === 'epic').length],
                      ['套装件', bag.filter((i) => i.setId).length],
                    ].filter(([, n]) => (n as number) > 0).map(([label, n]) => `${label} ${n} 件`).join('、')
                    if (window.confirm(`确定分解背包全部 ${bag.length} 件装备吗？${hi ? `其中含高品级：${hi}。` : ''}已装备的不受影响，此操作不可恢复。`)) { clickSound(); profile.dismantleAll() }
                  }}>分解全部装备</button>
                  <span className="bag-count">
                    {job.name}背包 {profile.bag.length}/60
                  </span>
                </div>
                <div className="bag">
                  {profile.bag
                    .filter((item) => matchFilter(item, filter))
                    .sort((a, b) => RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity])
                    .map((item) => (
                      <button
                        key={item.uid}
                        type="button"
                        className={`slot ${`r-${item.rarity}`} ${sel === item.uid ? 'on' : ''}`}
                        onClick={() => {
                          clickSound()
                          setSel(item.uid)
                          setArmBreak(null)
                        }}
                        onDoubleClick={() => {
                          clickSound()
                          profile.equipItem(item.uid)
                          setSel(item.uid)
                        }}
                      >
                        <PixIcon id={`item.${iconFor(item)}`} size={28} />
                        <strong style={{ color: RARITY_COLOR[item.rarity] }}>{item.enhance > 0 ? `+${item.enhance}` : ''}</strong>
                      </button>
                    ))}
                </div>
              </div>
              <ItemDetail
                item={found?.item ?? null}
                where={found?.where ?? null}
                armBreak={armBreak}
                onArm={(id) => setArmBreak(id)}
                onSelect={setSel}
              />
            </div>
          )}
          {tab === 'skill' && <SkillBook stats={stats} />}
          {tab === 'forge' && <Forge sel={sel} onSelect={setSel} msg={forgeMsg} setMsg={setForgeMsg} />}
          {tab === 'craft' && <CraftBoard onCrafted={setSel} />}
          {tab === 'merchant' && <MerchantBoard />}
          {tab === 'dungeon' && <DungeonBoard />}
          {tab === 'settings' && <Settings armReset={armReset} setArmReset={setArmReset} />}
        </section>
      </div>
    </div>
  )
}


function TargetCard({ onOpenCraft, onOpenDungeon }: { onOpenCraft: () => void; onOpenDungeon: () => void }) {
  const target = profile.trackedTarget()
  if (!target) {
    return (
      <section className="target-card empty-target">
        <div>
          <b>目标装备</b>
          <span>在制造页点「追踪」，这里会常驻显示材料进度、推荐搬砖路线和预计局数。</span>
        </div>
        <button type="button" onClick={() => { clickSound(); onOpenCraft() }}>去选择目标</button>
      </section>
    )
  }
  const wallet = profile.wallet()
  const progress = targetProgress(target.cost, wallet)
  const missing = targetMissing(target.cost, wallet)
  const plan = estimateTargetPlan(target, wallet, profile.level)
  const ownedClass = profile.ownedTarget(target)
  const ownedName = ownedClass ? CLASSES.find((c) => c.id === ownedClass)?.name ?? ownedClass : null
  const wrongClass = !!target.classId && target.classId !== profile.classId
  const targetClassName = target.classId ? CLASSES.find((c) => c.id === target.classId)?.name ?? target.classId : null
  const affordable = canAffordCost(target.cost, wallet)
  const rec = plan.recommendation
  const recDungeon = rec ? getDungeon(rec.dungeonId) : null
  const recDiff = recDungeon?.difficulties.find((d) => d.id === rec?.diffId)
  const rows = (Object.keys(target.cost) as CurrencyKey[])
    .filter((key) => (target.cost[key] ?? 0) > 0)
    .map((key) => ({ key, have: wallet[key], need: target.cost[key] ?? 0 }))
  return (
    <section className="target-card">
      <PixIcon id={`item.${target.icon}`} size={44} />
      <div className="target-main">
        <header>
          <b>{target.name}</b>
          <span>{({ mythic: '神话', infinity: '无限套', epic: '史诗套', 'anton-weapon': '荒古武器', 'anton-greed': '贪食套' } as Record<string, string>)[target.kind]} · {SLOT_LABEL[target.slot as EquipSlot]}{targetClassName ? ` · ${targetClassName}` : ''}</span>
          <strong>{Math.floor(progress * 100)}%</strong>
        </header>
        <div className="target-progress"><i style={{ width: `${Math.min(100, progress * 100)}%` }} /></div>
        <div className="target-materials">
          {rows.map((row) => (
            <span key={row.key} className={row.have >= row.need ? 'ok' : 'lack'} style={{ color: CURRENCY_COLOR[row.key] }}>
              {CURRENCY_LABEL[row.key]} {row.have}/{row.need}
            </span>
          ))}
        </div>
        <p>
          {ownedClass
            ? `已拥有（${ownedName}装备包）`
            : affordable
              ? profile.bag.length >= 60
                ? '材料已齐，可制造/兑换；但当前职业背包已满，先清理背包'
                : '材料已齐，可制造/兑换'
              : `还差 ${formatWallet(missing)}`}
          {wrongClass && !ownedClass ? ` · 需切回${targetClassName}再制造，避免进错装备包` : ''}
        </p>
        <p className="target-plan">
          {ownedClass
            ? '目标已达成，可以在制造页换一个新目标继续搬砖。'
            : plan.runs === 0
              ? `材料已齐${plan.note ? `（${plan.note}）` : ''}`
              : rec && recDungeon
                ? `推荐：${recDungeon.name} · ${recDiff?.name ?? rec.diffId}${rec.mode === 'farming' && rec.route ? ` · 搬砖 · ${routeName(rec.route)}` : ' · 挑战'}${rec.flipTitle ? ` · 翻${rec.flipTitle}` : ''} · 预计还需 ${plan.runs} 局`
                : `预计还需 ${plan.runs} 局`}
          {!ownedClass && plan.runs > 0 && plan.reason ? <span>（{plan.reason}）</span> : null}
        </p>
      </div>
      <div className="target-actions">
        <button type="button" onClick={() => { clickSound(); onOpenDungeon() }}>去搬砖</button>
        <button type="button" onClick={() => { clickSound(); onOpenCraft() }}>制造页</button>
        <button type="button" onClick={() => { clickSound(); profile.setTrackedTarget(null) }}>取消追踪</button>
      </div>
    </section>
  )
}

function MerchantBoard() {
  const [armBatch, setArmBatch] = useState<string | null>(null)
  const wallet = profile.wallet()
  const groups: { title: string; ids: string[] }[] = [
    { title: '特色材料互换（3 换 1）', ids: EXCHANGE_OFFERS.filter((o) => o.id.startsWith('themed-')).map((o) => o.id) },
    { title: '神话碎片 / 无限核心（折价互换）', ids: ['shards-core', 'core-shards'] },
    { title: '金币购买', ids: ['gold-stone', 'gold-cube'] },
  ]
  return (
    <div className="merchant-book">
      <div className="merchant-head">
        <PixIcon id="item.abyss-ticket" size={42} />
        <div>
          <b>材料兑换商人</b>
          <p>特色材料 3 换 1；碎片与核心折价互换；金币可买强化石与净化结晶。魔能石不可兑换/购买，深渊门票不出售，只能刷图产出。</p>
          <p className="meta">当前：金币 {wallet.gold} · 强化石 {wallet.stones} · 净化结晶 {wallet.cubes} · 神话碎片 {wallet.shards} · 无限核心 {wallet.cores} · 冰晶 {wallet.ice} · 熔火 {wallet.ember} · 虚空残片 {wallet.void} · 深渊门票 {wallet.tickets}</p>
        </div>
      </div>
      {groups.map((group) => (
        <section key={group.title} className="merchant-group">
          <h3>{group.title}</h3>
          <div className="merchant-grid">
            {group.ids.map((id) => {
              const offer = EXCHANGE_OFFERS.find((o) => o.id === id)!
              const can1 = canExchange(wallet, offer, 1)
              const can5 = canExchange(wallet, offer, 5)
              const armed = armBatch === offer.id
              return (
                <article key={offer.id} className="merchant-row">
                  <div>
                    <b>{offer.name}</b>
                    <span>{formatWallet(offer.cost)} → {formatWallet(offer.gain)}</span>
                  </div>
                  <div className="merchant-actions">
                    <button type="button" disabled={!can1} onClick={() => { clickSound(); setArmBatch(null); profile.exchange(offer.id, 1) }}>兑换 ×1</button>
                    <button
                      type="button"
                      className={armed ? 'danger-btn' : ''}
                      disabled={!can5}
                      title="批量兑换需二次确认"
                      onClick={() => {
                        clickSound()
                        if (!armed) {
                          setArmBatch(offer.id)
                          return
                        }
                        setArmBatch(null)
                        profile.exchange(offer.id, 5)
                      }}
                    >
                      {armed ? '确认 ×5' : '批量 ×5'}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}

function TrackButton({ targetId }: { targetId: string }) {
  const tracked = profile.trackedTargetId === targetId
  const target = resolveTarget(targetId)
  return (
    <button
      type="button"
      className={tracked ? 'track-btn on' : 'track-btn'}
      title={target ? `追踪 ${target.name} 的材料进度` : '追踪目标'}
      onClick={() => { clickSound(); profile.setTrackedTarget(tracked ? null : targetId) }}
    >
      {tracked ? '追踪中' : '追踪'}
    </button>
  )
}

function ItemDetail({
  item,
  where,
  armBreak,
  onArm,
  onSelect,
}: {
  item: Item | null
  where: 'bag' | EquipSlot | null
  armBreak: string | null
  onArm: (id: string | null) => void
  onSelect: (id: string | null) => void
}) {
  if (!item || !where) return <div className="detail empty">选择一件装备，查看词条并与当前穿戴对比。</div>
  const mine = itemStats(item)
  const wearing = where === 'bag' ? profile.equip[item.slot] : null
  const other = wearing ? itemStats(wearing) : null
  const delta = powerIf(item)
  const set = SETS.find((s) => s.id === item.setId)
  const yield_ = dismantleYield(item)
  return (
    <div className="detail">
      <h3 style={{ color: RARITY_COLOR[item.rarity] }}>
        <PixIcon id={`item.${iconFor(item)}`} size={40} /> {displayName(item)}
      </h3>
      <p className="meta">
        {RARITY_LABEL[item.rarity]} · {SLOT_LABEL[item.slot]} · 等级 {item.level}{item.classId ? ` · ${item.classId === 'berserker' ? '狂战士' : item.classId === 'priest' ? '圣职' : item.classId === 'nen' ? '女气功师' : '枪炮师'}专属` : ''}
        {where !== 'bag' ? ' · 已装备' : ''}{item.migratedCopy ? ' · 迁移复制（分解不产出）' : ''}
      </p>
      {item.flavor && <p className="flavor">{item.flavor}</p>}
      {(() => {
        // DNF 式分区：基础属性（攻击/主属性/暴击/生命/防御）与特殊属性
        // （技能攻击力/冷却缩减，只来自套装/特效/稀有词条）分开标注。
        const SPECIAL_STATS: StatKey[] = ['skillAtk', 'cdr', 'addDmg', 'dmgUp', 'elem', 'critDmg']
        const keys = (Object.keys(mine) as StatKey[]).filter((key) => mine[key] !== 0 || (other && other[key] !== 0))
        const row = (key: StatKey) => {
          const d = other ? mine[key] - other[key] : 0
          return (
            <li key={key}>
              {formatSigned(key, mine[key])}
              {other && Math.abs(d) > 0.0001 && (
                <em className={d > 0 ? 'stat-up' : 'stat-down'}>
                  {d > 0 ? ' ▲' : ' ▼'}
                  {formatSigned(key, d).replace(/^.*?\s/, ' ')}
                </em>
              )}
            </li>
          )
        }
        const basic = keys.filter((k) => !SPECIAL_STATS.includes(k))
        const special = keys.filter((k) => SPECIAL_STATS.includes(k))
        return (
          <>
            <p className="meta">基础属性</p>
            <ul>{basic.map(row)}</ul>
            {special.length > 0 && (
              <>
                <p className="meta">增伤词条（四池：白字/黄字/爆伤/属强，同类相加、异类相乘；套装/特效数值见下方说明）</p>
                <ul>{special.map(row)}</ul>
              </>
            )}
          </>
        )
      })()}
      {profile.classId === 'nen' && (mine.intel !== 0 || mine.str !== 0) && (
        <p className="meta">女气功魔法路线：智力提升魔法攻击/释放速度/蓄力速度；力量无收益。</p>
      )}
      {item.special && <p className="special">{MYTHIC_SPECIAL_DESC[item.special] ?? affixById(item.special).desc}</p>}
      {item.rarity === 'mythic' && <p className="special">神话装备没有套装效果，单件特效即全部。</p>}
      {item.setId === 'infinity' && (
        <div className="set-inline"><b style={{ color: RARITY_COLOR.infinite }}>无限·永恒套装（毕业）</b><p>{INFINITY_DESC}</p></div>
      )}
      {item.setId === 'infinity_void' && (
        <div className="set-inline"><b style={{ color: '#c99aff' }}>无限·虚空套装（毕业）</b><p>{INFINITY_VOID_DESC}</p></div>
      )}
      {item.setId === 'anton_greed' && (
        <div className="set-inline"><b style={{ color: '#ff7a3a' }}>贪食套装（安图恩团本毕业）</b><p>{ANTON_GREED_DESC}</p></div>
      )}
      {set && (
        <div className="set-inline">
          <b>{set.epic ? '史诗套 · ' : ''}{set.name}（{profile.stats().sets[set.id] ?? 0}/{set.pieces.length}）</b>
          <p>{set.two}</p>
          <p>{set.three}</p>
          {set.five && <p>{set.five}</p>}
        </div>
      )}
      <p className={delta > 0 ? 'stat-up' : delta < 0 ? 'stat-down' : ''}>
        {where !== 'bag' ? '当前穿戴' : `战斗力 ${delta > 0 ? '+' : ''}${delta}`}
      </p>
      <div className="row-actions">
        {where === 'bag' ? (
          <button
            type="button"
            className="primary"
            onClick={() => {
              clickSound()
              profile.equipItem(item.uid)
            }}
          >
            装备
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              clickSound()
              profile.unequip(where)
            }}
          >
            卸下
          </button>
        )}
        {where === 'bag' && (
          <button
            type="button"
            className="danger-btn"
            onClick={() => {
              clickSound()
              if (armBreak !== item.uid) {
                onArm(item.uid)
                return
              }
              profile.dismantle(item.uid)
              onArm(null)
              onSelect(null)
            }}
          >
            {armBreak === item.uid ? `确认分解（${yield_.gold}金${yield_.shards ? `+${yield_.shards}碎片` : ''}${yield_.cores ? `+${yield_.cores}核心` : ''}${yield_.magic ? `+${yield_.magic}魔能石` : ''}）` : '分解'}
          </button>
        )}
      </div>
    </div>
  )
}

function SkillBook({ stats }: { stats: ReturnType<typeof profile.stats> }) {
  const job = CLASSES.find((entry) => entry.id === profile.classId) ?? CLASSES[0]
  const left = profile.skillPointsLeft()
  const syn = synergiesFor(profile.classId, job.skillIds)
  const levels = profile.skillLevels[profile.classId] ?? {}
  const passives = PASSIVES[profile.classId] ?? []
  const fmtRange = (r: { min: number; max: number }) => (r.min === r.max ? `${r.max}` : `${r.min}~${r.max}`)
  // 增益类技能的实际数值（治疗/护盾按当前生命上限折算）。
  const buffValue = (id: string): string => {
    const hp = stats.stats.hp
    switch (id) {
      case 'hbless': return `攻击力 +${Math.round(HOLY.courage.atk * 100)}%，持续 ${HOLY.courage.dur} 秒`
      case 'hfort': return `防御 +${HOLY.guardian.defense}，受到的伤害 -${Math.round(HOLY.guardian.dr * 100)}%，持续 ${HOLY.guardian.dur} 秒`
      case 'hwisdom': return `力量/智力各 +${Math.round(HOLY.wisdom.str + HOLY.wisdom.perLevel * profile.level)}，持续 ${HOLY.wisdom.dur} 秒`
      case 'hangel': return `释放速度 +${Math.round(HOLY.angel.cast * 100)}%，攻击速度 +${Math.round(HOLY.angel.atk * 100)}%，持续 ${HOLY.angel.dur} 秒`
      case 'bdeath': return `回复约 ${Math.round(hp * BLOOD.death.heal)}，护盾约 ${Math.round(hp * BLOOD.death.shield)}`
      default: return ''
    }
  }
  return (
    <div className="skill-book">
      <div className="skill-points">
        <b>技能点：{left}</b>
        <span>（每升 1 级 +2 点，等级里程碑另赠 +{milestonePoints(profile.level)} 点{nextMilestone(profile.level) ? `，下一档 Lv.${nextMilestone(profile.level)!.level} 再 +${nextMilestone(profile.level)!.points} 点` : ''}；技能每级伤害 +{Math.round(SKILL_LV_DMG * 100)}%，上限 {SKILL_LV_MAX} 级；被动 1 级免费、可升至 {PASSIVE_LV_MAX} 级（每级效果 +{Math.round(PASSIVE_LV_STEP * 100)}%，与主动共用技能点）；关联技能每级给目标 +{Math.round(SYNERGY_PER_LV * 100)}%）</span>
        <button type="button" onClick={() => { clickSound(); profile.resetSkills() }}>重置加点</button>
      </div>
      {passives.length > 0 && (
        <section className="passive-book">
          <h4>职业被动（1 级免费自带，可消耗技能点升级；数值另随角色等级成长）</h4>
          {passives.map((ps) => {
            const plv = profile.passiveLevel(ps.id)
            return (
              <article key={ps.id} className="passive-row">
                <header>
                  <b>{ps.name}</b>
                  <span>Lv.{plv}/{PASSIVE_LV_MAX}</span>
                  <button
                    type="button"
                    disabled={left <= 0 || plv >= PASSIVE_LV_MAX}
                    onClick={() => { clickSound(); profile.upgradePassive(ps.id) }}
                  >
                    {plv >= PASSIVE_LV_MAX ? '已满级' : '升级 +'}
                  </button>
                </header>
                <p>{ps.desc(profile.level, plv)}</p>
                {plv < PASSIVE_LV_MAX && <p className="meta">下一级：{ps.desc(profile.level, plv + 1)}</p>}
              </article>
            )
          })}
        </section>
      )}
      <p className="meta dmg-note">
        {profile.classId === 'nen'
          ? '女气功混合伤害：技能伤害 = 系数 ×（百分比权重 × 魔法攻击 + 固伤权重 × 固伤单位）；魔法攻击 = 物理攻击×0.75 + 智力×0.95，固伤单位随等级成长且受智力影响（智力高于同级常规水平时提升）。智力另加释放/蓄力速度。伤害为当前面板估算，未计暴击、敌人防御、临时增益与被动叠层。'
          : '伤害数值为当前面板估算（面板攻击 × 总系数 × 技能等级/关联 × 技能攻击力、套装静态倍率与四池黄字/属强/白字期望），多段技能为全部打满的总伤；未计暴击、敌人防御、临时增益与被动叠层。'}
      </p>
      {job.skillIds.map((id) => {
        const sk = SKILLS[id]
        if (!sk) return null
        const lv = profile.skillLevel(id)
        const cur = estimateSkillDamage(profile.classId, stats, levels, id, profile.level)
        const next = lv < SKILL_LV_MAX ? estimateSkillDamage(profile.classId, stats, { ...levels, [id]: lv + 1 }, id, profile.level) : null
        const extra: string[] = []
        if (id === 'nroar' || id === 'nwave') {
          const full = 1.8 * (1 + NEN_MASTERY.fullChargeDmg * passiveScale(profile.level) * passiveLevelMul(profile.passiveLevel('p_nen_mastery')))
          extra.push(`满蓄约 ${Math.round(cur.max * full)}（含气功精通，另凝聚一朵三花）`)
        }
        if (id === 'nsky') extra.push(`三花全满（${SANHUA.maxFlowers} 朵）约 ${Math.round(cur.max * (1 + SANHUA.maxFlowers * (sanhuaStats(profile.passiveLevel('p_sanhua')).skyDmgPerFlower + (stats.mods.epicNen >= 5 ? 0.1 : 0))))}${stats.mods.epicNen >= 5 ? '（含百花5件每朵额外+10%）' : ''}`)
        if (id === 'ntiger') extra.push('开启后普攻四连总伤')
        if (id === 'norbit') extra.push('每跳伤害')
        const bv = buffValue(id)
        return (
          <article key={id} className="skill-row">
            <PixIcon id={`skill.${id}`} size={32} />
            <div>
              <header>
                <b>{sk.name}</b>
                <span>按键 {keyOf(id)}</span>
                <span>Lv.{1 + lv}</span>
                <button
                  type="button"
                  disabled={left <= 0 || lv >= SKILL_LV_MAX}
                  onClick={() => { clickSound(); profile.upgradeSkill(id) }}
                >
                  升级 +
                </button>
              </header>
              <p>{sk.detail}</p>
              <p className="meta">
                {ELEMENT_LABEL[sk.element]} · 魔力 {sk.mp} · 冷却 {sk.cd}s
                {sk.heavy ? ` · ${profile.classId === 'launcher' ? '重火器' : profile.classId === 'nen' ? '念气' : profile.classId === 'priest' ? '圣光重击' : '重击'}` : ''}
                {profile.classId === 'nen' && NEN_HYBRID_SHARE[id] !== undefined ? ` · 百分比${Math.round(NEN_HYBRID_SHARE[id] * 100)}%+固伤${Math.round((1 - NEN_HYBRID_SHARE[id]) * 100)}%` : ''}
                {sk.cast === 'buff' && sk.coeff <= 0 ? ' · 增益' : ''}
              </p>
              {cur.max > 0 && (
                <p className="meta dmg-line">
                  伤害约 <b>{fmtRange(cur)}</b>
                  {cur.hits > 1 ? `（${cur.hits} 段总伤）` : ''}
                  {next ? <> · 下一级约 <b>{fmtRange(next)}</b>（+{next.max - cur.max}）</> : ' · 已满级'}
                  {cur.pctPart !== undefined ? ` · 构成：百分比约 ${cur.pctPart} + 固伤约 ${cur.fixPart}` : ''}
                  {extra.length ? ` · ${extra.join(' · ')}` : ''}
                </p>
              )}
              {bv && <p className="meta dmg-line">{bv}</p>}
              {syn.filter((x) => x.source === id).map((x) => (
                <p key={x.target} className="meta">关联：升级本技能，每级使【{SKILLS[x.target]?.name ?? x.target}】伤害 +{Math.round(SYNERGY_PER_LV * 100)}%（当前 +{Math.round(lv * SYNERGY_PER_LV * 100)}%）</p>
              ))}
              {syn.filter((x) => x.target === id).map((x) => (
                <p key={x.source} className="meta">受【{SKILLS[x.source]?.name ?? x.source}】关联增益：当前 +{Math.round(profile.skillLevel(x.source) * SYNERGY_PER_LV * 100)}%</p>
              ))}
            </div>
          </article>
        )
      })}
    </div>
  )
}

function keyOf(id: string): string {
  return labelFor(id, profile.settings.wasd)
}

function Forge({
  sel,
  onSelect,
  msg,
  setMsg,
}: {
  sel: string | null
  onSelect: (id: string) => void
  msg: string
  setMsg: (s: string) => void
}) {
  const all = SLOT_ORDER.map((slot) => profile.equip[slot]).filter((item): item is Item => !!item).concat(profile.bag)
  const found = sel ? profile.find(sel) : null
  const item = found?.item ?? null
  const cost = item ? enhanceCost(item) : null
  const reroll = rerollCost()
  return (
    <div className="forge">
      <div className="forge-list">
        <p className="meta">当前职业装备包</p>
        {all.map((it) => (
          <button
            key={it.uid}
            type="button"
            className={sel === it.uid ? 'on' : ''}
            style={{ color: RARITY_COLOR[it.rarity] }}
            onClick={() => {
              clickSound()
              onSelect(it.uid)
            }}
          >
            {displayName(it)}
            <em>{SLOT_LABEL[it.slot]}</em>
          </button>
        ))}
      </div>
      <div className="detail">
        {!item || !cost ? (
          <p>选择装备进行强化或洗练。失败不会损坏装备，最高 +12。</p>
        ) : (
          <>
            <h3 style={{ color: RARITY_COLOR[item.rarity] }}>
        <PixIcon id={`item.${iconFor(item)}`} size={40} /> {displayName(item)}
      </h3>
            <p>
              成功率 {Math.round(cost.chance * 100)}% · 消耗 {cost.gold} 金币、{cost.stones} 强化石
            </p>
            <p className="meta">
              持有 {profile.gold} 金币 / {profile.stones} 强化石 / {profile.cubes} 净化结晶
            </p>
            <div className="row-actions">
              <button
                type="button"
                className="primary"
                disabled={item.enhance >= 12 || profile.gold < cost.gold || profile.stones < cost.stones}
                onClick={() => {
                  clickSound()
                  if (item.enhance >= 12) return
                  profile.gold -= cost.gold
                  profile.stones -= cost.stones
                  if (Math.random() < cost.chance) {
                    item.enhance += 1
                    setMsg(`强化成功，现在是 +${item.enhance}`)
                    audio.level()
                  } else {
                    setMsg('强化失败，装备没有损坏')
                    audio.deny()
                  }
                  profile.touch()
                }}
              >
                强化
              </button>
              <button
                type="button"
                disabled={
                  item.rarity === 'mythic' ||
                  item.special === 'anton_magic' ||
                  item.rarity === 'common' ||
                  item.rarity === 'advanced' ||
                  profile.gold < reroll.gold ||
                  profile.cubes < reroll.cubes
                }
                title={item.rarity === 'mythic' ? '神话特效是这件装备的核心，不能洗掉' : item.special === 'anton_magic' ? '荒古魔能特效是这件武器的核心，不能洗掉' : undefined}
                onClick={() => {
                  // 神话/荒古特效不可洗练：randomSpecial 只出普通词条，洗掉后无法恢复。
                  if (item.rarity === 'mythic' || item.special === 'anton_magic') return
                  clickSound()
                  profile.gold -= reroll.gold
                  profile.cubes -= reroll.cubes
                  item.special = randomSpecial(item.special)
                  setMsg(`洗练结果：${affixById(item.special).name}`)
                  profile.touch()
                }}
              >
                {item.rarity === 'mythic' ? '神话特效不可洗练' : item.special === 'anton_magic' ? '荒古特效不可洗练' : `洗练词条（${reroll.cubes} 结晶）`}
              </button>
            </div>
      {item.special && <p className="special">{MYTHIC_SPECIAL_DESC[item.special] ?? affixById(item.special).desc}</p>}
      {item.rarity === 'mythic' && <p className="special">神话装备没有套装效果，单件特效即全部。</p>}
      {item.setId === 'infinity' && (
        <div className="set-inline"><b style={{ color: RARITY_COLOR.infinite }}>无限·永恒套装（毕业）</b><p>{INFINITY_DESC}</p></div>
      )}
      {item.setId === 'infinity_void' && (
        <div className="set-inline"><b style={{ color: '#c99aff' }}>无限·虚空套装（毕业）</b><p>{INFINITY_VOID_DESC}</p></div>
      )}
      {item.setId === 'anton_greed' && (
        <div className="set-inline"><b style={{ color: '#ff7a3a' }}>贪食套装（安图恩团本毕业）</b><p>{ANTON_GREED_DESC}</p></div>
      )}
            {!item.special && <p className="meta">稀有及以上可以洗出特殊词条。</p>}
            {msg && <p className="notice-line">{msg}</p>}
            <ul className="affix-guide">
              {AFFIXES.map((a) => (
                <li key={a.id}>{a.desc}</li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}

function CostLine({ cost }: { cost: CraftCost }) {
  const rows: [string, number, number][] = [
    ['神话碎片', cost.shards, profile.mythicShards],
    ['无限核心', cost.cores, profile.infinityCores],
    ['冰晶核心', cost.ice, profile.iceCores],
    ['熔火精华', cost.ember, profile.emberEssence],
    ['虚空残片', cost.void, profile.voidShards],
    ['魔能石', cost.magic, profile.magicStones],
    ['强化石', cost.stones, profile.stones],
    ['金币', cost.gold, profile.gold],
  ]
  return (
    <p className="meta">
      消耗{' '}
      {rows.filter(([, need]) => need > 0).map(([label, need, have], i) => (
        <span key={label} style={have < need ? { color: '#ff6a6a', fontWeight: 700 } : undefined}>
          {i > 0 ? ' · ' : ''}{label} {need}（持有 {have}）
        </span>
      ))}
      {profile.bag.length >= 60 ? ' · 背包已满' : ''}
    </p>
  )
}

function CraftBoard({ onCrafted }: { onCrafted: (uid: string) => void }) {
  const mythics = MYTHICS.filter((m) => m.slot !== 'weapon' || m.classId === profile.classId)
  const ownedTarget = (targetId: string) => {
    const target = resolveTarget(targetId)
    return target ? !!profile.ownedTarget(target) : false
  }
  const infinityRow = (piece: { slot: EquipSlot; name: string; icon: string; setId?: string }, desc: string) => (
    <article key={piece.name} className="craft-row">
      <PixIcon id={`item.${piece.icon}`} size={40} />
      <div>
        <header>
          <b style={{ color: RARITY_COLOR.infinite }}>{piece.name}</b>
          <span>{SLOT_LABEL[piece.slot]}{ownedTarget(infinityTargetId(piece.setId ?? 'infinity', piece.slot)) ? ' · 已拥有' : ''}</span>
          <TrackButton targetId={infinityTargetId(piece.setId ?? 'infinity', piece.slot)} />
          <button
            type="button"
            className="primary"
            disabled={!profile.canCraftInfinity(piece)}
            onClick={() => { clickSound(); const it = profile.craftInfinity(piece); if (it) { audio.epic(); onCrafted(it.uid) } }}
          >
            制造
          </button>
        </header>
        <p className="special">{desc}</p>
        <CostLine cost={infinityCraftCost(piece)} />
      </div>
    </article>
  )
  return (
    <div className="craft-book">
      <div className="skill-points">
        <b>神话碎片：{profile.mythicShards}</b>
        <b style={{ color: RARITY_COLOR.infinite }}>无限核心：{profile.infinityCores}</b>
        <b style={{ color: '#9ad7ff' }}>冰晶核心：{profile.iceCores}</b>
        <b style={{ color: '#ffb15a' }}>熔火精华：{profile.emberEssence}</b>
        <b style={{ color: '#c99aff' }}>虚空残片：{profile.voidShards}</b>
        <b style={{ color: '#ff7a3a' }}>魔能石：{profile.magicStones}</b>
        <span>制造装备进入当前职业装备包。点任意装备的「追踪」后，城镇顶部目标卡会显示材料进度与推荐搬砖路线。来源：冰雪宫殿产冰晶核心、熔火洞窟产熔火精华、深渊裂缝产虚空残片、安图恩攻坚战产魔能石；分解对应装备也产出。制造等级 = Lv.{profile.level}，词缀随机。</span>
      </div>
      <h3 className="craft-head" style={{ color: RARITY_COLOR.mythic }}>神话装备制造（无套装，单件强力特效）</h3>
      {mythics.map((def) => (
        <article key={def.name} className="craft-row">
          <PixIcon id={`item.${def.icon}`} size={40} />
          <div>
            <header>
              <b style={{ color: RARITY_COLOR.mythic }}>{def.name}</b>
              <span>{SLOT_LABEL[def.slot]}{def.slot === 'weapon' ? ' · 本职业' : ''}{ownedTarget(mythicTargetId(def.name)) ? ' · 已拥有' : ''}</span>
              <TrackButton targetId={mythicTargetId(def.name)} />
              <button
                type="button"
                className="primary"
                disabled={!profile.canCraftMythic(def)}
                onClick={() => { clickSound(); const it = profile.craftMythic(def); if (it) { audio.epic(); onCrafted(it.uid) } }}
              >
                制造
              </button>
            </header>
            <p className="special">{MYTHIC_SPECIAL_DESC[def.special]}</p>
            <p className="flavor">{def.flavor}</p>
            <CostLine cost={mythicCraftCost(def)} />
          </div>
        </article>
      ))}
      {SETS.filter((set) => set.epic && set.classId === profile.classId).map((set) => (
        <div key={set.id}>
          <h3 className="craft-head" style={{ color: RARITY_COLOR.epic }}>史诗防具套「{set.name}」制造（5 件防具，掉落为主、制造补齐）</h3>
          <p className="meta">{set.two} {set.three} {set.five}</p>
          {set.pieces.map((piece) => (
            <article key={piece.name} className="craft-row">
              <PixIcon id={`item.set-${piece.setId.replace(/_/g, '-')}-${piece.slot}`} size={40} />
              <div>
                <header>
                  <b style={{ color: RARITY_COLOR.epic }}>{piece.name}</b>
                  <span>{SLOT_LABEL[piece.slot]}{ownedTarget(epicTargetId(piece.setId, piece.slot)) ? ' · 已拥有' : ''}</span>
                  <TrackButton targetId={epicTargetId(piece.setId, piece.slot)} />
                  <button type="button" className="primary" disabled={!profile.canCraftEpic()}
                    onClick={() => { clickSound(); const it = profile.craftEpic(piece); if (it) { audio.epic(); onCrafted(it.uid) } }}>
                    制造
                  </button>
                </header>
                <p className="flavor">{piece.flavor}</p>
                <CostLine cost={profile.epicCraftCost()} />
              </div>
            </article>
          ))}
        </div>
      ))}
      <h3 className="craft-head" style={{ color: '#ff7a3a' }}>安图恩毕业装兑换（魔能石攒进度，副本也直接掉落）</h3>
      <p className="meta">{ANTON_MAGIC_DESC} {ANTON_GREED_DESC}</p>
      {ANTON_WEAPONS.filter((w) => w.classId === profile.classId).map((def) => (
        <article key={def.name} className="craft-row">
          <PixIcon id={`item.${def.icon}`} size={40} />
          <div>
            <header>
              <b style={{ color: '#ff7a3a' }}>{def.name}</b>
              <span>武器 · 本职业{ownedTarget(antonWeaponTargetId(def.classId)) ? ' · 已拥有' : ''}</span>
              <TrackButton targetId={antonWeaponTargetId(def.classId)} />
              <button type="button" className="primary" disabled={!profile.canCraftAntonWeapon()}
                onClick={() => { clickSound(); const it = profile.craftAntonWeapon(def); if (it) { audio.epic(); onCrafted(it.uid) } }}>
                兑换
              </button>
            </header>
            <p className="special">{ANTON_MAGIC_DESC}</p>
            <p className="flavor">{def.flavor}</p>
            <CostLine cost={ANTON_WEAPON_COST} />
          </div>
        </article>
      ))}
      {ANTON_GREED_PIECES.map((piece) => (
        <article key={piece.name} className="craft-row">
          <PixIcon id={`item.${piece.icon}`} size={40} />
          <div>
            <header>
              <b style={{ color: '#ff7a3a' }}>{piece.name}</b>
              <span>{SLOT_LABEL[piece.slot]}{ownedTarget(antonGreedTargetId(piece.slot)) ? ' · 已拥有' : ''}</span>
              <TrackButton targetId={antonGreedTargetId(piece.slot)} />
              <button type="button" className="primary" disabled={!profile.canCraftAntonGreed()}
                onClick={() => { clickSound(); const it = profile.craftAntonGreed(piece); if (it) { audio.epic(); onCrafted(it.uid) } }}>
                兑换
              </button>
            </header>
            <p className="special">{ANTON_GREED_DESC}</p>
            <CostLine cost={ANTON_GREED_COST} />
          </div>
        </article>
      ))}
      <h3 className="craft-head" style={{ color: RARITY_COLOR.infinite }}>无限·永恒制造（毕业套装，3/5/7 件阶梯激活，7 件「永恒回响」）</h3>
      <p className="meta">{INFINITY_DESC}</p>
      {INFINITY_PIECES.map((piece) => infinityRow(piece, INFINITY_DESC))}
      <h3 className="craft-head" style={{ color: '#c99aff' }}>无限·虚空制造（毕业套装，3/5/7 件阶梯激活，7 件「虚空领域」）</h3>
      <p className="meta">{INFINITY_VOID_DESC}</p>
      {INFINITY_VOID_PIECES.map((piece) => infinityRow(piece, INFINITY_VOID_DESC))}
    </div>
  )
}

function DungeonBoard() {
  const [mode, setMode] = useState<DungeonMode>('farming')
  const [route, setRoute] = useState<FarmingRoute>('materials')
  const [useTicket, setUseTicket] = useState(false)
  const ticketReady = profile.pendingAbyssRift || profile.abyssTickets >= ABYSS_TICKET_COST
  return (
    <div className="dungeon-board">
      <section className="farming-controls">
        <div className="farming-control-row">
          <b>模式</b>
          <button type="button" className={mode === 'challenge' ? 'on' : ''} onClick={() => { clickSound(); setMode('challenge') }}>挑战</button>
          <button type="button" className={mode === 'farming' ? 'on' : ''} onClick={() => { clickSound(); setMode('farming') }}>搬砖</button>
          <span>{mode === 'farming' ? '3 个高密度战斗房 + Boss，材料效率最高，通关翻牌三选一；安图恩仍为挑战机制。' : '原路线，偏装备掉落、评级与通关挑战；材料效率低于搬砖，非安图恩通关同样翻牌并产出门票。'}</span>
        </div>
        {mode === 'farming' && (
          <div className="farming-routes">
            {FARMING_ROUTES.map((r) => (
              <button
                key={r.id}
                type="button"
                className={route === r.id ? 'route-card on' : 'route-card'}
                onClick={() => { clickSound(); setRoute(r.id) }}
              >
                <b>{r.name}</b>
                <span>{r.desc}</span>
              </button>
            ))}
          </div>
        )}
        <div className="farming-control-row ticket-row">
          <PixIcon id="item.abyss-ticket" size={30} />
          <div>
            <b>深渊门票 {profile.abyssTickets} 张</b>
            <span>
              {profile.pendingAbyssRift
                ? '已有一份保证裂缝保留中：勾选后下一次非安图恩副本第一房兑现，不再扣票。'
                : `消耗 ${ABYSS_TICKET_COST} 张保证下一次非安图恩副本第一房出现深渊裂缝；随机裂缝仍保留。安图恩不扣票。`}
            </span>
          </div>
          <button
            type="button"
            className={useTicket ? 'on' : ''}
            disabled={!ticketReady && !useTicket}
            onClick={() => { clickSound(); setUseTicket((v) => !v) }}
          >
            {useTicket ? '已启用保证裂缝' : ticketReady ? `消耗 ${ABYSS_TICKET_COST} 张保证裂缝` : `门票不足（需 ${ABYSS_TICKET_COST}）`}
          </button>
        </div>
      </section>
      <div className="dungeon-grid">
        {DUNGEONS.map((dungeon) => {
          const isAnton = dungeon.id === 'anton'
          return (
            <article key={dungeon.id} className={`dungeon-card theme-${dungeon.theme}`}>
              <h3>{dungeon.name}</h3>
              <p className="meta">{dungeon.subtitle}</p>
              <p>{dungeon.desc}</p>
              {dungeon.lootNote && <p className="meta" style={{ color: '#ffd56a' }}>{dungeon.lootNote}</p>}
              <p className="meta">
                {dungeon.recommend} · 每次进入都会重排路线
                {dungeon.unlockLevel && profile.level < dungeon.unlockLevel ? ` · Lv.${dungeon.unlockLevel} 解锁` : ''}
              </p>
              <p className="meta dungeon-mode-note">
                {isAnton
                  ? '安图恩保持原机制与稀缺性：不使用搬砖模式、不翻牌、不扣深渊门票。'
                  : mode === 'farming'
                    ? `将以搬砖 · ${routeName(route)}进入${useTicket ? '，并保证深渊裂缝' : ''}。`
                    : `将以挑战模式进入${useTicket ? '，并保证深渊裂缝' : ''}。`}
              </p>
              <div className="row-actions">
                {dungeon.difficulties.map((diff) => {
                  const key = `${dungeon.id}|${diff.id}`
                  const best = profile.bestRank[key]
                  const clears = profile.clears[key] ?? 0
                  const locked = !!dungeon.unlockLevel && profile.level < dungeon.unlockLevel
                  return (
                    <button
                      key={diff.id}
                      type="button"
                      className="primary"
                      disabled={locked}
                      onClick={() => {
                        clickSound()
                        api.game?.enterDungeon(dungeon.id, diff.id, {
                          mode: isAnton ? 'challenge' : mode,
                          route: !isAnton && mode === 'farming' ? route : undefined,
                          useTicket: !isAnton && useTicket,
                        })
                      }}
                    >
                      {locked ? `Lv.${dungeon.unlockLevel} 解锁` : diff.name}
                      {best ? ` · 最佳 ${best}` : ''}
                      {clears ? ` · ${clears}次` : ''}
                    </button>
                  )
                })}
              </div>
            </article>
          )
        })}
        <p className="meta dungeon-note">搬砖模式怪物更密、流程更短、材料效率最高；精英路线精英更多且更危险。挑战模式保留原路线，偏装备掉落与评级，材料效率低于对应搬砖路线。途中返回城镇会保留金币、材料和已拾取装备；保证裂缝尚未遇到时提前返回，门票保证会保留到下一次非安图恩副本。</p>
      </div>
    </div>
  )
}

function Settings({ armReset, setArmReset }: { armReset: boolean; setArmReset: (v: boolean) => void }) {
  const s = profile.settings
  const [, setBgmTick] = useState(0)
  useEffect(() => {
    const onBgmSource = () => setBgmTick((n) => n + 1)
    window.addEventListener('zhongpao-bgm-source', onBgmSource)
    return () => window.removeEventListener('zhongpao-bgm-source', onBgmSource)
  }, [])
  const bgm = audio.bgmState()
  const bgmSourceLabel = bgm.source === 'local' ? '本地 BGM' : bgm.source === 'synth' ? '合成 BGM' : '首次点击后检测'
  return (
    <div className="settings">
      <label className="slider">
        音量 {Math.round(s.volume * 100)}%
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={s.volume}
          onChange={(e) => {
            profile.settings = { ...profile.settings, volume: Number(e.target.value), muted: false }
            profile.touch()
          }}
        />
      </label>
      <label className="slider">
        背景音乐 {Math.round(s.musicVolume * 100)}%（M 键开关）
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={s.musicVolume}
          onChange={(e) => {
            profile.settings = { ...profile.settings, musicVolume: Number(e.target.value), musicMuted: false }
            profile.touch()
          }}
        />
      </label>
      <p className="meta">
        本地 BGM：将音频放到 public/assets/local-bgm.wav（或 .mp3/.ogg）后刷新生效；该文件已被 Git 忽略，不进仓库。当前：{bgmSourceLabel}。
      </p>
      <label className="check">
        <input
          type="checkbox"
          checked={s.musicMuted}
          onChange={(e) => {
            profile.settings = { ...profile.settings, musicMuted: e.target.checked }
            profile.touch()
          }}
        />
        关闭背景音乐
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={s.muted}
          onChange={(e) => {
            profile.settings = { ...profile.settings, muted: e.target.checked }
            profile.touch()
          }}
        />
        静音
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={s.wasd}
          onChange={(e) => {
            profile.settings = { ...profile.settings, wasd: e.target.checked }
            profile.touch()
          }}
        />
        WASD 移动（技能键改到数字键和旁边的字母）
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={s.autoPickup}
          onChange={(e) => {
            profile.settings = { ...profile.settings, autoPickup: e.target.checked }
            profile.touch()
          }}
        />
        自动拾取（史诗光柱会先停留一会儿）
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={s.shake}
          onChange={(e) => {
            profile.settings = { ...profile.settings, shake: e.target.checked }
            profile.touch()
          }}
        />
        屏幕震动
      </label>
      <table className="controls">
        <thead>
          <tr>
            <th>操作</th>
            <th>方向键</th>
            <th>WASD</th>
          </tr>
        </thead>
        <tbody>
          {controlHelp(profile.classId).map((row) => (
            <tr key={row.name}>
              <td>{row.name}</td>
              <td>{row.normal}</td>
              <td>{row.wasd}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="row-actions">
        <button type="button" onClick={() => { clickSound(); exportSave() }}>
          导出存档
        </button>
        <label className="file-btn">
          导入存档
          <input
            type="file"
            accept="application/json"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (!file) return
              const reader = new FileReader()
              reader.onload = () => {
                profile.importJson(String(reader.result ?? ''))
              }
              reader.readAsText(file)
              e.currentTarget.value = ''
            }}
          />
        </label>
        <button
          type="button"
          className="danger-btn"
          onClick={() => {
            clickSound()
            if (!armReset) {
              setArmReset(true)
              return
            }
            localStorage.removeItem('zhongpao-alade-save-v1')
            profile.newGame()
            setArmReset(false)
          }}
        >
          {armReset ? '确认重置存档' : '重置存档'}
        </button>
      </div>
    </div>
  )
}

function exportSave(): void {
  const blob = new Blob([profile.exportJson()], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'zhongpao-alade-save.json'
  a.click()
  URL.revokeObjectURL(a.href)
}
