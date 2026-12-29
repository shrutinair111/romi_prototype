import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import '@fontsource-variable/nunito'
import '@fontsource-variable/dm-sans'
import '@fontsource/pacifico/latin-400.css'
import App from './App.jsx'
import './index.css'
import './components.css'

// HashRouter so every screen works on GitHub Pages (no server rewrites needed).
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
