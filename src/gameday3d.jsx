import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Infinite Gridiron: Mayhem '97 3D — Mayhem rules on the low-poly polygon field.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App variant="mayhem3d" />
  </StrictMode>,
)
