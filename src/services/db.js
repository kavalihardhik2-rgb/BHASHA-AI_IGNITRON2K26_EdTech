// Saved learning materials, quiz results and translation feedback, stored on this device in IndexedDB.
// Nothing here is sent to a server. Data stays available offline.

const DB_NAME = 'bhasha-ai'
const DB_VERSION = 1
let dbPromise = null

function open() {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('This browser does not support offline storage (IndexedDB).'))
      return
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('materials')) {
        const s = db.createObjectStore('materials', { keyPath: 'id' })
        s.createIndex('type', 'type')
        s.createIndex('createdAt', 'createdAt')
      }
      if (!db.objectStoreNames.contains('quizResults')) {
        const s = db.createObjectStore('quizResults', { keyPath: 'id' })
        s.createIndex('topicKey', 'topicKey')
      }
      if (!db.objectStoreNames.contains('feedback')) db.createObjectStore('feedback', { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

function tx(store, mode, fn) {
  return open().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(store, mode)
        const s = t.objectStore(store)
        const out = fn(s)
        t.oncomplete = () => resolve(out?.result ?? out)
        t.onerror = () => reject(t.error)
        t.onabort = () => reject(t.error || new Error('Storage is full or blocked.'))
      }),
  )
}

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)

function getAll(store) {
  return open().then(
    (db) =>
      new Promise((resolve, reject) => {
        const req = db.transaction(store).objectStore(store).getAll()
        req.onsuccess = () => resolve(req.result || [])
        req.onerror = () => reject(req.error)
      }),
  )
}

export const db = {
  // type: lesson | worksheet | quiz | flashcards | summary | translation | answer
  async saveMaterial({ id, type, title, subject = '', topic = '', grade = null, language = '', data }) {
    const record = { id: id || uid(), type, title: title || 'Untitled', subject, topic, grade, language, data,
      createdAt: Date.now(), updatedAt: Date.now() }
    await tx('materials', 'readwrite', (s) => s.put(record))
    return record
  },
  async updateMaterial(record) {
    const next = { ...record, updatedAt: Date.now() }
    await tx('materials', 'readwrite', (s) => s.put(next))
    return next
  },
  async listMaterials() {
    const all = await getAll('materials')
    return all.sort((a, b) => b.updatedAt - a.updatedAt)
  },
  getMaterial(id) {
    return open().then(
      (d) =>
        new Promise((resolve, reject) => {
          const req = d.transaction('materials').objectStore('materials').get(id)
          req.onsuccess = () => resolve(req.result || null)
          req.onerror = () => reject(req.error)
        }),
    )
  },
  deleteMaterial(id) {
    return tx('materials', 'readwrite', (s) => s.delete(id))
  },

  async addQuizResult({ subject, topic, grade, language, difficulty, score, total, missedConcepts }) {
    const rec = { id: uid(), topicKey: topicKey(subject, topic, grade), subject, topic, grade, language, difficulty,
      score, total, missedConcepts, at: Date.now() }
    await tx('quizResults', 'readwrite', (s) => s.put(rec))
    return rec
  },
  async quizHistory(subject, topic, grade) {
    const all = await getAll('quizResults')
    const key = subject ? topicKey(subject, topic, grade) : null
    return all.filter((r) => !key || r.topicKey === key).sort((a, b) => b.at - a.at)
  },

  async addFeedback(entry) {
    const rec = { id: uid(), at: Date.now(), ...entry }
    await tx('feedback', 'readwrite', (s) => s.put(rec))
    return rec
  },
  listFeedback: () => getAll('feedback'),

  async clearAll() {
    for (const s of ['materials', 'quizResults', 'feedback']) await tx(s, 'readwrite', (st) => st.clear())
  },
}

export function topicKey(subject, topic, grade) {
  return `${(subject || '').trim().toLowerCase()}|${(topic || '').trim().toLowerCase()}|${grade ?? ''}`
}
