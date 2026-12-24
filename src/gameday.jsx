import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Infinite Gridiron: Mayhem '97 — same game, explosions and drive modifiers on.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App variant="mayhem3d" />
  </StrictMode>,
)
