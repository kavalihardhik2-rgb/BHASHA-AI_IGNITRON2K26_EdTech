import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, Card, ErrorNotice, Field, Notice, PageHeader, Select, Tabs, inputClass } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'

const GRADES = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `Class ${i + 1}` }))
const LANGS = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'Hindi' },
  { value: 'kn', label: 'Kannada' },
  { value: 'te', label: 'Telugu' },
]

function LoginForm() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [f, setF] = useState({ username: '', password: '' })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login(f)
      navigate('/account')
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4" aria-label="Log in">
      <Field label="Username" htmlFor="li-user">
        <input id="li-user" className={inputClass} autoComplete="username" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} required />
      </Field>
      <Field label="Password" htmlFor="li-pass">
        <input id="li-pass" type="password" className={inputClass} autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />
      </Field>
      <ErrorNotice error={error} />
      <Button type="submit" loading={busy}>Log in</Button>
    </form>
  )
}

function RegisterForm() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [f, setF] = useState({ role: 'student', name: '', username: '', password: '', grade: '6', language: 'en' })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await register({ ...f, grade: f.role === 'student' ? Number(f.grade) : null })
      navigate(f.role === 'teacher' ? '/classes' : '/student')
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4" aria-label="Create an account">
      <fieldset>
        <legend className="mb-1 text-sm font-semibold">I am a</legend>
        <div className="flex gap-2">
          {['student', 'teacher'].map((r) => (
            <label key={r} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 ${f.role === r ? 'border-ink-900 bg-ink-50' : 'border-line'}`}>
              <input type="radio" name="role" value={r} checked={f.role === r} onChange={() => setF({ ...f, role: r })} />
              {r === 'student' ? 'Student' : 'Teacher'}
            </label>
          ))}
        </div>
      </fieldset>
      {f.role === 'student' && (
        <Notice kind="warning">If you are under 18, create your account with a parent's or teacher's permission.</Notice>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" htmlFor="rg-name">
          <input id="rg-name" className={inputClass} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required maxLength={60} />
        </Field>
        <Field label="Username" htmlFor="rg-user" hint="3 to 30 lowercase letters, numbers, dots or underscores">
          <input id="rg-user" className={inputClass} autoComplete="username" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value.toLowerCase() })} required minLength={3} maxLength={30} />
        </Field>
        <Field label="Password" htmlFor="rg-pass" hint="At least 8 characters">
          <input id="rg-pass" type="password" className={inputClass} autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required minLength={8} />
        </Field>
        <Field label="Preferred language" htmlFor="rg-lang">
          <Select id="rg-lang" value={f.language} onChange={(v) => setF({ ...f, language: v })} options={LANGS} />
        </Field>
        {f.role === 'student' && (
          <Field label="My class" htmlFor="rg-grade">
            <Select id="rg-grade" value={f.grade} onChange={(v) => setF({ ...f, grade: v })} options={GRADES} />
          </Field>
        )}
      </div>
      <ErrorNotice error={error} />
      <Button type="submit" loading={busy}>Create account</Button>
    </form>
  )
}

function AccountSettings() {
  const { user, logout, clear } = useAuth()
  const [pw, setPw] = useState({ current_password: '', new_password: '' })
  const [msg, setMsg] = useState(null)
  const [error, setError] = useState(null)
  const [delPw, setDelPw] = useState('')
  const [progress, setProgress] = useState(null)
  useEffect(() => {
    api.progress().then(setProgress).catch(() => {})
  }, [])
  return (
    <div className="space-y-4">
      <Card>
        <h2 className="text-xl font-bold">Hello, {user.name}</h2>
        <p className="text-ink-800/80">
          Logged in as <strong>{user.username}</strong> ({user.role === 'teacher' ? 'Teacher' : `Student, Class ${user.grade}`}).
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link to={user.role === 'teacher' ? '/classes' : '/student'} className="rounded-xl bg-ink-900 px-4 py-2.5 font-semibold text-white">
            {user.role === 'teacher' ? 'My classes' : 'My dashboard'}
          </Link>
          <Button variant="secondary" onClick={logout}>Log out</Button>
        </div>
      </Card>
      {progress && (
        <Card>
          <h2 className="text-xl font-bold">My progress</h2>
          {progress.results.length ? (
            <>
              <p className="text-sm text-ink-800/80">{progress.summary.attempts} activities, {progress.summary.percent}% correct overall.</p>
              <ul className="mt-2 divide-y divide-line text-sm">
                {progress.results.slice(0, 8).map((r, i) => (
                  <li key={i} className="flex justify-between gap-2 py-1.5"><span className="truncate">{r.topic}</span><strong>{r.score}/{r.total}</strong></li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-ink-800/75">No activities recorded yet. Scores from STEM practice, village checks and quizzes appear here.</p>
          )}
        </Card>
      )}
      <Card>
        <h2 className="text-xl font-bold">Change password</h2>
        <form
          className="mt-2 grid gap-3 sm:grid-cols-3 sm:items-end"
          onSubmit={async (e) => {
            e.preventDefault()
            setMsg(null)
            setError(null)
            try {
              await api.changePassword(pw)
              setMsg('Password changed. Other devices have been logged out.')
              setPw({ current_password: '', new_password: '' })
            } catch (err) {
              setError(err)
            }
          }}
        >
          <Field label="Current password" htmlFor="cp-old">
            <input id="cp-old" type="password" className={inputClass} autoComplete="current-password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} required />
          </Field>
          <Field label="New password" htmlFor="cp-new">
            <input id="cp-new" type="password" className={inputClass} autoComplete="new-password" minLength={8} value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} required />
          </Field>
          <Button type="submit" variant="secondary">Change password</Button>
        </form>
        {msg && <Notice kind="success" className="mt-3">{msg}</Notice>}
        <ErrorNotice error={error} />
      </Card>
      <Card>
        <h2 className="text-xl font-bold text-brick-700">Delete my account</h2>
        <p className="text-sm text-ink-800/80">This permanently deletes your account, your classes (for teachers) and your progress. It cannot be undone.</p>
        <form
          className="mt-2 flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            try {
              await api.deleteAccount(delPw)
              clear()
            } catch (err) {
              setError(err)
            }
          }}
        >
          <Field label="Type your password to confirm" htmlFor="del-pw">
            <input id="del-pw" type="password" className={inputClass} value={delPw} onChange={(e) => setDelPw(e.target.value)} required />
          </Field>
          <Button type="submit" variant="danger">Delete account</Button>
        </form>
      </Card>
    </div>
  )
}

export default function Account() {
  const { user, checked } = useAuth()
  const [tab, setTab] = useState('login')
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Account" title={user ? 'My account' : 'Teacher and student login'}>
        An account is optional. Every learning tool works without one. With an account, teachers create classes and
        see their students' progress, and students join a class with a code from their teacher.
      </PageHeader>
      {!checked ? null : user ? (
        <AccountSettings />
      ) : (
        <Card className="max-w-2xl">
          <Tabs label="Log in or sign up" value={tab} onChange={setTab} tabs={[{ value: 'login', label: 'Log in' }, { value: 'register', label: 'Create account' }]} />
          <div className="mt-4">{tab === 'login' ? <LoginForm /> : <RegisterForm />}</div>
        </Card>
      )}
    </div>
  )
}
