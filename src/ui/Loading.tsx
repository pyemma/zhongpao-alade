import { useEffect, useState } from 'react'

const TIPS = [
  '龙虎拳、光之兵刃、风之气息、念力环绕都是持续性技能，再按一次关闭。',
  '跳跃可以躲开地面红圈，上下移动可以躲开弹道。',
  '套装只对对应职业生效，城镇左侧只显示当前职业的套装。',
  '聚念气功波蓄力越久伤害越高，蓄力时有霸体。',
  '双击画面或点右上角按钮可以全屏。',
]

export function Loading({ done }: { done: Promise<unknown> }) {
  const [pct, setPct] = useState(0)
  const [tip] = useState(() => TIPS[Math.floor(Math.random() * TIPS.length)])

  useEffect(() => {
    let finished = false
    const timer = window.setInterval(() => {
      setPct((p) => (finished ? 100 : Math.min(92, p + Math.random() * 9 + 2)))
    }, 140)
    void done.finally(() => {
      finished = true
      setPct(100)
    })
    return () => window.clearInterval(timer)
  }, [done])

  return (
    <div className="loading">
      <div className="loading-title">重炮阿拉德</div>
      <div className="loading-sub">ZHONGPAO · ALADE</div>
      <div className="loading-bar">
        <i style={{ width: `${pct}%` }} />
      </div>
      <div className="loading-pct">{Math.floor(pct)}%</div>
      <div className="loading-tip">小贴士：{tip}</div>
    </div>
  )
}
