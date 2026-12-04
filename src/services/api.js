// Education backend (Phase 2) client, plus the translation calls re-exported from translationApi so existing pages keep
// one import. Translation always goes to the Translation backend (Phase 1); nothing here combines the two services.
import { EDUCATION_API_BASE_URL } from './config'
import { ApiError, createClient } from './httpClient'
import { translationApi } from './translationApi'

export { ApiError }

const edu = createClient({
  baseUrl: EDUCATION_API_BASE_URL,
  prefix: '/api',
  service: 'education',
  downMessage: 'The learning service is not reachable. Lessons, quizzes, STEM Lab and 3D need it; translation may still work.',
})
const request = (path, options) => edu.request(path, options)
const post = edu.post
const del = edu.del

export const educationApi = { baseUrl: EDUCATION_API_BASE_URL }

export const api = {
  health: (probe = false) => request(`/health${probe ? '?probe=true' : ''}`),
  capabilities: () => request('/capabilities'),
  languages: () => request('/languages'),
  catalogue: () => request('/catalogue'),
  // Phase 1 (Translation backend)
  translate: (body) => translationApi.translate(body),
  translationFeedback: (body) => translationApi.feedback(body),
  generateLesson: (body) => post('/lessons/generate', body),
  refineLesson: (body) => post('/lessons/refine', body),
  translateLesson: (body) => post('/lessons/translate', body),
  translateContent: (body) => post('/content/translate', body),
  generateWorksheet: (body) => post('/worksheets/generate', body),
  generateQuiz: (body) => post('/quizzes/generate', body),
  generateFlashcards: (body) => post('/flashcards/generate', body),
  chat: (body) => post('/assistant/chat', body),
  summarizeText: (body) => post('/summarize/text', body),
  summarizeDocument: (file, fields) => {
    const fd = new FormData()
    fd.append('file', file)
    Object.entries(fields).forEach(([k, v]) => fd.append(k, String(v)))
    return request('/summarize/document', { method: 'POST', body: fd })
  },
  models3d: () => request('/models3d'),
  startChallenge: (id, body) => post(`/models3d/${encodeURIComponent(id)}/challenges`, body),
  checkChallenge: (id, body) => post(`/models3d/${encodeURIComponent(id)}/challenges/check`, body),
  model3d: (id) => request(`/models3d/${encodeURIComponent(id)}`),
  search3d: (q) => request(`/models3d/search?q=${encodeURIComponent(q)}`),
  solid3d: (shape, dims) => request(`/models3d/solids/${shape}?${new URLSearchParams(dims)}`),
  translate3d: (id, body) => post(`/models3d/${encodeURIComponent(id)}/translate`, body),
  // STEM Lab (no AI: fixed formulas, simulations and a built-in question bank)
  stemCatalogue: () => request('/stem/catalogue'),
  stemTopic: (id) => request(`/stem/topics/${encodeURIComponent(id)}`),
  stemQuestions: (params) => request(`/stem/questions?${new URLSearchParams(params)}`),
  stemCheck: (question, response) => post('/stem/questions/check', { question, response }),
  sims: () => request('/stem/sims'),
  runSim: (id, params) => post(`/stem/sims/${encodeURIComponent(id)}/run`, { params }),
  formulas: () => request('/stem/formulas'),
  solveFormula: (body) => post('/stem/formulas/solve', body),
  balance: (equation) => post('/stem/chem/balance', { equation }),
  elements: () => request('/stem/elements'),
  village: () => request('/stem/village'),
  villageCalc: (topic, values) => post('/stem/village/calculate', { topic, values }),
  // Accounts
  me: () => request('/auth/me'),
  register: (body) => post('/auth/register', body),
  login: (body) => post('/auth/login', body),
  logout: () => post('/auth/logout'),
  changePassword: (body) => post('/auth/password', body),
  deleteAccount: (password) => post('/auth/delete', { password }),
  classes: () => request('/classes'),
  createClass: (name) => post('/classes', { name }),
  deleteClass: (id) => del(`/classes/${id}`),
  newClassCode: (id) => post(`/classes/${id}/code`),
  joinClass: (code) => post('/classes/join', { code }),
  leaveClass: () => post('/classes/leave'),
  myClass: () => request('/me/class'),
  addProgress: (body) => post('/progress', body),
  progress: () => request('/progress'),
  exportDocx: async (title, markdown) => {
    const blob = await post('/export/docx', { title, markdown })
    downloadBlob(blob, `${title.replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 60) || 'bhasha_ai'}.docx`)
  },
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function downloadText(text, filename, type = 'text/markdown') {
  downloadBlob(new Blob([text], { type: `${type};charset=utf-8` }), filename)
}
