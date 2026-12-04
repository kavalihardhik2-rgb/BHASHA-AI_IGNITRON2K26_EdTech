import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { Button, Card, EmptyState, ErrorNotice, PageHeader, Select, inputClass } from '../components/ui'
import { downloadText } from '../services/api'
import { db } from '../services/db'
import { TYPE_LABEL } from './TeacherDashboard'

export default function Saved() {
  const { getLang } = useApp()
  const [items, setItems] = useState(null)
  const [error, setError] = useState(null)
  const [type, setType] = useState('all')
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('subject')

  const load = () => db.listMaterials().then(setItems).catch((e) => { setError(e); setItems([]) })
  useEffect(() => { load() }, [])

  const filtered = useMemo(() => (items || []).filter((m) => (type === 'all' || m.type === type) &&
    (!q || `${m.title} ${m.subject} ${m.topic}`.toLowerCase().includes(q.toLowerCase()))), [items, type, q])
  const groups = useMemo(() => {
    const g = {}
    filtered.forEach((m) => {
      const key = group === 'subject' ? (m.subject || 'Other') : TYPE_LABEL[m.type]
      ;(g[key] ||= []).push(m)
    })
    return Object.entries(g).sort(([a], [b]) => a.localeCompare(b))
  }, [filtered, group])

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="My space" title="Saved materials">
        Everything here is stored on this device and opens without an internet connection.
      </PageHeader>
      <ErrorNotice error={error} />
      <Card>
        <div className="grid gap-3 sm:grid-cols-[1fr_200px_200px]">
          <input aria-label="Search saved materials" className={inputClass} placeholder="Search by title, subject or topic…" value={q} onChange={(e) => setQ(e.target.value)} />
          <Select aria-label="Filter by type" value={type} onChange={setType} options={[{ value: 'all', label: 'All types' }, ...Object.entries(TYPE_LABEL).map(([v, l]) => ({ value: v, label: l }))]} />
          <Select aria-label="Group by" value={group} onChange={setGroup} options={[{ value: 'subject', label: 'Group by subject' }, { value: 'type', label: 'Group by type' }]} />
        </div>
      </Card>
      {items && !items.length && <EmptyState title="No saved materials yet" action={<Link to="/lesson" className="font-semibold underline">Create a lesson</Link>}>Use the Save button on any lesson, worksheet, quiz, flashcard deck, summary or translation.</EmptyState>}
      {items && items.length > 0 && !filtered.length && <p className="text-ink-800/70">Nothing matches your search.</p>}
      {groups.map(([name, list]) => (
        <section key={name}>
          <h2 className="mb-2 text-xl font-bold">{name}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((m) => (
              <li key={m.id}>
                <Card className="flex h-full flex-col">
                  <p className="text-xs font-bold uppercase tracking-wider text-marigold-600">{TYPE_LABEL[m.type]}</p>
                  <Link to={`/saved/${m.id}`} className="mt-1 font-display text-lg font-bold text-ink-900 hover:underline">{m.title}</Link>
                  <p className="text-sm text-ink-800/70">
                    {[m.topic, m.grade && `Class ${m.grade}`, getLang(m.language)?.name].filter(Boolean).join(' · ')}
                  </p>
                  <p className="mt-auto pt-3 text-xs text-ink-800/75">Saved {new Date(m.updatedAt).toLocaleString()}</p>
                  <div className="mt-2 flex gap-2">
                    <Link to={`/saved/${m.id}`} className="rounded-lg bg-ink-900 px-3 py-1.5 text-sm font-semibold text-white">Open</Link>
                    <Button variant="danger" size="sm" onClick={async () => { if (confirmDelete(m)) { await db.deleteMaterial(m.id); load() } }}>Delete</Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {items?.length > 0 && (
        <Button variant="ghost" size="sm" onClick={() => downloadText(JSON.stringify(items, null, 2), 'bhasha-ai-saved-materials.json', 'application/json')}>⬇ Export all as JSON (backup)</Button>
      )}
    </div>
  )
}

function confirmDelete(m) {
  return window.confirm(`Delete “${m.title}” from this device? This cannot be undone.`)
}
