import { useEffect, useState } from 'react'
import type { AppAvailability } from '../shared/appUpdates.ts'
import type { MessageCopy } from '../shared/language.ts'
import { isAppleMobile, isInstalled, standaloneMode } from './platform.ts'

interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export default function InstallApp({ copy, offline }: { copy: MessageCopy; offline: AppAvailability['offline'] }) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null)
  const [installed, setInstalled] = useState(isInstalled)

  useEffect(() => {
    const mode = window.matchMedia(standaloneMode)
    const onPrompt = (event: Event) => {
      event.preventDefault()
      setPrompt(event as InstallPrompt)
    }
    const onInstalled = () => {
      setPrompt(null)
      setInstalled(true)
    }
    const onModeChange = () => setInstalled(isInstalled())
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    mode.addEventListener('change', onModeChange)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
      mode.removeEventListener('change', onModeChange)
    }
  }, [])

  async function install() {
    if (!prompt) return
    setPrompt(null)
    try {
      if ((await prompt.prompt()).outcome === 'accepted') setInstalled(true)
    } catch {
      // The browser menu remains available if the prompt expires.
    }
  }

  const label = installed ? copy.offlineAccess : copy.installApp
  const showAppleInstructions = !installed && isAppleMobile()
  const status = offline === 'ready' ? copy.offlineReady
    : offline === 'preparing' ? copy.offlinePreparing : copy.offlineUnavailable

  return <>
    <button className="button install-trigger" type="button" popoverTarget="install-options" aria-label={label} title={label}>
      <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
      </svg>
    </button>
    <div id="install-options" className="appearance-panel install-panel" popover="auto">
      <h2>{label}</h2>
      {showAppleInstructions ? <p>{copy.installApple}</p> : <p role="status">{status}</p>}
      {!showAppleInstructions && !installed && offline === 'ready' && (prompt
        ? <button className="button" type="button" onClick={() => void install()}>{copy.installApp}</button>
        : <p>{copy.installBrowser}</p>)}
    </div>
  </>
}
