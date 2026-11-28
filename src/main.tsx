import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './design/fonts'
import './design/tokens.css'
import i18n from 'i18next'
import './i18n'
import { type Lang } from './i18n'
import { indexedDbStorage } from './store/persistence'
import { createProjectStore } from './store/projectStore'

const root = document.getElementById('root')
if (!root) throw new Error('Falta el elemento #root')

const channel = 'BroadcastChannel' in window ? new BroadcastChannel('crivell') : undefined
const store = createProjectStore(indexedDbStorage(), channel)
void store.getState().load(i18n.language as Lang)

const save = () => void store.getState().flush()
window.addEventListener('pagehide', save)
window.addEventListener('beforeunload', (event) => {
  if (store.getState().unsaved()) event.preventDefault()
})
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') save()
})

createRoot(root).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
)
