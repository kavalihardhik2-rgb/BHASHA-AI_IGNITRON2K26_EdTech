import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { LineChart, SceneView, fmt } from '../components/stem'
import { Card, ErrorNotice, Notice, PageHeader, Spinner, Tabs } from '../components/ui'
import { api } from '../services/api'

function SimList({ sims }) {
  const [subject, setSubject] = useState('physics')
  const subjects = ['physics', 'chemistry', 'biology', 'math']
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="STEM Lab" title="Simulations">
        Move the sliders and watch what changes. Every result is calculated from textbook equations, not measured, and each
        simulation lists its assumptions.
      </PageHeader>
      <Tabs label="Subject" value={subject} onChange={setSubject} tabs={subjects.map((s) => ({ value: s, label: s === 'math' ? 'Maths' : s[0].toUpperCase() + s.slice(1) }))} />
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {sims.filter((s) => s.subject === subject).map((s) => (
          <li key={s.id}>
            <Link to={`/sims/${s.id}`} className="block h-full rounded-2xl border border-line bg-white p-4 hover:border-ink-600">
              <p className="font-display text-lg font-bold">{s.title}</p>
              <p className="text-sm text-ink-800/75">{s.params.length} things to change</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function SimView({ sim }) {
  const [params, setParams] = useState(() => Object.fromEntries(sim.params.map((p) => [p.name, p.default])))
  const [out, setOut] = useState(null)
  const [error, setError] = useState(null)
  const reqNo = useRef(0)
  useEffect(() => {
    const n = ++reqNo.current
    const t = setTimeout(() => {
      api.runSim(sim.id, params)
        .then((r) => { if (n === reqNo.current) { setOut(r); setError(null) } })
        .catch((e) => { if (n === reqNo.current) setError(e) })
    }, 200)
    return () => clearTimeout(t)
  }, [sim.id, params])
  return (
    <div className="space-y-6">
      <p><Link to="/sims" className="font-semibold underline">← All simulations</Link></p>
      <PageHeader eyebrow="Simulation" title={sim.title}>{sim.assumptions && `Assumptions: ${sim.assumptions}`}</PageHeader>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="space-y-4">
          <h2 className="font-bold">Change the values</h2>
          {sim.params.map((p) => (
            <div key={p.name}>
              <label htmlFor={`p-${p.name}`} className="flex justify-between text-sm font-semibold">
                <span>{p.label}</span>
                <span>{params[p.name]} {p.unit}</span>
              </label>
              {p.options ? (
                <select id={`p-${p.name}`} className="mt-1 w-full rounded-lg border border-line p-2" value={params[p.name]} onChange={(e) => setParams({ ...params, [p.name]: e.target.value })}>
                  {p.options.map((o) => <option key={o}>{o}</option>)}
                </select>
              ) : (
                <input id={`p-${p.name}`} type="range" className="w-full accent-ink-900" min={p.min} max={p.max} step={p.step} value={params[p.name]}
                  onChange={(e) => setParams({ ...params, [p.name]: Number(e.target.value) })} />
              )}
            </div>
          ))}
          {sim.whatif?.length > 0 && (
            <div>
              <p className="text-sm font-semibold">Think about it</p>
              <ul className="list-disc pl-5 text-sm">{sim.whatif.map((w) => <li key={w}>{w}</li>)}</ul>
            </div>
          )}
        </Card>
        <Card className="space-y-4 lg:col-span-2">
          <ErrorNotice error={error} />
          {!out ? (
            <Spinner label="Calculating" />
          ) : (
            <>
              {out.series.length > 0 && <LineChart series={out.series} xlabel={out.xlabel} ylabel={out.ylabel} />}
              <SceneView scene={out.scene} />
              <dl className="grid gap-2 sm:grid-cols-2">
                {out.scalars.map((s) => (
                  <div key={s.label} className="rounded-xl bg-ink-50 p-3">
                    <dt className="text-xs text-ink-800/75">{s.label}</dt>
                    <dd className="text-lg font-bold">{fmt(s.value)} {s.unit}</dd>
                  </div>
                ))}
              </dl>
              {out.notes && <Notice kind="info">{out.notes}</Notice>}
              <p className="text-xs text-ink-800/75">Simulated values from equations, not real measurements.</p>
            </>
          )}
        </Card>
      </div>
    </div>
  )
}

export default function Simulations() {
  const { simId } = useParams()
  const [sims, setSims] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    api.sims().then((r) => setSims(r.sims)).catch(setError)
  }, [])
  if (error) return <ErrorNotice error={error} />
  if (!sims) return <Spinner label="Loading simulations" />
  if (!simId) return <SimList sims={sims} />
  const sim = sims.find((s) => s.id === simId)
  return sim ? <SimView key={sim.id} sim={sim} /> : <ErrorNotice error="That simulation does not exist." />
}
