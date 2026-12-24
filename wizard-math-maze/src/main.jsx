import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { stopGhostTaps } from './ui/ghostTap.js'

stopGhostTaps()

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
