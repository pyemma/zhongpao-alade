import { createRoot } from 'react-dom/client'
import { App } from './App'
import { Loading } from './ui/Loading'
import { applyAssetOverrides } from './game/assets/overrides'
import './index.css'

const root = document.getElementById('root')
if (!root) throw new Error('缺少根节点')

const reactRoot = createRoot(root)
const loading = applyAssetOverrides(null)
reactRoot.render(<Loading done={loading} />)
void loading.finally(() => {
  // Let the bar visibly reach 100% before swapping to the game.
  window.setTimeout(() => reactRoot.render(<App />), 350)
})
