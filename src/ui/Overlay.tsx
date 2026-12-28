import { audio } from '../game/audio/Synth'
import { api } from '../game/engine/api'
import type { RewardInfo } from '../game/engine/game'
import { profile } from '../game/profile'
import { RARITY_COLOR, RARITY_LABEL } from '../game/types'
import { displayName } from '../game/data/items'
import {
  CURRENCY_COLOR,
  CURRENCY_LABEL,
  formatWallet,
  type CurrencyKey,
} from '../game/data/farming'
import { PixIcon } from './pix'

const RANK_COLOR: Record<string, string> = {
  C: '#c8c8c8',
  B: '#ffffff',
  A: '#6eb5ff',
  S: '#c58bff',
  SS: '#ff79d2',
  SSS: '#ffb13b',
}

function clock(t: number): string {
  const s = Math.max(0, Math.floor(t))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function RewardCard({ reward }: { reward: RewardInfo }) {
  const materialRows = (Object.keys(reward.materials) as CurrencyKey[]).filter((key) => reward.materials[key] !== 0)
  const unclaimed = reward.flipCards.length > 0 && !reward.claimedFlipId
  return (
    <div className="overlay reward-overlay">
      <section className="reward-panel">
        <div className="reward-scroll">
          <header className="reward-head">
            <div>
              <p className="eyebrow">
                {reward.dungeonName} · {reward.diffName}
              </p>
              <h2>通关结算</h2>
              <p className="meta">
                用时 {clock(reward.time)} · 最高连击 {reward.maxCombo} · 击破 {reward.kills} · 经验 +{reward.exp}
                {reward.leveled ? ' · 等级提升' : ''}
                {reward.ticketSpent ? ` · 门票消耗 ${reward.ticketSpent} 张` : ''}
                {reward.guaranteedRift ? ' · 保证裂缝已生效' : ''}
              </p>
            </div>
            <div className="rank" style={{ color: RANK_COLOR[reward.rank] ?? '#fff' }}>
              {reward.rank}
            </div>
          </header>

          <section className="reward-section">
            <h3>本局材料净变化</h3>
            {materialRows.length ? (
              <div className="material-diff">
                {materialRows.map((key) => (
                  <span key={key} style={{ color: CURRENCY_COLOR[key] }}>
                    {CURRENCY_LABEL[key]} {reward.materials[key] > 0 ? '+' : ''}{reward.materials[key]}
                  </span>
                ))}
              </div>
            ) : (
              <p className="meta">本局没有材料净变化。</p>
            )}
            <p className="meta">入场快照差分：含击杀/裂缝/通关包/自动分解/翻牌，门票为净变化。</p>
          </section>

          {reward.targetProgress && (
            <section className="reward-section target-reward">
              <PixIcon id={`item.${reward.targetProgress.target.icon}`} size={38} />
              <div>
                <h3>目标进度：{reward.targetProgress.target.name}</h3>
                <p>
                  {Math.floor(reward.targetProgress.before * 100)}% → {Math.floor(reward.targetProgress.after * 100)}%
                  {reward.targetProgress.after >= 1 ? ' · 材料已齐，可制造/兑换' : ''}
                </p>
                <div className="target-progress"><i style={{ width: `${Math.min(100, reward.targetProgress.after * 100)}%` }} /></div>
              </div>
            </section>
          )}

          {reward.items.length > 0 && (
            <section className="reward-section">
              <h3>通关装备</h3>
              <div className="loot-row">
                {reward.items.map((item) => (
                  <div key={item.uid} className="loot-chip" style={{ color: RARITY_COLOR[item.rarity] }}>
                    <b>{displayName(item)}</b>
                    <span>
                      {RARITY_LABEL[item.rarity]}
                      {item.special ? ' · 特殊词条' : ''}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {reward.flipCards.length > 0 ? (
            <section className="reward-section">
              <h3>通关翻牌 · 三选一{reward.claimedFlipId ? '（已领取）' : ''}</h3>
              <div className="flip-cards">
                {reward.flipCards.map((card) => {
                  const claimed = reward.claimedFlipId === card.id
                  const disabled = !!reward.claimedFlipId
                  return (
                    <button
                      key={card.id}
                      type="button"
                      className={claimed ? 'flip-card claimed' : 'flip-card'}
                      disabled={disabled}
                      onClick={() => {
                        audio.unlock()
                        audio.ui()
                        api.game?.claimFlipCard(card.id)
                      }}
                    >
                      <b>{card.title}</b>
                      <span>{formatWallet(card.wallet, { signed: true })}</span>
                      {card.coreChance > 0 && <em>另有 {Math.round(card.coreChance * 100)}% 概率获得无限核心 +1</em>}
                      <strong>{claimed ? '已领取' : disabled ? '未选择' : '选这张'}</strong>
                    </button>
                  )
                })}
              </div>
              {unclaimed && <p className="meta flip-warning">翻牌只能领取一次；直接返回城镇或再次挑战将放弃本次翻牌。</p>}
            </section>
          ) : (
            <p className="meta">安图恩保持稀缺性：不翻牌、不产出深渊门票，魔能石只能在攻坚战内获得。</p>
          )}
        </div>
        <div className="overlay-actions reward-actions">
          <button
            type="button"
            className="primary"
            onClick={() => {
              audio.ui()
              api.game?.returnTown()
            }}
          >
            {unclaimed ? '放弃翻牌并返回城镇' : '返回城镇'}
          </button>
          <button
            type="button"
            onClick={() => {
              audio.unlock()
              audio.ui()
              api.game?.retry()
            }}
          >
            {unclaimed ? '放弃翻牌并再次挑战' : '再次挑战'}
          </button>
        </div>
      </section>
    </div>
  )
}

export function DeadScreen() {
  return (
    <div className="overlay dim">
      <div className="modal">
        <h2>你已力竭</h2>
        <p>本次通关经验不会结算。已经入包的金币和装备会保留。</p>
        <label className="slider">
          背景音乐
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={profile.settings.musicVolume}
            onChange={(e) => {
              profile.settings = { ...profile.settings, musicVolume: Number(e.target.value), musicMuted: false }
              profile.touch()
            }}
          />
        </label>
        <div className="overlay-actions">
          <button
            type="button"
            className="primary"
            onClick={() => {
              audio.ui()
              api.game?.retry()
            }}
          >
            再次挑战
          </button>
          <button
            type="button"
            onClick={() => {
              audio.ui()
              api.game?.returnTown()
            }}
          >
            返回城镇
          </button>
        </div>
      </div>
    </div>
  )
}

export function PauseMenu() {
  const rev = profile.rev
  void rev
  return (
    <div className="overlay dim">
      <div className="modal">
        <h2>暂停</h2>
        <label className="slider">
          音量
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={profile.settings.volume}
            onChange={(e) => {
              profile.settings = { ...profile.settings, volume: Number(e.target.value), muted: false }
              profile.touch()
            }}
          />
        </label>
        <div className="overlay-actions">
          <button
            type="button"
            className="primary"
            onClick={() => {
              audio.ui()
              api.game?.togglePause()
            }}
          >
            继续
          </button>
          <button
            type="button"
            onClick={() => {
              audio.ui()
              api.game?.returnTown()
            }}
          >
            返回城镇
          </button>
        </div>
      </div>
    </div>
  )
}
