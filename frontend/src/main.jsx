import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

if ('launchQueue' in window) {
  window.launchQueue.setConsumer(async (launchParams) => {
    const fileHandle = launchParams.files?.[0]
    if (!fileHandle) return
    const file = await fileHandle.getFile()
    window.dispatchEvent(new CustomEvent('contrilab:clab-file', { detail: file }))
  })
}
