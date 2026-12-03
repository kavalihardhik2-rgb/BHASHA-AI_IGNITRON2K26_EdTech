import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AIRequired } from '../components/common'
import { Card, PageHeader } from '../components/ui'
import { db } from '../services/db'
import { RecentMaterials, ToolGrid } from './TeacherDashboard'
import { JoinClassCard } from './MyClasses'

export default function StudentDashboard() {
  const [history, setHistory] = useState([])
  useEffect(() => {
    db.quizHistory().then((h) => setHistory(h.slice(0, 6))).catch(() => {})
  }, [])
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Student space" title="What do you want to learn today?">
        Ask questions, explore science, practise with quizzes and flashcards, and turn long chapters into short notes — in your language.
      </PageHeader>
      <AIRequired />
      <JoinClassCard />
      <ToolGrid
        tools={[
          ['/assistant', '💬', 'Ask the learning assistant', 'Get explanations and examples at your level'],
          ['/summarize', '≡', 'Summarise my chapter', 'Short notes, key points, definitions, revision notes'],
          ['/quiz', '?', 'Practise a quiz', 'Instant feedback; difficulty adapts to your score'],
          ['/flashcards', '▭', 'Revise with flashcards', 'Flip, mark what you know, repeat the rest'],
          ['/translate', 'अ', 'Translate', 'Understand a sentence in another language'],
          ['/explore3d', '◈', 'See it in 3D', 'Turn and tap 3D models of cells, atoms, DNA and more'],
          ['/stem', '⚛', 'Science and maths topics', 'Three levels of explanation, formulas and practice'],
          ['/sims', '∿', 'Simulations', 'Change values and watch the science happen'],
          ['/village', '🌾', 'Science in my village', 'Rain, solar, pumps and electricity around you'],
          ['/saved', '★', 'My saved materials', 'Lessons and notes, also available offline'],
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-2 text-xl font-bold">My learning materials</h2>
          <RecentMaterials />
        </Card>
        <Card>
          <h2 className="mb-2 text-xl font-bold">Recent quiz scores</h2>
          {history.length ? (
            <ul className="divide-y divide-line text-sm">
              {history.map((h) => (
                <li key={h.id} className="flex justify-between gap-2 py-2">
                  <span className="min-w-0 truncate">{h.subject} · {h.topic} (Class {h.grade}, {h.difficulty})</span>
                  <strong className="shrink-0">{h.score}/{h.total}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-800/70">No quizzes yet. <Link to="/quiz" className="font-semibold underline">Take your first quiz</Link>. Scores are stored only on this device.</p>
          )}
        </Card>
      </div>
    </div>
  )
}
