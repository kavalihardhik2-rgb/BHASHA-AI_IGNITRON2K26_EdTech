import { useEffect, useState } from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { useApp } from './context/AppContext'
import Home from './pages/Home'

import TeacherDashboard from './pages/TeacherDashboard'
import StudentDashboard from './pages/StudentDashboard'
import Translate from './pages/Translate'
import Lesson from './pages/Lesson'
import Worksheet from './pages/Worksheet'
import Quiz from './pages/Quiz'
import Flashcards from './pages/Flashcards'
import Assistant from './pages/Assistant'
import Summarizer from './pages/Summarizer'
import Saved from './pages/Saved'
import SavedItem from './pages/SavedItem'
import Settings from './pages/Settings'
import Explore3D from './pages/Explore3D'
import StemLab from './pages/StemLab'
import Simulations from './pages/Simulations'
import Village from './pages/Village'
import ChemLab from './pages/ChemLab'
import Account from './pages/Account'
import Status from './pages/Status'
import MyClasses from './pages/MyClasses'
import { useAuth } from './context/AuthContext'

const NAV = [
  { title: null, items: [{ to: '/', label: 'Home', icon: '⌂', end: true }] },
  { title: 'Teach', items: [
    { to: '/teacher', label: 'Teacher dashboard', icon: '▦' },
    { to: '/classes', label: 'My classes', icon: '👥' },
    { to: '/lesson', label: 'Lesson generator', icon: '✎' },
    { to: '/worksheet', label: 'Worksheet generator', icon: '☰' },
  ] },
  { title: 'Learn', items: [
    { to: '/student', label: 'Student dashboard', icon: '◉' },
    { to: '/assistant', label: 'Learning assistant', icon: '💬' },
    { to: '/quiz', label: 'Quizzes', icon: '?' },
    { to: '/flashcards', label: 'Flashcards', icon: '▭' },
    { to: '/explore3d', label: '3D Explore', icon: '◈' },
  ] },
  { title: 'STEM Lab', items: [
    { to: '/stem', label: 'Science topics', icon: '⚛' },
    { to: '/sims', label: 'Simulations', icon: '∿' },
    { to: '/village', label: 'Science in my village', icon: '🌾' },
    { to: '/chemlab', label: 'Chemistry and formulas', icon: '⚗' },
  ] },
  { title: 'Tools', items: [
    { to: '/translate', label: 'Translator', icon: 'अ' },
    { to: '/summarize', label: 'Summarizer', icon: '≡' },
  ] },
  { title: 'My space', items: [
    { to: '/saved', label: 'Saved materials', icon: '★' },
    { to: '/settings', label: 'Language settings', icon: '⚙' },
    { to: '/account', label: 'Login and account', icon: '👤' },
    { to: '/status', label: 'Service status', icon: '◉' },
  ] },
]

