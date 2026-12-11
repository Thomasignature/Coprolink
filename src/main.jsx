import React from 'react'
import { createRoot } from 'react-dom/client'
import App, { ErrorBoundary } from './app.jsx'
import '@fontsource/dm-sans/400.css'
import '@fontsource/dm-sans/500.css'
import '@fontsource/dm-sans/600.css'
import '@fontsource/dm-sans/700.css'
import '@fontsource/fraunces/600.css'
import './styles.css'

createRoot(document.getElementById('root')).render(<ErrorBoundary><App /></ErrorBoundary>)

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('/sw.js').catch(() => {})
}
