import { useEffect, useRef, useState } from 'react'
import { api } from './game/engine/api'
import { profile } from './game/profile'
import { Game, type GameSnap } from './game/engine/game'
import { DeadScreen, PauseMenu, RewardCard } from './ui/Overlay'
import { Hud } from './ui/Hud'
import { Town } from './ui/Town'

type Tab = 'gear' | 'skill' | 'forge' | 'craft' | 'merchant' | 'dungeon' | 'settings'

function readTab(): Tab {
  const tab = new URLSearchParams(location.search).get('tab')
  if (tab === 'skill' || tab === 'forge' || tab === 'craft' || tab === 'merchant' || tab === 'dungeon' || tab === 'settings' || tab === 'gear') return tab
  return 'gear'
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gameRef = useRef<Game | null>(null)
  const [scale, setScale] = useState(1)
  const [tick, setTick] = useState(0)
  const [phase, setPhase] = useState<GameSnap['phase']>('town')

  useEffect(() => {
    const fit = () => {
      // Fill the whole window (letterboxed only by aspect ratio), no integer cap.
      setScale(Math.max(0.45, Math.min(window.innerWidth / 960, window.innerHeight / 540)))
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const game = new Game(canvas, () => {
      setPhase(game.phase)
      setTick((n) => (n + 1) % 100000)
    })
    gameRef.current = game
    api.game = game
    game.start()
    const q = new URLSearchParams(location.search)
    const job = q.get('class')
    if (job === 'priest' || job === 'launcher' || job === 'berserker' || job === 'nen') profile.setClass(job)
    const boot = q.get('boot')
    if (boot === 'forest') game.enterDungeon('forest', q.get('diff') === 'hard' ? 'hard' : 'normal')
    if (boot === 'factory') game.enterDungeon('factory', 'abyss')
    if (boot === 'frost') game.enterDungeon('frost', q.get('diff') === 'abyss' ? 'abyss' : 'hard')
    if (boot === 'ember') game.enterDungeon('ember', q.get('diff') === 'abyss' ? 'abyss' : 'hard')
    if (boot === 'anton') game.enterDungeon('anton', q.get('diff') === 'abyss' ? 'abyss' : 'hard')
    return () => {
      game.stop()
      if (api.game === game) api.game = null
    }
  }, [])

  const snap = gameRef.current && tick >= 0 ? gameRef.current.getSnap() : null
  const shown = snap?.phase ?? phase

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen()
  }
  return (
    <div className="stage" style={{ width: 960 * scale, height: 540 * scale }} onDoubleClick={toggleFullscreen}>
      <button className="fs-btn" onClick={toggleFullscreen} title="全屏 / 退出全屏（也可双击画面）">⛶ 全屏</button>
      <div className="frame" style={{ transform: `scale(${scale})` }}>
        <canvas ref={canvasRef} className={shown === 'town' ? 'game-canvas hide' : 'game-canvas'} />
        {shown === 'town' && <Town initialTab={readTab()} />}
        {shown !== 'town' && snap && <Hud snap={snap} />}
        {shown === 'reward' && snap?.reward && <RewardCard reward={snap.reward} />}
        {shown === 'dead' && <DeadScreen />}
        {snap?.paused && shown === 'dungeon' && <PauseMenu />}
        {snap?.error && <div className="error-banner">{snap.error}</div>}
      </div>
    </div>
  )
}
