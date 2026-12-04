// Phase 1: Translation backend.
import { TRANSLATION_API_BASE_URL } from './config'
import { createClient } from './httpClient'

const c = createClient({
  baseUrl: TRANSLATION_API_BASE_URL,
  service: 'translation',
  downMessage: 'The translation service is not reachable. Translation is unavailable right now; everything else still works.',
})

export const translationApi = {
  baseUrl: TRANSLATION_API_BASE_URL,
  health: (probe = false) => c.get(`/health${probe ? '?probe=true' : ''}`),
  capabilities: () => c.get('/capabilities'),
  translate: (body) => c.post('/translate', body),
  detect: (text) => c.post('/detect-language', { text }),
  validate: (body) => c.post('/translate/validate', body),
  feedback: (body) => c.post('/feedback', body),
  glossary: (params = {}) => c.get(`/glossary?${new URLSearchParams(params)}`),
}
