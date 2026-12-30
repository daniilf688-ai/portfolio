import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import App from './App'
import { StoreProvider } from './store/useStore'
import { AuthProvider } from './store/AuthContext'
import './styles.css'

const isNative = Capacitor.isNativePlatform()

const router = isNative
  ? <HashRouter><App /></HashRouter>
  : <BrowserRouter basename={import.meta.env.BASE_URL}><App /></BrowserRouter>

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthProvider>
      <StoreProvider>
        {router}
      </StoreProvider>
    </AuthProvider>
  </React.StrictMode>,
)
