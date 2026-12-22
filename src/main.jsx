import './index.css'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'

// After a new deploy, a tab still running the old build asks for page chunks that no longer
// exist. Reload once to pick up the new build; the timestamp stops a reload loop.
window.addEventListener('vite:preloadError', (event) => {
  const KEY = 'gridpulse-chunk-reload'
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY)) < 30_000) return
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch { return }
  event.preventDefault()
  window.location.reload()
})

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
