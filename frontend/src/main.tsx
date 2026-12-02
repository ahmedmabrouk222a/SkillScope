import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { UserStackProvider } from './context/UserStackContext.tsx'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <UserStackProvider>
      <App />
    </UserStackProvider>
  </StrictMode>,
)
