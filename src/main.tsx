import { createRoot } from 'react-dom/client'
import { App } from './App'
import { applyAssetOverrides } from './game/assets/overrides'
import './index.css'

const root = document.getElementById('root')
if (!root) throw new Error('缺少根节点')

void applyAssetOverrides(null).finally(() => {
  createRoot(root).render(<App />)
})
