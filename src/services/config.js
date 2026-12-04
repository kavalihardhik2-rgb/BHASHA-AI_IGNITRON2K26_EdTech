// Where the two backends live. Set them in frontend/.env (see .env.example); components never hard-code ports.
//   VITE_TRANSLATION_API_BASE_URL  Phase 1, Translation backend (default: this host, port 8001)
//   VITE_EDUCATION_API_BASE_URL    Phase 2, Educational AI backend (default: same origin when the Education service
//                                  serves the built app, otherwise this host, port 8002)
const env = import.meta.env || {}
const here = typeof window !== 'undefined' ? window.location : { protocol: 'http:', hostname: 'localhost', port: '' }
const hostOn = (port) => `${here.protocol}//${here.hostname}:${port}`
const clean = (v) => (v || '').trim().replace(/\/+$/, '')

export const TRANSLATION_API_BASE_URL = clean(env.VITE_TRANSLATION_API_BASE_URL) || hostOn(8001)
export const EDUCATION_API_BASE_URL =
  clean(env.VITE_EDUCATION_API_BASE_URL) || (here.port === '8002' ? '' : hostOn(8002))
