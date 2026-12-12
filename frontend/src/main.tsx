import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { HealthProvider } from './context/HealthContext'
import { SessionProvider } from './context/SessionContext'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <HealthProvider>
        <SessionProvider>
          <App />
        </SessionProvider>
      </HealthProvider>
    </BrowserRouter>
  </StrictMode>,
)
