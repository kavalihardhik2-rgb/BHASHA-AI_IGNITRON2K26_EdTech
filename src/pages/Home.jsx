import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { StatusBadge } from '../components/language'
import { Card } from '../components/ui'

export default function Home() {
  const { languages, health, online } = useApp()
  const priority = languages.filter((l) => l.group === 'priority')
  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-3xl bg-ink-900 p-6 text-white sm:p-10">
        <p className="font-display text-lg text-marigold-400">नमस्ते · ನಮಸ್ಕಾರ · నమస్కారం · Hello</p>
        <h1 className="mt-2 max-w-3xl text-4xl font-bold sm:text-5xl">Teach and learn in the language that makes sense.</h1>
        <p className="mt-3 max-w-2xl text-white/80">
          BHASHA AI helps teachers create lessons, worksheets and quizzes in regional languages, and helps students
          understand, summarise and revise their study material in the language they prefer.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/teacher" className="rounded-xl bg-marigold-400 px-5 py-3 font-semibold text-ink-950 hover:bg-marigold-500">I'm a teacher →</Link>
          <Link to="/student" className="rounded-xl bg-white px-5 py-3 font-semibold text-ink-900 hover:bg-ink-50">I'm a student →</Link>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          ['/lesson', 'Create a bilingual lesson', 'Any subject, any class from 1 to 12, in two languages side by side.'],
          ['/summarize', 'Summarise a chapter', 'Paste text or upload a PDF/DOCX and get notes in your language.'],
          ['/translate', 'Translate text or speech', 'Type or speak, then review the translation before using it.'],
        ].map(([to, t, d]) => (
          <Link key={to} to={to} className="group rounded-2xl border border-line bg-white p-5 hover:border-ink-600">
            <p className="font-display text-xl font-bold text-ink-900 group-hover:underline">{t}</p>
            <p className="mt-1 text-ink-800/75">{d}</p>
          </Link>
        ))}
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">Language status</h2>
          <Link to="/settings" className="text-sm font-semibold text-ink-700 underline">See all {languages.length} languages</Link>
        </div>
        <p className="mt-1 text-sm text-ink-800/70">
          We show exactly what has been checked for each language. “Experimental” means it is wired up and working, but
          the output has not yet been reviewed by a fluent speaker.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {priority.map((l) => (
            <div key={l.code} className="rounded-xl border border-line p-3">
              <p className="font-display text-2xl font-bold">{l.native_name}</p>
              <p className="text-sm text-ink-800/70">{l.name}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                <StatusBadge status={l.capabilities.text_translation} prefix="Text" />
                <StatusBadge status={l.capabilities.speech_to_text} prefix="Voice" />
              </div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs text-ink-800/75">
          Server: {online ? (health ? 'connected' : 'connecting…') : 'offline'}
          {health?.ai?.configured ? ` · AI: ${health.ai.provider} (${health.ai.model})` : health ? ' · AI: not configured' : ''}
          {health ? ` · OCR for scanned PDFs: ${health.ocr.available ? 'available' : 'not installed'}` : ''}
        </p>
      </Card>
    </div>
  )
}
