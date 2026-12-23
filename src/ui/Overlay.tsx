import { useEffect, useState } from 'react'
import { audio } from '../game/audio/Synth'
import { api } from '../game/engine/api'
import type { RewardInfo } from '../game/engine/game'
import { profile } from '../game/profile'
import { RARITY_COLOR, RARITY_LABEL } from '../game/types'
import { displayName } from '../game/data/items'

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
  const [flipped, setFlipped] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setFlipped(true), 420)
    return () => window.clearTimeout(id)
  }, [])
  return (
    <div className="overlay">
      <button type="button" className={`flip ${flipped ? 'on' : ''}`} onClick={() => setFlipped(true)}>
        <div className="face back">
          <span>通关结算</span>
          <strong>点击翻开</strong>
        </div>
        <div className="face front">
          <p className="eyebrow">
            {reward.dungeonName} · {reward.diffName}
          </p>
          <div className="rank" style={{ color: RANK_COLOR[reward.rank] ?? '#fff' }}>
            {reward.rank}
          </div>
          <ul className="result">
            <li>用时 {clock(reward.time)}</li>
            <li>最高连击 {reward.maxCombo}</li>
            <li>击破 {reward.kills}</li>
            <li>战斗金币 {reward.gold}</li>
            <li>通关金币 {reward.bonusGold}</li>
            <li>经验 +{reward.exp}</li>
          </ul>
          {reward.leveled && <p className="levelup">等级提升</p>}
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
        </div>
      </button>
      <div className="overlay-actions">
        <button
          type="button"
          className="primary"
          onClick={() => {
            audio.ui()
            api.game?.returnTown()
          }}
        >
          返回城镇
        </button>
        <button
          type="button"
          onClick={() => {
            audio.unlock()
            audio.ui()
            api.game?.retry()
          }}
        >
          再次挑战
        </button>
      </div>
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
