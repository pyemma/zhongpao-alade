import { useState, useSyncExternalStore } from 'react'
import { audio } from '../game/audio/Synth'
import { CLASSES } from '../game/data/classes'
import { AFFIXES, affixById } from '../game/data/affixes'
import { SETS } from '../game/data/sets'
import { displayName, dismantleYield, enhanceCost, itemStats, rerollCost, randomSpecial } from '../game/data/items'
import { DUNGEONS } from '../game/data/dungeons'
import { ELEMENT_LABEL, SKILLS } from '../game/data/skills'
import { api } from '../game/engine/api'
import { attackPower, computeStats } from '../game/engine/stats'
import { CONTROL_HELP } from '../game/engine/input'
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

type Tab = 'gear' | 'skill' | 'forge' | 'dungeon' | 'settings'
type Filter = 'all' | 'weapon' | 'armor' | 'jewel' | 'set'

const RARITY_RANK: Record<Item['rarity'], number> = { epic: 5, unique: 4, rare: 3, advanced: 2, common: 1 }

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
  if (filter === 'armor') return item.slot === 'top' || item.slot === 'bottom' || item.slot === 'shoes'
  if (filter === 'jewel') return item.slot === 'bracelet' || item.slot === 'necklace' || item.slot === 'ring'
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
  const found = sel ? profile.find(sel) : null

  return (
    <div className="town">
      <header className="topbar">
        <div className="brand">
          <strong>重炮阿拉德</strong>
          <span>枪炮师 · 街机地下城</span>
        </div>
        <div className="resources">
          <span>Lv.{profile.level}</span>
          <span className="exp">
            <i style={{ width: `${(profile.exp / profile.expMax()) * 100}%` }} />
          </span>
          <span>金币 {profile.gold}</span>
          <span>强化石 {profile.stones}</span>
          <span>净化结晶 {profile.cubes}</span>
          <span className="power">战斗力 {stats.power}</span>
        </div>
      </header>
      <div className="town-main">
        <aside className="side panel">
          <HeroStage />
          <div className="classes">
            {CLASSES.map((c) => (
              <span key={c.id} className={c.playable ? 'on' : 'locked'} title={c.desc}>
                {c.name}
                {!c.playable && ' · 未开放'}
              </span>
            ))}
          </div>
          <div className="who-town">
            <b>枪炮师</b>
            <em>大枪 · 手炮</em>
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
              .filter((row) => row.key !== 'hp' && row.key !== 'mp')
              .map((row) => (
                <li key={row.key}>{formatFinal(row.key, row.value)}</li>
              ))}
          </ul>
          <div className="set-block">
            {SETS.map((set) => {
              const n = stats.sets[set.id] ?? 0
              return (
                <div key={set.id}>
                  <b>
                    {set.name} {n}/3
                  </b>
                  <p className={n >= 2 ? 'on' : ''}>{set.two}</p>
                  <p className={n >= 3 ? 'on' : ''}>{set.three}</p>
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
          {tab === 'gear' && (
            <div className="gear">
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
                      <PixIcon id={`slot.${slot}`} size={22} />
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
                  <span className="bag-count">
                    {profile.bag.length}/24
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
                        <PixIcon id={`slot.${item.slot}`} size={20} />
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
          {tab === 'dungeon' && <DungeonBoard />}
          {tab === 'settings' && <Settings armReset={armReset} setArmReset={setArmReset} />}
        </section>
      </div>
    </div>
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
      <h3 style={{ color: RARITY_COLOR[item.rarity] }}>{displayName(item)}</h3>
      <p className="meta">
        {RARITY_LABEL[item.rarity]} · {SLOT_LABEL[item.slot]} · 等级 {item.level}
        {where !== 'bag' ? ' · 已装备' : ''}
      </p>
      {item.flavor && <p className="flavor">{item.flavor}</p>}
      <ul>
        {(Object.keys(mine) as StatKey[])
          .filter((key) => mine[key] !== 0 || (other && other[key] !== 0))
          .map((key) => {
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
          })}
      </ul>
      {item.special && <p className="special">{affixById(item.special).desc}</p>}
      {set && (
        <div className="set-inline">
          <b>{set.name}</b>
          <p>{set.two}</p>
          <p>{set.three}</p>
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
            {armBreak === item.uid ? `确认分解（${yield_.gold}金）` : '分解'}
          </button>
        )}
      </div>
    </div>
  )
}

function SkillBook({ stats }: { stats: ReturnType<typeof profile.stats> }) {
  const atk = attackPower(stats.stats)
  const launcher = CLASSES.find((entry) => entry.playable) ?? CLASSES[0]
  return (
    <div className="skill-book">
      {launcher.skillIds.map((id) => {
        const sk = SKILLS[id]
        if (!sk) return null
        const mult = 1 + stats.stats.skillAtk
        const expect = sk.coeff > 0 ? Math.round(atk * sk.coeff * (id === 'basic' ? 1 : mult)) : 0
        return (
          <article key={id} className="skill-row">
            <PixIcon id={`skill.${id}`} size={32} />
            <div>
              <header>
                <b>{sk.name}</b>
                <span>按键 {keyOf(id)}</span>
              </header>
              <p>{sk.detail}</p>
              <p className="meta">
                {ELEMENT_LABEL[sk.element]} · 魔力 {sk.mp} · 冷却 {sk.cd}s
                {sk.heavy ? ' · 重火器' : ''}
                {expect > 0 ? ` · 当前面板约 ${expect}` : ''}
              </p>
            </div>
          </article>
        )
      })}
    </div>
  )
}

function keyOf(id: string): string {
  const row = CONTROL_HELP.find((item) => {
    if (id === 'basic') return item.name === '普攻连射'
    if (id === 'kick') return item.name === '膝撞浮空'
    if (id === 'buff') return item.name === '潜能爆发'
    if (id === 'gatling') return item.name === '格林机枪'
    if (id === 'laser') return item.name === '蓄电激光炮'
    if (id === 'grenade') return item.name === '榴弹发射器'
    if (id === 'flame') return item.name === '聚焦喷火器'
    if (id === 'nuke') return item.name === '量子爆弹'
    if (id === 'orb') return item.name === '压缩量子炮'
    if (id === 'satellite') return item.name === '卫星射线'
    return false
  })
  if (!row) return ''
  return profile.settings.wasd ? row.wasd : row.normal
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
            <h3 style={{ color: RARITY_COLOR[item.rarity] }}>{displayName(item)}</h3>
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
                  item.rarity === 'common' ||
                  item.rarity === 'advanced' ||
                  profile.gold < reroll.gold ||
                  profile.cubes < reroll.cubes
                }
                onClick={() => {
                  clickSound()
                  profile.gold -= reroll.gold
                  profile.cubes -= reroll.cubes
                  item.special = randomSpecial(item.special)
                  setMsg(`洗练结果：${affixById(item.special).name}`)
                  profile.touch()
                }}
              >
                洗练词条（{reroll.cubes} 结晶）
              </button>
            </div>
            {item.special && <p className="special">{affixById(item.special).desc}</p>}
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

function DungeonBoard() {
  return (
    <div className="dungeon-grid">
      {DUNGEONS.map((dungeon) => (
        <article key={dungeon.id} className={`dungeon-card theme-${dungeon.theme}`}>
          <h3>{dungeon.name}</h3>
          <p className="meta">{dungeon.subtitle}</p>
          <p>{dungeon.desc}</p>
          <p className="meta">
            {dungeon.recommend} · {dungeon.rooms.length} 个房间（含首领）
          </p>
          <div className="row-actions">
            {dungeon.difficulties.map((diff) => {
              const key = `${dungeon.id}|${diff.id}`
              const best = profile.bestRank[key]
              const clears = profile.clears[key] ?? 0
              return (
                <button
                  key={diff.id}
                  type="button"
                  className="primary"
                  onClick={() => {
                    clickSound()
                    api.game?.enterDungeon(dungeon.id, diff.id)
                  }}
                >
                  {diff.name}
                  {best ? ` · 最佳 ${best}` : ''}
                  {clears ? ` · ${clears}次` : ''}
                </button>
              )
            })}
          </div>
        </article>
      ))}
      <p className="meta dungeon-note">途中返回城镇会保留金币和已拾取装备，通关经验在首领战利后结算。</p>
    </div>
  )
}

function Settings({ armReset, setArmReset }: { armReset: boolean; setArmReset: (v: boolean) => void }) {
  const s = profile.settings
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
        WASD 移动（技能键改为 1 / 2 / 3 / F / Q / R / E）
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
          {CONTROL_HELP.map((row) => (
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
