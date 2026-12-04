import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Card, EmptyState, ErrorNotice, Field, PageHeader, Spinner, inputClass } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'

export default function MyClasses() {
  const { user, checked } = useAuth()
  const [classes, setClasses] = useState(null)
  const [name, setName] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function load() {
    try {
      setClasses((await api.classes()).classes)
    } catch (e) {
      setError(e)
    }
  }
  useEffect(() => {
    if (user?.role === 'teacher') load()
  }, [user])

  if (!checked) return <Spinner label="Loading" />
  if (!user || user.role !== 'teacher')
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Teacher" title="My classes" />
        <EmptyState title="Log in as a teacher" action={<Link to="/account" className="rounded-xl bg-ink-900 px-4 py-2.5 font-semibold text-white">Log in or sign up</Link>}>
          Teachers create classes here, share a class code with students and see each student's progress.
        </EmptyState>
      </div>
    )

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Teacher" title="My classes">
        Share a class code with your students. When they join, you see their practice scores and the topics they find hard.
      </PageHeader>
      <Card>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            setError(null)
            try {
              await api.createClass(name)
              setName('')
              await load()
            } catch (err) {
              setError(err)
            } finally {
              setBusy(false)
            }
          }}
        >
          <Field label="New class name" htmlFor="cls-name" className="min-w-60 flex-1">
            <input id="cls-name" className={inputClass} placeholder="For example, Class 7 A Science" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} />
          </Field>
          <Button type="submit" loading={busy}>Create class</Button>
        </form>
        <ErrorNotice error={error} />
      </Card>
      {classes === null ? (
        <Spinner label="Loading classes" />
      ) : classes.length === 0 ? (
        <EmptyState title="No classes yet">Create your first class above.</EmptyState>
      ) : (
        classes.map((c) => (
          <Card key={c.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold">{c.name}</h2>
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-marigold-50 px-3 py-1 font-mono text-lg font-bold tracking-widest" aria-label={`Class code ${c.code.split('').join(' ')}`}>{c.code}</span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    if (!window.confirm(`Make a new code for ${c.name}? The old code stops working; students already in the class stay.`)) return
                    try {
                      await api.newClassCode(c.id)
                      await load()
                    } catch (err) {
                      setError(err)
                    }
                  }}
                >
                  New code
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={async () => {
                    if (!window.confirm(`Delete ${c.name}? Students will be removed from it.`)) return
                    try {
                      await api.deleteClass(c.id)
                      await load()
                    } catch (err) {
                      setError(err)
                    }
                  }}
                >
                  Delete
                </Button>
              </div>
            </div>
            {c.students.length === 0 ? (
              <p className="mt-2 text-ink-800/75">No students yet. Ask them to log in and enter the code <strong>{c.code}</strong> on their dashboard.</p>
            ) : (
              <div className="mt-3 overflow-x-auto" role="region" aria-label={`Students in ${c.name}`} tabIndex={0}>
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-line">
                      <th className="py-2 pr-3">Student</th>
                      <th className="py-2 pr-3">Class</th>
                      <th className="py-2 pr-3">Activities</th>
                      <th className="py-2 pr-3">Correct</th>
                      <th className="py-2">Needs help with</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.students.map((s) => (
                      <tr key={s.id} className="border-b border-line/60">
                        <td className="py-2 pr-3 font-semibold">{s.name} <span className="font-normal text-ink-800/75">({s.username})</span></td>
                        <td className="py-2 pr-3">{s.grade}</td>
                        <td className="py-2 pr-3">{s.attempts}</td>
                        <td className="py-2 pr-3">{s.percent == null ? '–' : `${s.percent}%`}</td>
                        <td className="py-2">{s.needs_help.length ? s.needs_help.join(', ') : '–'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        ))
      )}
    </div>
  )
}

export function JoinClassCard() {
  const { user } = useAuth()
  const [info, setInfo] = useState(undefined)
  const [code, setCode] = useState('')
  const [error, setError] = useState(null)
  useEffect(() => {
    if (user?.role === 'student') api.myClass().then((r) => setInfo(r.class_info)).catch(() => setInfo(null))
  }, [user])
  if (!user)
    return (
      <Card>
        <h2 className="text-xl font-bold">Join your teacher's class</h2>
        <p className="text-ink-800/80"><Link to="/account" className="font-semibold underline">Log in or create a student account</Link> to join a class with a code and keep your progress.</p>
      </Card>
    )
  if (user.role !== 'student') return null
  return (
    <Card>
      <h2 className="text-xl font-bold">My class</h2>
      {info ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p>You are in <strong>{info.name}</strong> with {info.teacher}.</p>
          <Button variant="secondary" size="sm" onClick={async () => { await api.leaveClass(); setInfo(null) }}>Leave class</Button>
        </div>
      ) : (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            setError(null)
            try {
              const r = await api.joinClass(code)
              setInfo({ name: r.class_name, teacher: r.teacher })
            } catch (err) {
              setError(err)
            }
          }}
        >
          <Field label="Class code from your teacher" htmlFor="join-code">
            <input id="join-code" className={`${inputClass} font-mono uppercase tracking-widest`} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} minLength={6} maxLength={6} required />
          </Field>
          <Button type="submit">Join class</Button>
        </form>
      )}
      <ErrorNotice error={error} />
    </Card>
  )
}
