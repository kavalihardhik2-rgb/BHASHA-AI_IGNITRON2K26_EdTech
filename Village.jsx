import { useEffect, useRef, useState } from 'react'
import { SpeakButton } from '../components/common'
import { TranslateText, fmt } from '../components/stem'
import { Button, Card, ErrorNotice, Notice, PageHeader, Spinner, Tabs } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'

const LEVELS = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'student', label: 'Student' },
  { value: 'advanced', label: 'Advanced' },
]

function Calculator({ topic, calc }) {
  const [values, setValues] = useState(() => Object.fromEntries(calc.inputs.map((i) => [i.name, i.default])))
  const [out, setOut] = useState(null)
  const [error, setError] = useState(null)
  const reqNo = useRef(0)
  useEffect(() => {
    const n = ++reqNo.current
    const t = setTimeout(() => {
      api.villageCalc(topic, values)
        .then((r) => { if (n === reqNo.current) { setOut(r); setError(null) } })
        .catch((e) => { if (n === reqNo.current) setError(e) })
    }, 150)
    return () => clearTimeout(t)
  }, [topic, values])
  return (
    <Card className="space-y-3">
      <h2 className="font-bold">Work it out</h2>
      {calc.inputs.map((i) => (
        <div key={i.name}>
          <label htmlFor={`v-${i.name}`} className="flex justify-between text-sm font-semibold">
            <span>{i.label}</span><span>{values[i.name]} {i.unit}</span>
          </label>
          <input id={`v-${i.name}`} type="range" className="w-full accent-ink-900" min={i.min} max={i.max} step={i.step} value={values[i.name]}
            onChange={(e) => setValues({ ...values, [i.name]: Number(e.target.value) })} />
        </div>
      ))}
      <ErrorNotice error={error} />
      {out && (
        <>
          <dl className="grid gap-2 sm:grid-cols-2">
            {out.results.map((r) => (
              <div key={r.label} className="rounded-xl bg-leaf-100/60 p-3">
                <dt className="text-xs">{r.label}</dt>
                <dd className="text-xl font-bold">{fmt(r.value)} {r.unit}</dd>
              </div>
            ))}
          </dl>
          <p className="font-mono text-xs">{out.formula}</p>
        </>
      )}
      <p className="text-xs text-ink-800/75">A simplified learning estimate, not engineering advice.</p>
    </Card>
  )
}

function Check({ topic, check }) {
  const { record } = useAuth()
  const [pick, setPick] = useState(null)
  const [done, setDone] = useState(false)
  return (
    <Card>
      <h2 className="mb-1 font-bold">Quick check</h2>
      <fieldset disabled={done}>
        <legend className="mb-2">{check.question}</legend>
        {check.options.map((o, i) => (
          <label key={o} className="flex min-h-9 items-center gap-2">
            <input type="radio" name={`chk-${topic}`} checked={pick === i} onChange={() => setPick(i)} /> {o}
          </label>
        ))}
      </fieldset>
      {!done ? (
        <Button size="sm" variant="secondary" className="mt-2" disabled={pick == null}
          onClick={() => { setDone(true); record('village_check', topic, pick === check.answer_index ? 1 : 0, 1) }}>
          Check answer
        </Button>
      ) : (
        <Notice kind={pick === check.answer_index ? 'success' : 'warning'} className="mt-2" title={pick === check.answer_index ? 'Correct' : `Not quite. Answer: ${check.options[check.answer_index]}`}>
          {check.explain}
        </Notice>
      )}
    </Card>
  )
}

export default function Village() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [topic, setTopic] = useState(null)
  const [level, setLevel] = useState('beginner')
  useEffect(() => {
    api.village().then((r) => { setData(r); setTopic(r.topics[0].name) }).catch(setError)
  }, [])
  const t = data?.topics.find((x) => x.name === topic)
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="STEM Lab" title="Science in my village">
        Science you can see around you: rain on the roof, the solar light, the pump in the field. Read each topic at your
        level, work out real numbers and try the activity.
      </PageHeader>
      <ErrorNotice error={error} />
      {!data ? (
        <Spinner label="Loading topics" />
      ) : (
        <>
          <div role="tablist" aria-label="Village topics" className="flex flex-wrap gap-2">
            {data.topics.map((x) => (
              <button key={x.name} role="tab" aria-selected={x.name === topic} onClick={() => setTopic(x.name)}
                className={`min-h-10 rounded-xl border px-3 py-2 text-sm font-semibold ${x.name === topic ? 'border-ink-900 bg-ink-900 text-white' : 'border-line bg-white'}`}>
                {x.name}
              </button>
            ))}
          </div>
          {t && (
            <div className="grid gap-4 lg:grid-cols-2" key={t.name}>
              <div className="space-y-4">
                <Card className="space-y-3">
                  <p className="text-sm text-ink-800/75">{t.subject}</p>
                  <Tabs label="Explanation level" value={level} onChange={setLevel} tabs={LEVELS} />
                  <p className="text-lg leading-relaxed">{t.levels[level]}</p>
                  <SpeakButton text={t.levels[level]} language="en" />
                  <TranslateText text={t.levels[level]} id={`village-${level}`} />
                </Card>
                <Card>
                  <h2 className="mb-1 font-bold">In the village</h2>
                  <p>{t.example}</p>
                  <h2 className="mb-1 mt-3 font-bold">Try this</h2>
                  <p>{t.activity}</p>
                </Card>
              </div>
              <div className="space-y-4">
                {t.calculator && <Calculator topic={t.name} calc={t.calculator} />}
                {t.check && <Check key={t.name} topic={t.name} check={t.check} />}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
