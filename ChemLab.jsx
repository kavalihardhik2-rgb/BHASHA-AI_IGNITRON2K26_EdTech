import { useEffect, useState } from 'react'
import { fmt } from '../components/stem'
import { Button, Card, ErrorNotice, Field, PageHeader, Select, Spinner, Tabs, inputClass } from '../components/ui'
import { api } from '../services/api'

const CAT_COLOUR = {
  'Reactive non-metal': 'bg-leaf-100', 'Noble gas': 'bg-ink-100', 'Alkali metal': 'bg-brick-100', 'Alkaline earth metal': 'bg-marigold-100',
  Metalloid: 'bg-teal-100', Halogen: 'bg-lime-100', 'Transition metal': 'bg-sky-100', 'Post-transition metal': 'bg-slate-200',
  Lanthanide: 'bg-pink-100', Actinide: 'bg-rose-100',
}

function Balancer() {
  const [eq, setEq] = useState('CH4 + O2 -> CO2 + H2O')
  const [out, setOut] = useState(null)
  const [error, setError] = useState(null)
  return (
    <Card className="space-y-3">
      <h2 className="text-xl font-bold">Balance a chemical equation</h2>
      <form className="flex flex-wrap items-end gap-3" onSubmit={async (e) => {
        e.preventDefault()
        setError(null)
        try { setOut(await api.balance(eq)) } catch (err) { setOut(null); setError(err) }
      }}>
        <Field label="Equation (use -> or =)" htmlFor="eq" className="min-w-72 flex-1">
          <input id="eq" className={`${inputClass} font-mono`} value={eq} onChange={(e) => setEq(e.target.value)} maxLength={200} />
        </Field>
        <Button type="submit">Balance</Button>
      </form>
      <ErrorNotice error={error} />
      {out && (
        <div>
          <p className="text-2xl font-bold">{out.balanced}</p>
          <table className="mt-2 text-sm">
            <thead><tr><th className="pr-4 text-left">Element</th><th className="pr-4">Left</th><th>Right</th></tr></thead>
            <tbody>{out.atoms.map((a) => <tr key={a.element}><td className="pr-4">{a.element}</td><td className="pr-4 text-center">{a.left}</td><td className="text-center">{a.right}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </Card>
  )
}

function PeriodicTable() {
  const [els, setEls] = useState(null)
  const [sel, setSel] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    api.elements().then((r) => { setEls(r.elements); setSel(r.elements[5]) }).catch(setError)
  }, [])
  if (error) return <ErrorNotice error={error} />
  if (!els) return <Spinner label="Loading elements" />
  return (
    <Card className="space-y-4">
      <h2 className="text-xl font-bold">Periodic table</h2>
      <div className="overflow-x-auto" role="region" aria-label="Periodic table" tabIndex={0}>
        <div className="grid min-w-[760px] gap-0.5" style={{ gridTemplateColumns: 'repeat(18, minmax(0, 1fr))' }}>
          {els.map((e) => (
            <button key={e.z} onClick={() => setSel(e)} aria-pressed={sel?.z === e.z} aria-label={`${e.name}, atomic number ${e.z}`}
              className={`rounded p-0.5 text-center text-[11px] leading-tight ${CAT_COLOUR[e.category] || 'bg-white'} ${sel?.z === e.z ? 'ring-2 ring-ink-900' : ''}`}
              style={{ gridColumn: e.col, gridRow: e.row }}>
              <span className="block text-[9px]">{e.z}</span>
              <span className="block font-bold">{e.symbol}</span>
            </button>
          ))}
        </div>
      </div>
      {sel && (
        <div className="rounded-xl bg-ink-50 p-4">
          <p className="text-2xl font-bold">{sel.name} ({sel.symbol})</p>
          <p className="text-sm">Atomic number {sel.z} · mass {sel.mass} · {sel.category} · group {sel.group ?? '–'}, period {sel.period}</p>
          <p className="mt-1 text-sm">Electron configuration: <span className="font-mono">{sel.config}</span> (shells {sel.shells.join(', ')})</p>
          <p className="mt-2"><strong>Uses:</strong> {sel.uses}</p>
          <p><strong>Fact:</strong> {sel.fact}</p>
        </div>
      )}
    </Card>
  )
}

function Solver() {
  const [libs, setLibs] = useState(null)
  const [lib, setLib] = useState('physics')
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [known, setKnown] = useState({})
  const [out, setOut] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    api.formulas().then((r) => setLibs(r.libraries)).catch(setError)
  }, [])
  const formula = libs?.[lib]?.find((f) => f.name === name) || libs?.[lib]?.[0]
  useEffect(() => {
    if (!formula) return
    setName(formula.name)
    setTarget(formula.variables[0].symbol)
    setKnown(Object.fromEntries(formula.variables.map((v) => [v.symbol, v.default])))
    setOut(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lib, formula?.name])
  if (error && !libs) return <ErrorNotice error={error} />
  if (!libs || !formula) return <Spinner label="Loading formulas" />
  return (
    <Card className="space-y-3">
      <h2 className="text-xl font-bold">Formula solver, step by step</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Subject" htmlFor="fs-lib"><Select id="fs-lib" value={lib} onChange={(v) => { setLib(v); setName('') }} options={[{ value: 'physics', label: 'Physics' }, { value: 'chemistry', label: 'Chemistry' }, { value: 'math', label: 'Maths' }]} /></Field>
        <Field label="Formula" htmlFor="fs-name"><Select id="fs-name" value={formula.name} onChange={setName} options={libs[lib].map((f) => ({ value: f.name, label: f.name }))} /></Field>
        <Field label="Find" htmlFor="fs-target"><Select id="fs-target" value={target} onChange={(v) => { setTarget(v); setOut(null) }} options={formula.variables.map((v) => ({ value: v.symbol, label: `${v.symbol}: ${v.description}` }))} /></Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {formula.variables.filter((v) => v.symbol !== target).map((v) => (
          <Field key={v.symbol} label={`${v.symbol}: ${v.description}${v.unit ? ` (${v.unit})` : ''}`} htmlFor={`fs-${v.symbol}`}>
            <input id={`fs-${v.symbol}`} type="number" step="any" className={inputClass} value={known[v.symbol] ?? ''} onChange={(e) => setKnown({ ...known, [v.symbol]: e.target.value })} />
          </Field>
        ))}
      </div>
      <Button onClick={async () => {
        setError(null)
        try {
          const k = Object.fromEntries(formula.variables.filter((v) => v.symbol !== target).map((v) => [v.symbol, Number(known[v.symbol])]))
          setOut(await api.solveFormula({ library: lib, name: formula.name, target, known: k }))
        } catch (e) { setOut(null); setError(e) }
      }}>Solve</Button>
      <ErrorNotice error={error} />
      {out && (
        <div className="rounded-xl bg-ink-50 p-3">
          <ol className="list-decimal pl-5 text-sm">{out.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          <p className="mt-2 text-xl font-bold">{target} = {out.results.map(fmt).join(' or ')} {out.unit}</p>
          {out.results.length > 1 && <p className="text-xs">Two mathematical answers. Choose the one that makes physical sense.</p>}
        </div>
      )}
    </Card>
  )
}

export default function ChemLab() {
  const [tab, setTab] = useState('balance')
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="STEM Lab" title="Chemistry and formula tools">
        Balance equations, explore all 118 elements and solve physics, chemistry and maths formulas step by step.
        These tools use exact calculation, not AI.
      </PageHeader>
      <Tabs label="Tool" value={tab} onChange={setTab} tabs={[{ value: 'balance', label: 'Equation balancer' }, { value: 'table', label: 'Periodic table' }, { value: 'solver', label: 'Formula solver' }]} />
      {tab === 'balance' ? <Balancer /> : tab === 'table' ? <PeriodicTable /> : <Solver />}
    </div>
  )
}
