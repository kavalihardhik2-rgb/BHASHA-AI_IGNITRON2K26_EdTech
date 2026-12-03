import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../services/api'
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
  const [health, setHealth] = useState(null)
  const [bootError, setBootError] = useState(null)
  const [online, setOnline] = useState(navigator.onLine)
  const [voicesReady, setVoicesReady] = useState(false)

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  }, [settings])

  const refresh = useCallback(async () => {
    try {
      const [l, c, h] = await Promise.all([api.languages(), api.catalogue(), api.health()])
      setLanguages(l)
      setCatalogue(c)
      setHealth(h)
      setBootError(null)
      localStorage.setItem(CACHE_KEY, JSON.stringify({ languages: l, catalogue: c }))
    } catch (e) {
      setBootError(e.message)
    }
  }, [])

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
      aiReady: !!health?.ai?.configured && online,
      bootError,
      online,
      refresh,
      getLang,
      canUse,
      ttsAvailable,
      voicesReady,
    }),
    [settings, langList, languages, catalogue, health, online, bootError, refresh, getLang, canUse, ttsAvailable, voicesReady],
  )
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export const useApp = () => useContext(AppContext)