function Nav({ onNavigate }) {
  return (
    <nav aria-label="Main" className="space-y-5">
      {NAV.map((g, gi) => (
        <div key={gi}>
          {g.title && <p className="mb-1 px-3 text-xs font-bold uppercase tracking-wider text-white/50">{g.title}</p>}
          <ul className="space-y-0.5">
            {g.items.map((it) => (
              <li key={it.to}>
                <NavLink
                  to={it.to}
                  end={it.end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-[15px] font-medium ${isActive ? 'bg-white text-ink-900' : 'text-white/85 hover:bg-white/10'}`
                  }
                >
                  <span aria-hidden="true" className="w-5 text-center">{it.icon}</span>
                  {it.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

// One line per backend that is down or has no AI key. Each service is reported on its own.
function ServiceBanner({ services, health, translationHealth }) {
  const problems = []
  if (services.translation === 'down') problems.push('Translation service is not reachable: translation is unavailable.')
  else if (translationHealth && !translationHealth.ai?.configured) problems.push('Translation service has no AI key: translation is unavailable.')
  if (services.education === 'down') problems.push('Learning service is not reachable: lessons, STEM Lab, 3D and accounts are unavailable.')
  else if (health && !health.ai?.configured) problems.push('Learning service has no AI key: AI lessons, quizzes, the assistant and the summariser are off. STEM Lab and 3D still work.')
  if (!problems.length) return null
  return (
    <div role="status" className="no-print space-y-0.5 bg-ink-100 px-4 py-2 text-center text-sm text-ink-900">
      {problems.map((p) => <p key={p}>{p} <NavLink to="/status" className="font-semibold underline">Service status</NavLink></p>)}
    </div>
  )
}

function UserBadge() {
  const { user } = useAuth()
  return (
    <NavLink to="/account" className="mt-2 block rounded-lg bg-white/10 px-3 py-2 text-sm text-white hover:bg-white/20">
      {user ? `${user.name} · ${user.role === 'teacher' ? 'Teacher' : 'Student'}` : 'Log in / Sign up'}
    </NavLink>
  )
}

function Brand() {
  return (
    <div className="flex items-center gap-2">
      <img src="/icon.svg" alt="" className="h-9 w-9" />
      <div className="leading-tight">
        <p className="font-display text-xl font-bold text-white">BHASHA AI</p>
        <p className="text-[11px] text-white/60">Bridging Languages. Empowering Learning.</p>
      </div>
    </div>
  )
}

export default function App() {
  const { online, health, translationHealth, services } = useApp()
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  useEffect(() => {
    setMenuOpen(false)
    document.getElementById('main')?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <div className="min-h-screen lg:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2">Skip to content</a>
      <aside className="no-print hidden w-64 shrink-0 bg-ink-900 p-4 lg:block">
        <div className="sticky top-4 space-y-6">
          <div>
            <Brand />
            <UserBadge />
          </div>
          <Nav />
        </div>
      </aside>
      <div className="no-print flex items-center justify-between bg-ink-900 p-3 lg:hidden">
        <Brand />
        <button
          className="rounded-lg px-3 py-2 font-semibold text-white hover:bg-white/10"
          aria-expanded={menuOpen}
          aria-controls="mobile-nav"
          onClick={() => setMenuOpen((o) => !o)}
        >
          {menuOpen ? 'Close' : 'Menu'}
        </button>
      </div>
      {menuOpen && (
        <div id="mobile-nav" className="no-print bg-ink-900 px-3 pb-4 lg:hidden">
          <Nav onNavigate={() => setMenuOpen(false)} />
        </div>
      )}
      <div className="min-w-0 flex-1">
        {!online && (
          <div role="status" className="no-print bg-marigold-400 px-4 py-2 text-center text-sm font-semibold text-ink-950">
            You are offline. Saved materials are available; AI generation and translation need a connection.
          </div>
        )}
        {online && <ServiceBanner services={services} health={health} translationHealth={translationHealth} />}
        <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-6 outline-none sm:px-6 lg:py-10">
                      <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/teacher" element={<TeacherDashboard />} />
              <Route path="/student" element={<StudentDashboard />} />
              <Route path="/translate" element={<Translate />} />
              <Route path="/lesson" element={<Lesson />} />
              <Route path="/worksheet" element={<Worksheet />} />
              <Route path="/quiz" element={<Quiz />} />
              <Route path="/flashcards" element={<Flashcards />} />
              <Route path="/assistant" element={<Assistant />} />
              <Route path="/summarize" element={<Summarizer />} />
              <Route path="/saved" element={<Saved />} />
              <Route path="/saved/:id" element={<SavedItem />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/explore3d" element={<Explore3D />} />
              <Route path="/explore3d/:id" element={<Explore3D />} />
              <Route path="/stem" element={<StemLab />} />
              <Route path="/stem/:topicId" element={<StemLab />} />
              <Route path="/sims" element={<Simulations />} />
              <Route path="/sims/:simId" element={<Simulations />} />
              <Route path="/village" element={<Village />} />
              <Route path="/chemlab" element={<ChemLab />} />
              <Route path="/account" element={<Account />} />
              <Route path="/status" element={<Status />} />
              <Route path="/classes" element={<MyClasses />} />
              <Route path="*" element={<p>Page not found.</p>} />
            </Routes>
        </main>
      </div>
    </div>
  )
}
