import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { AppProvider } from './state/store'

// スマホで2本指の拡大（ピンチ）を止める（iOS は viewport の指定だけでは止まらない）
const stop = (e: Event) => e.preventDefault()
document.addEventListener('gesturestart', stop)
document.addEventListener('gesturechange', stop)
document.addEventListener('touchmove', (e) => e.touches.length > 1 && e.preventDefault(), { passive: false })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProvider>
      <App />
    </AppProvider>
  </StrictMode>,
)
