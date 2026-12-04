import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../services/api'
import { translationApi } from '../services/translationApi'
import { loadVoices, findVoice, speechSupport } from '../services/speech'

const AppContext = createContext(null)
const SETTINGS_KEY = 'bhasha.settings'
const CACHE_KEY = 'bhasha.cache'

const defaultSettings = { allowUntested: false, preferredLanguage: 'en', secondLanguage: 'hi', grade: 6 }

function readJSON(key, fallback) {
  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem(key) || '{}') }
  } catch {
    return fallback
  }
}

export function AppProvider({ children }) {
  const [settings, setSettings] = useState(() => readJSON(SETTINGS_KEY, defaultSettings))
  const cached = readJSON(CACHE_KEY, { languages: null, catalogue: null })
  const [languages, setLanguages] = useState(cached.languages)
  const [catalogue, setCatalogue] = useState(cached.catalogue)
  const [health, setHealth] = useState(null) // Education service (Phase 2) health
  const [translationHealth, setTranslationHealth] = useState(null) // Translation service (Phase 1) health
  const [services, setServices] = useState({ translation: 'checking', education: 'checking' })
  const [bootError, setBootError] = useState(null)
  const [online, setOnline] = useState(navigator.onLine)
  const [voicesReady, setVoicesReady] = useState(false)

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  }, [settings])

  // The two backends are checked separately: one being down never hides the other.
  const refresh = useCallback(async () => {
    const [caps, th, eh, cat, eduLangs] = await Promise.allSettled([
      translationApi.capabilities(), translationApi.health(), api.health(), api.catalogue(), api.languages(),
    ])
    const tUp = th.status === 'fulfilled'
    const eUp = eh.status === 'fulfilled'
    setServices({ translation: tUp ? 'up' : 'down', education: eUp ? 'up' : 'down' })
    setTranslationHealth(tUp ? th.value : null)
    setHealth(eUp ? eh.value : null)
    // Language capabilities belong to the Translation service; the Education service has a copy of the same
    // registry for its language pickers, used when the Translation service is down.
    const langs = caps.status === 'fulfilled' ? caps.value : eduLangs.status === 'fulfilled' ? eduLangs.value : null
    if (langs) setLanguages(langs)
    if (cat.status === 'fulfilled') setCatalogue(cat.value)
    if (langs || cat.status === 'fulfilled') {
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        languages: langs || cached.languages, catalogue: cat.status === 'fulfilled' ? cat.value : cached.catalogue,
      }))
    }
    setBootError(!tUp && !eUp ? 'Neither backend is reachable. Start the Translation (port 8001) and Education (port 8002) services.' : null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Re-check every minute while the tab is visible (not more often: the checks are cheap but not free).
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') refresh() }, 60000)
    return () => clearInterval(t)
  }, [refresh])

  useEffect(() => {
    refresh()
    loadVoices().then(() => setVoicesReady(true))
    const on = () => {
      setOnline(true)
      refresh()
    }
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [refresh])

  const langList = languages?.languages || []
  const getLang = useCallback((code) => langList.find((l) => l.code === code), [langList])

  // A capability is usable if verified/experimental, or not_tested when the user opted in.
  const canUse = useCallback(
    (code, capability) => {
      const st = getLang(code)?.capabilities?.[capability]
      if (st === 'verified' || st === 'experimental') return true
      return st === 'not_tested' && settings.allowUntested
    },
    [getLang, settings.allowUntested],
  )

  // Runtime check: is a speech voice installed on THIS device for the language?
  const ttsAvailable = useCallback(
    (code) => speechSupport.synthesis && voicesReady && !!findVoice(getLang(code)?.bcp47),
    [getLang, voicesReady],
  )

  const value = useMemo(
    () => ({
      settings,
      updateSettings: (patch) => setSettings((s) => ({ ...s, ...patch })),
      languages: langList,
      capabilityDefinitions: languages?.capability_definitions || {},
      catalogue,
      health,
      translationHealth,
      services,
      // Education AI features (lessons, quizzes, assistant, summariser) need the Education service and its AI key.
      aiReady: services.education === 'up' && !!health?.ai?.configured && online,
      // Translation needs the Translation service and its AI key.
      translationReady: services.translation === 'up' && !!translationHealth?.ai?.configured && online,
      bootError,
      online,
      refresh,
      getLang,
      canUse,
      ttsAvailable,
      voicesReady,
    }),
    [settings, langList, languages, catalogue, health, translationHealth, services, online, bootError, refresh, getLang, canUse, ttsAvailable, voicesReady],
  )
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export const useApp = () => useContext(AppContext)
