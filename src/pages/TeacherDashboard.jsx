import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { AIRequired } from '../components/common'
import { Card, EmptyState, PageHeader } from '../components/ui'
import { db } from '../services/db'

export const TYPE_LABEL = { lesson: 'Lesson', worksheet: 'Worksheet', quiz: 'Quiz', flashcards: 'Flashcards', summary: 'Summary', translation: 'Translation', answer: 'Assistant answer' }

export function RecentMaterials({ types, limit = 5 }) {
  const [items, setItems] = useState(null)
  useEffect(() => {
    db.listMaterials().then((all) => setItems(all.filter((m) => !types || types.includes(m.type)).slice(0, limit))).catch(() => setItems([]))
  }, [])
  if (!items) return null
  if (!items.length) return <EmptyState title="Nothing saved yet">Materials you save appear here and open even without internet.</EmptyState>
  return (
    <ul className="divide-y divide-line">
      {items.map((m) => (
        <li key={m.id}>
          <Link to={`/saved/${m.id}`} className="flex items-center justify-between gap-3 py-2 hover:underline">
            <span className="min-w-0 truncate font-medium">{m.title}</span>
            <span className="shrink-0 text-xs text-ink-800/75">{TYPE_LABEL[m.type]}{m.grade ? ` · Class ${m.grade}` : ''}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function ToolGrid({ tools }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {tools.map(([to, icon, title, desc]) => (
        <Link key={to} to={to} className="group flex gap-3 rounded-2xl border border-line bg-white p-4 hover:border-ink-600">
          <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-marigold-50 text-xl">{icon}</span>
          <span>
            <span className="block font-display text-lg font-bold text-ink-900 group-hover:underline">{title}</span>
            <span className="block text-sm text-ink-800/75">{desc}</span>
          </span>
        </Link>
      ))}
    </div>
  )
}

export default function TeacherDashboard() {
  const { catalogue, languages, canUse } = useApp()
  const subjects = (catalogue?.subject_groups || []).reduce((n, g) => n + g.subjects.length, 0)
  const usable = languages.filter((l) => canUse(l.code, 'ai_generation')).length
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Teacher workspace" title="Prepare today's class">
        Generate material, review and edit it, then save it for class or share it with students.
      </PageHeader>
      <AIRequired />
      <ToolGrid
        tools={[
          ['/lesson', '✎', 'Lesson generator', 'Bilingual lessons for any subject and class'],
          ['/worksheet', '☰', 'Worksheet generator', 'MCQ, fill-in, true/false, short & long answers with key'],
          ['/quiz', '?', 'Quiz generator', 'Practice quizzes with instant feedback'],
          ['/flashcards', '▭', 'Flashcards', 'Revision cards from a topic or your notes'],
          ['/summarize', '≡', 'Textbook summariser', 'Turn a chapter (PDF/DOCX) into notes'],
          ['/translate', 'अ', 'Translator', 'Translate explanations and instructions'],
          ['/explore3d', '◈', '3D Explore', 'Show a topic as an interactive 3D model'],
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xl font-bold">Recently saved</h2>
            <Link to="/saved" className="text-sm font-semibold text-ink-700 underline">All saved materials</Link>
          </div>
          <RecentMaterials />
        </Card>
        <Card>
          <h2 className="text-xl font-bold">Available to you</h2>
          <ul className="mt-2 space-y-2 text-sm">
            <li><strong>{subjects}</strong> suggested subjects in 7 groups — plus any custom subject you type</li>
            <li><strong>Classes 1–12</strong>, with vocabulary and depth adjusted per level</li>
            <li><strong>{usable}</strong> languages enabled for generation · <Link to="/settings" className="underline">details</Link></li>
          </ul>
        </Card>
      </div>
    </div>
  )
}
