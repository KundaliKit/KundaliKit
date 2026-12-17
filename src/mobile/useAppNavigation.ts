import { useEffect, useState, type MouseEvent } from 'react'

const previousHashKey = 'kundaliPreviousHash'

function rememberPrevious(hash: string | null) {
  const state = history.state
  if (!Object.hasOwn(state ?? {}, previousHashKey)) {
    history.replaceState({ ...state, [previousHashKey]: hash }, '')
  }
}

export function useAppNavigation() {
  const [pageHash, setPageHash] = useState(() => location.hash)

  function showCurrentPage() {
    setPageHash(location.hash)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  useEffect(() => {
    rememberPrevious(null)
    function navigate(event: HashChangeEvent) {
      rememberPrevious(new URL(event.oldURL).hash)
      showCurrentPage()
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])

  function goBack(href: string) {
    const previous: string | null | undefined = history.state?.[previousHashKey]
    if (typeof previous === 'string' && (previous || '#home') === href) {
      history.back()
    } else {
      history.replaceState(history.state, '', href)
      showCurrentPage()
    }
  }

  function interceptBack(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    goBack(event.currentTarget.hash)
  }

  return { pageHash, goBack, interceptBack }
}
