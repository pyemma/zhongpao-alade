import { audio } from '../game/audio/Synth'
import { getClass } from '../game/data/classes'
import type { GameSnap } from '../game/engine/game'
import { profile } from '../game/profile'
import { PixIcon } from './pix'
import { api } from '../game/engine/api'

export function Hud({ snap }: { snap: GameSnap }) {
  const hp = Math.max(0, snap.hp / Math.max(1, snap.maxHp))
  const mp = Math.max(0, snap.mp / Math.max(1, snap.maxMp))
  const job = getClass(profile.classId)
  const priest = job.id === 'priest'
  const berserker = job.id === 'berserker'
  const nen = job.id === 'nen'
  return (
    <div className={`hud ${snap.lowHp ? 'danger' : ''}`}>
      <div className="vignette" />
      <header className="top">
        <div className="plate">
          <PixIcon id={priest ? 'priest.idle' : berserker ? 'berserker.idle' : nen ? 'nen.idle' : 'player.idle'} size={36} />
          <div className="bars">
            <div className="who">
              <b>{job.name}</b>
              <span>
                {snap.dungeonName} · {snap.diffName}
              </span>
            </div>
            <div className="bar hp">
              <i style={{ width: `${hp * 100}%` }} />
              <em>
                {Math.ceil(snap.hp)} / {Math.ceil(snap.maxHp)}
              </em>
            </div>
            <div className="bar mp">
              <i style={{ width: `${mp * 100}%` }} />
              <em>
                {Math.ceil(snap.mp)} / {Math.ceil(snap.maxMp)}
              </em>
            </div>
          </div>
        </div>
        <div className="center-hud">
          <div className="roomline">
            <strong>{snap.roomName}</strong>
            <span>
              {snap.roomIndex + 1}/{snap.roomCount}
            </span>
            <span>剩余 {snap.enemiesLeft}</span>
            {snap.portal && <span className="portal-flag">传送门已开启</span>}
            {snap.rift?.state === 'available' && <span className="portal-flag" style={{ color: '#c99aff' }}>深渊裂缝：走近按 G 进入</span>}
            {snap.rift?.state === 'inside' && <span className="portal-flag" style={{ color: snap.rift.t < 15 ? '#ff6a6a' : '#c99aff' }}>裂缝崩塌 {Math.ceil(snap.rift.t)}s</span>}
          </div>
          <div className="dots">
            {Array.from({ length: snap.roomCount }, (_, i) => (
              <i key={i} className={i < snap.roomIndex ? 'done' : i === snap.roomIndex ? 'now' : ''} />
            ))}
          </div>
          {snap.boss && (
            <div className="bossbar">
              <div className="boss-name">
                {snap.boss.name}
                {snap.boss.broken > 0 && <em> 虚弱</em>}
              </div>
              <div className="bar hp boss">
                <i style={{ width: `${(snap.boss.hp / snap.boss.max) * 100}%` }} />
              </div>
              <div className="bar brk">
                <i style={{ width: `${(snap.boss.broken > 0 ? 1 : snap.boss.brk / snap.boss.brkMax) * 100}%` }} />
              </div>
            </div>
          )}
          {snap.combo > 1 && (
            <div className="combo" style={{ transform: `scale(${1 + Math.min(0.35, snap.combo / 90)})` }}>
              <b>{snap.combo}</b>
              <span>连击</span>
            </div>
          )}
        </div>
        <div className="top-actions">
          {snap.buffT > 0 && (
            <div className="buff" title="潜能爆发">
              <PixIcon id="skill.buff" size={22} />
              <i>{snap.buffT.toFixed(0)}</i>
            </div>
          )}
          {snap.auras.map((aura) => (
            <div key={aura.id} className="buff" title={aura.name} style={{ borderColor: aura.color }}>
              <PixIcon id={`skill.${aura.id}`} size={22} />
              <i>{aura.t > 900 ? '∞' : aura.t.toFixed(0)}</i>
            </div>
          ))}
          {snap.passives.map((ps) => (
            <div key={ps.id} className="buff passive-chip" title={ps.label} style={{ borderColor: ps.color, color: ps.color }}>
              <span>{ps.id === 'sanhua' ? '✿'.repeat(ps.stacks) + '○'.repeat(Math.max(0, ps.max - ps.stacks)) : `${ps.label} ×${ps.stacks}`}</span>
            </div>
          ))}
          {snap.sa && <span className="tag-sa">霸体</span>}
          <button
            type="button"
            onClick={() => {
              audio.unlock()
              audio.ui()
              api.game?.togglePause()
            }}
          >
            暂停
          </button>
          {snap.debug && <span className="fps">{snap.fps} FPS</span>}
        </div>
      </header>

      {snap.notice && <div className="toast">{snap.notice}</div>}
      {snap.hint && !snap.notice && <div className="toast soft">{snap.hint}</div>}
      {snap.nearLoot && <div className="pickup-hint">按 G 拾取</div>}

      <footer className="skillbar">
        {snap.skills.map((s) => {
          const pct = s.max > 0 ? Math.min(1, s.cd / s.max) : 0
          const charging = snap.charge?.id === s.id
          return (
            <div key={s.id} className={`sk ${s.cd > 0 ? 'wait' : ''} ${charging ? 'charging' : ''}`}>
              <PixIcon id={`skill.${s.id}`} size={28} />
              <span className="key">{s.key}</span>
              {pct > 0 && <i className="mask" style={{ height: `${pct * 100}%` }} />}
              {s.cd > 0.05 && <b>{s.cd >= 10 ? s.cd.toFixed(0) : s.cd.toFixed(1)}</b>}
              {charging && <u style={{ width: `${snap.charge!.ratio * 100}%` }} />}
            </div>
          )
        })}
      </footer>
      <p className="hintline">
        {nen
          ? profile.settings.wasd
            ? '女气功师 · X 念气连打 · Z 龙虎拳 · 1 念印幻流破 · 2 狮子吼 · 3 念力环绕 · F 聚念气功波 · Q/空格 光之兵刃 · R 风之气息 · E 念帝旋天破'
            : '女气功师 · X 念气连打 · Z 龙虎拳 · A 念印幻流破 · S 狮子吼 · D 念力环绕 · F 聚念气功波 · Q/空格 光之兵刃 · W 风之气息 · E 念帝旋天破'
          : berserker
          ? profile.settings.wasd
            ? '狂战士 · X 血气连斩 · Z 崩山击 · 1 十字斩 · 2 嗜魂之手 · 3 怒气爆发 · F 血气之刃 · Q 狂暴之力 · R 嗜血 · E 死亡抗拒 · V 崩山裂地斩 · T 血魔极道：灭世 · 空格 暴走'
            : '狂战士 · X 血气连斩 · Z 崩山击 · A 十字斩 · S 嗜魂之手 · D 怒气爆发 · F 血气之刃 · Q 狂暴之力 · W 嗜血 · E 死亡抗拒 · V 崩山裂地斩 · T 血魔极道：灭世 · 空格 暴走'
          : priest
          ? profile.settings.wasd
            ? '女圣骑士 · X 十字架连击 · Z 圣洁之光 · 1 治愈祈祷 · 2 圣光守护 · 3 守护祝福 · F 神光十字 · Q 圣光烬盾 · R 胜利之矛 · E 圣光天启 · 4 光之复仇 · B 圣洁之翼 · V 惩戒圣枪 · T 天堂赞歌 · 空格 勇气祝福'
            : '女圣骑士 · X 十字架连击 · Z 圣洁之光 · A 治愈祈祷 · S 圣光守护 · D 守护祝福 · F 神光十字 · Q 圣光烬盾 · W 胜利之矛 · E 圣光天启 · R 光之复仇 · B 圣洁之翼 · V 惩戒圣枪 · T 天堂赞歌 · 空格 勇气祝福'
          : profile.settings.wasd
            ? '移动 WASD · 双击 A/D 冲刺 · X 攻击 · C 跳 · ↓+C 后跳 · Z 膝撞 · 1/2/3/4/F/Q/R/E 技能 · T 制胜·最终兵器 · 空格 潜能 · G 拾取'
            : '移动 方向键 · 双击 ←→ 冲刺 · X 攻击 · C 跳 · ↓+C 后跳 · Z 膝撞 · A/S/D/F/Q/W/E/R 技能 · T 制胜·最终兵器 · 空格 潜能 · G 拾取'}
      </p>
    </div>
  )
}
