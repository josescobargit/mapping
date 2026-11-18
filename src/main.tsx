import React from 'react'
import ReactDOM from 'react-dom/client'
import './styles.css'

if (import.meta.env.MODE === 'pilot-cloud') document.documentElement.dataset.cloudPilot = 'true'
const root = ReactDOM.createRoot(document.getElementById('root')!)
// Modo elegido al iniciar/compilar; ningún fallback de Auth a datos demo.
if (import.meta.env.MODE === 'commercial-preview') {
  void import('./features/commercial/CommercialPreview').then(({ CommercialPreview }) => root.render(<React.StrictMode><CommercialPreview /></React.StrictMode>))
} else if (import.meta.env.MODE === 'pilot-cloud' || import.meta.env.MODE === 'pilot-lab' || import.meta.env.MODE === 'commercial-office-lab' || import.meta.env.MODE === 'commercial-lab' || import.meta.env.MODE === 'operational' || import.meta.env.MODE === 'supabase' || import.meta.env.MODE === 'mobile-trial' || import.meta.env.MODE === 'functional-trial') {
  void import('./features/auth/AuthenticatedApp').then(({ AuthenticatedApp }) => {
    root.render(<React.StrictMode><AuthenticatedApp /></React.StrictMode>)
  }).catch(() => root.render(<main className="entry"><h1>Acceso local no disponible</h1><p>Revisa la configuración y vuelve a cargar. La demostración funciona por separado.</p></main>))
} else {
  void import('./app/App').then(({ App }) => root.render(<React.StrictMode><App /></React.StrictMode>))
}
