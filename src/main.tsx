import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { applyAppearance, readAppearance } from './settings/appearance.ts'
import '@fontsource-variable/noto-sans-kannada/wght.css'
import '@fontsource-variable/noto-sans-devanagari/wght.css'
import './styles/themes.css'
import './styles/style.css'
import './mobile/mobile.css'
import './styles/print.css'

const container = document.getElementById('root')
if (!container) throw new Error('Missing Kundali Kit root element')
const appearance = readAppearance()
applyAppearance(appearance)
createRoot(container).render(<App appearance={appearance} />)
