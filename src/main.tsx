import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

const root = document.getElementById('root')
if (!root) throw new Error('Vesper needs a root element to render.')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if (
  'serviceWorker' in navigator &&
  window.location.protocol !== 'chrome-extension:' &&
  import.meta.env.PROD
) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  })
}
