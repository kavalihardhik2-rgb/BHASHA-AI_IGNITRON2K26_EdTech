import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { SpeakButton } from '../components/common'
import { LanguageSelect } from '../components/language'
import { Button, Card, ErrorNotice, Notice, PageHeader, Spinner, Tabs, inputClass } from '../components/ui'
import { api } from '../services/api'
import ThreeViewer from '../components/ThreeViewer'
import { ChallengePanel } from '../components/Challenges'

// ---------------------------------------------------------------- viewer choice
const ENGINE_KEY = 'bhasha.viewer'
function useEngine() {
  const [engine, setEngineState] = useState(() => {
    try { return localStorage.getItem(ENGINE_KEY) || 'three' } catch { return 'three' }
  })
  const setEngine = (e) => { setEngineState(e); try { localStorage.setItem(ENGINE_KEY, e) } catch { /* not saved */ } }
  return [engine, setEngine]
}

// Three.js by default; the classic model-viewer when chosen (it also offers "View in your room" AR on phones).
function Viewer({ engine = 'three', ...props }) {
  if (engine === 'classic') return <ClassicMV {...props} />
  return <ThreeViewer {...props} />
}

function ClassicMV(props) {
  const { ready, failed } = useModelViewer()
  if (failed) return <Notice kind="warning">The classic viewer could not load. Switch back to the Three.js viewer.</Notice>
  if (!ready) return <Spinner label="Loading the classic viewer…" />
  return <ClassicViewer {...props} />
}

function EngineSwitch({ engine, setEngine }) {
  return (
    <div className="inline-flex rounded-lg border border-line bg-white p-0.5 text-sm" role="radiogroup" aria-label="3D viewer">
      {[['three', 'Three.js viewer'], ['classic', 'Classic viewer with AR']].map(([v, l]) => (
        <button key={v} role="radio" aria-checked={engine === v} onClick={() => setEngine(v)}
          className={`rounded-md px-3 py-1 font-semibold ${engine === v ? 'bg-ink-900 text-white' : 'text-ink-900'}`}>{l}</button>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- helpers
// The 3D library (~1 MB) is loaded only when this page is opened, so other pages stay fast.
let mvPromise = null
function useModelViewer() {
  const [ready, setReady] = useState(() => typeof customElements !== 'undefined' && !!customElements.get('model-viewer'))
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (ready) return
    mvPromise = mvPromise || import('@google/model-viewer')
    mvPromise.then(() => setReady(true)).catch(() => { mvPromise = null; setFailed(true) })
  }, [ready])
  return { ready, failed }
}

const posStr = (p) => `${p[0]}m ${p[1]}m ${p[2]}m`
const normStr = (n) => `${n[0]}m ${n[1]}m ${n[2]}m`
const cacheKey = (id, lang) => `bhasha.3d.${id}.${lang}`

function readCache(id, lang) {
  try {
    return JSON.parse(localStorage.getItem(cacheKey(id, lang)) || 'null')
  } catch {
    return null
  }
}
function writeCache(id, lang, value) {
  try {
    localStorage.setItem(cacheKey(id, lang), JSON.stringify(value))
  } catch {
    /* storage full: translation just isn't cached */
  }
}

// Camera looks at a hotspot from the direction its normal points, zoomed in a little.
function orbitFor(normal) {
  const [x, y, z] = normal
  const theta = Math.atan2(x, z)
  const phi = Math.acos(Math.max(-1, Math.min(1, y)))
  return `${theta}rad ${Math.min(Math.max(phi, 0.35), 2.8)}rad auto`
}

// Classic viewer: Google <model-viewer> with numbered hotspots and AR. Kept as the fallback while Three.js becomes
// the main viewer (PRD 9.1: migrate incrementally, keep a working fallback).
function ClassicViewer({ src, hotspots, selected, onSelect, initialOrbit, label, onLoadState, autoRotate }) {
  const ref = useRef(null)
  const [state, setState] = useState('loading')

  useEffect(() => {
    const mv = ref.current
    if (!mv) return
    const onLoad = () => { setState('ready'); onLoadState?.('ready') }
    const onError = () => { setState('error'); onLoadState?.('error') }
    mv.addEventListener('load', onLoad)
    mv.addEventListener('error', onError)
    setState('loading')
    return () => {
      mv.removeEventListener('load', onLoad)
      mv.removeEventListener('error', onError)
    }
  }, [src])

  useEffect(() => {
    const mv = ref.current
    if (!mv || state !== 'ready') return
    const h = hotspots.find((x) => x.id === selected)
    if (h) {
      mv.cameraTarget = posStr(h.position)
      mv.cameraOrbit = orbitFor(h.normal)
      mv.fieldOfView = '22deg'
    } else {
      mv.cameraTarget = 'auto auto auto'
      mv.cameraOrbit = initialOrbit || '0deg 75deg auto'
      mv.fieldOfView = 'auto'
    }
  }, [selected, state, hotspots, initialOrbit])

  return (
    <div className="relative overflow-hidden rounded-2xl bg-ink-950">
      <model-viewer
        ref={ref}
        src={src}
        alt={label}
        camera-controls=""
        touch-action="pan-y"
        interaction-prompt="auto"
        shadow-intensity="0.7"
        exposure="1.05"
        environment-image="neutral"
        camera-orbit={initialOrbit || '0deg 75deg auto'}
        interpolation-decay="120"
        {...(autoRotate ? { 'auto-rotate': '' } : {})}
        ar=""
        ar-modes="webxr scene-viewer quick-look"
        style={{ width: '100%', height: 'min(62vh, 520px)', minHeight: 340, background: 'transparent' }}
      >
        {hotspots.map((h, i) => (
          <button
            key={h.id}
            slot={`hotspot-${h.id}`}
            data-position={posStr(h.position)}
            data-normal={normStr(h.normal)}
            data-visibility-attribute="visible"
            onClick={() => onSelect(h.id)}
            aria-label={`${i + 1}: ${h.label}`}
            className={`hotspot flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-bold shadow-lg transition-transform ${
              selected === h.id ? 'scale-125 border-white bg-marigold-400 text-ink-950' : 'border-white bg-ink-900/85 text-white hover:bg-ink-700'
            }`}
          >
            {i + 1}
          </button>
        ))}
        <button slot="ar-button" className="absolute bottom-3 right-3 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-ink-900">
          View in your room (AR)
        </button>
      </model-viewer>
      {state === 'loading' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-white">
          <Spinner label="Loading 3D model…" />
        </div>
      )}
      {state === 'ready' && (
        <p className="pointer-events-none absolute left-3 top-3 rounded-md bg-ink-950/60 px-2 py-1 text-xs text-white/85">
          Drag to turn · pinch or scroll to zoom · tap a number
        </p>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- library
// Library cards show an icon, not a live 3D preview: nothing heavy downloads until a model is opened (rural-first).
const SUBJECT_ICON = { Chemistry: '⚗', Biology: '🧬', Physics: '⚛', 'Science / Geography': '🪐', 'Geography / Science': '🌍' }

function Library() {
  const [models, setModels] = useState(null)
  const [error, setError] = useState(null)
  const [q, setQ] = useState('')
  const [result, setResult] = useState(null)
  const navigate = useNavigate()
  const searchId = useId()

  useEffect(() => {
    api.models3d().then((d) => setModels(d.models)).catch(setError)
  }, [])

  const search = async (e) => {
    e.preventDefault()
    if (!q.trim()) return
    try {
      const r = await api.search3d(q.trim())
      const [top, second] = r.matches
      if (top && (!second || top.score >= 2 * second.score)) navigate(`/explore3d/${top.id}`)
      else setResult(r)
    } catch (err) {
      setError(err)
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <form onSubmit={search} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <label htmlFor={searchId} className="flex-1">
            <span className="mb-1 block text-sm font-semibold">Find a model for your topic</span>
            <input id={searchId} className={inputClass} value={q} onChange={(e) => { setQ(e.target.value); setResult(null) }}
              placeholder="e.g. structure of the atom, DNA, layers of the earth" />
          </label>
          <Button type="submit" disabled={!q.trim()}>Find</Button>
        </form>
        {result && (
          result.matches.length ? (
            <p className="mt-3 text-sm">Best matches: {result.matches.map((m, i) => (
              <span key={m.id}>{i > 0 && ', '}<Link className="font-semibold underline" to={`/explore3d/${m.id}`}>{m.title}</Link></span>
            ))}</p>
          ) : (
            <Notice kind="info" className="mt-3">{result.message} Try one of the models below.</Notice>
          )
        )}
      </Card>
      <ErrorNotice error={error} />
      {!models && !error && <Spinner label="Loading models…" />}
      {models && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {models.map((m) => (
            <li key={m.id}>
              <Link to={`/explore3d/${m.id}`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white hover:border-ink-600">
                <span className="flex h-28 items-center justify-center bg-ink-950 text-5xl" aria-hidden="true">{SUBJECT_ICON[m.subject] || '◈'}</span>
                <span className="flex flex-1 flex-col p-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-marigold-600">{m.subject} · Class {m.classes[0]}–{m.classes[m.classes.length - 1]}</span>
                  <span className="mt-1 font-display text-lg font-bold text-ink-900 group-hover:underline">{m.title}</span>
                  <span className="text-sm text-ink-800/75">{m.summary}</span>
                  <span className="mt-auto pt-2 text-xs text-ink-800/75">{m.hotspot_count} parts to explore</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- one model
function ModelExplorer({ id }) {
  const { settings, translationReady: aiReady, getLang, canUse } = useApp()
  const [engine, setEngine] = useEngine()
  const [model, setModel] = useState(null)
  const [error, setError] = useState(null)
  const [selected, setSelected] = useState(null)
  const [visited, setVisited] = useState(() => new Set())
  const [showMore, setShowMore] = useState(false)
  const [lang, setLang] = useState(() => (canUse(settings.preferredLanguage, 'text_translation') ? settings.preferredLanguage : 'en'))
  const [text, setText] = useState(null) // translated text, or null for English
  const [trBusy, setTrBusy] = useState(false)
  const [trError, setTrError] = useState(null)
  const [trMeta, setTrMeta] = useState(null)
  const [autoRotate, setAutoRotate] = useState(false)
  const [viewState, setViewState] = useState('loading')
  const langId = useId()
  const requestNo = useRef(0) // only the newest language request may update the screen

  useEffect(() => {
    setModel(null)
    setSelected(null)
    setVisited(new Set())
    api.model3d(id).then(setModel).catch(setError)
  }, [id])

  // Load or request the translation of the short insights.
  const loadTranslation = useCallback(async (target) => {
    const mine = ++requestNo.current
    const current = () => mine === requestNo.current
    setTrError(null)
    setTrBusy(false)
    if (target === 'en') { setText(null); setTrMeta(null); return }
    const cached = readCache(id, target)
    if (cached) { setText(cached.text); setTrMeta(cached.meta); return }
    if (!aiReady) { setText(null); setTrError(new Error('Translations need the translation service and an internet connection. Showing English.')); return }
    setTrBusy(true)
    try {
      const r = await api.translate3d(id, { language: target, grade: settings.grade || 8, allow_untested: settings.allowUntested })
      writeCache(id, target, { text: r.text, meta: r.meta })
      if (!current()) return
      setText(r.text)
      setTrMeta(r.meta)
    } catch (e) {
      if (!current()) return
      setText(null)
      setTrError(e)
    } finally {
      if (current()) setTrBusy(false)
    }
  }, [id, aiReady, settings.grade, settings.allowUntested])

  useEffect(() => { if (model) loadTranslation(lang) }, [model, lang, loadTranslation])

  const view = useMemo(() => {
    if (!model) return null
    if (!text) return model
    return {
      ...model, title: text.title, summary: text.summary, note: text.note,
      hotspots: model.hotspots.map((h, i) => ({ ...h, ...text.hotspots[i], position: h.position, normal: h.normal })),
      questions: model.questions.map((qq, i) => ({ ...qq, question: text.questions[i].question, options: text.questions[i].options })),
    }
  }, [model, text])

  if (error) return <ErrorNotice error={error} />
  if (!view) return <Spinner label="Loading model…" />

  const hs = view.hotspots
  const idx = hs.findIndex((h) => h.id === selected)
  const current = idx >= 0 ? hs[idx] : null
  const shownLang = text ? lang : 'en'
  const select = (hid) => {
    setSelected(hid)
    setShowMore(false)
    if (hid) setVisited((v) => new Set(v).add(hid))
  }
  const step = (d) => select(hs[(idx + d + hs.length) % hs.length].id)

  return (
    <div className="space-y-4">
      <Link to="/explore3d" className="text-sm font-semibold text-ink-700 underline">← All 3D models</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-marigold-600">{model.subject} · Class {model.classes[0]}–{model.classes[model.classes.length - 1]}</p>
          <h1 className="text-3xl font-bold text-ink-900" lang={getLang(shownLang)?.bcp47}>{view.title}</h1>
          <p className="text-ink-800/80" lang={getLang(shownLang)?.bcp47}>{view.summary}</p>
        </div>
        <div className="w-full sm:w-64">
          <label htmlFor={langId} className="mb-1 block text-sm font-semibold">Language</label>
          <LanguageSelect id={langId} value={lang} onChange={setLang} capability="text_translation" />
        </div>
      </div>
      {trBusy && <Notice kind="info"><Spinner small /> Translating the labels…</Notice>}
      {trError && <Notice kind="warning">{trError.message}</Notice>}

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="space-y-3">
          <Viewer engine={engine} key={engine} src={model.file} hotspots={hs} selected={selected} onSelect={select} initialOrbit={model.camera_orbit}
            label={model.title} onLoadState={setViewState} autoRotate={autoRotate && !selected} />
          <EngineSwitch engine={engine} setEngine={setEngine} />
          {viewState === 'error' && (
            <Notice kind="warning">This device could not show the 3D model. You can still explore every part using the list.</Notice>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => step(-1)} aria-label="Previous part">◀ Back</Button>
            <Button variant="accent" onClick={() => (selected ? step(1) : select(hs[0].id))}>{selected ? 'Next part ▶' : '▶ Start guided tour'}</Button>
            <Button variant="ghost" onClick={() => select(null)}>Show whole model</Button>
            <label className="ml-auto inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={autoRotate} onChange={(e) => setAutoRotate(e.target.checked)} /> Spin</label>
          </div>
          <div className="flex flex-wrap gap-2" role="list" aria-label="Parts of the model">
            {hs.map((h, i) => (
              <button key={h.id} role="listitem" onClick={() => select(h.id)} lang={getLang(shownLang)?.bcp47}
                className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3 py-1 text-sm ${selected === h.id ? 'border-ink-900 bg-ink-900 text-white' : visited.has(h.id) ? 'border-leaf-600 bg-leaf-100/60' : 'border-line bg-white hover:bg-ink-50'}`}>
                <span className="font-bold">{i + 1}</span>{h.label}{visited.has(h.id) && selected !== h.id && <span aria-label="explored">✓</span>}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <Card className="min-h-52">
            {current ? (
              <div lang={getLang(shownLang)?.bcp47} aria-live="polite">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-marigold-400 text-lg font-bold text-ink-950">{idx + 1}</span>
                  <h2 className="text-xl font-bold leading-tight">{current.label}</h2>
                </div>
                <p className="mt-3 text-lg leading-snug">{current.insight}</p>
                {current.more && (
                  showMore ? <p className="mt-2 rounded-lg bg-ink-50 p-2 text-[15px]">{current.more}</p>
                    : <button className="mt-2 text-sm font-semibold text-ink-700 underline" onClick={() => setShowMore(true)}>Tell me more</button>
                )}
                <div className="mt-3"><SpeakButton text={`${current.label}. ${current.insight}${showMore && current.more ? ' ' + current.more : ''}`} language={shownLang} /></div>
              </div>
            ) : (
              <div className="text-ink-800/80">
                <p className="font-display text-xl font-semibold text-ink-900">Tap a number on the model</p>
                <p className="mt-1">Or press <strong>Start guided tour</strong> to visit each part in order.</p>
              </div>
            )}
            <div className="mt-4">
              <div className="h-2 overflow-hidden rounded-full bg-ink-50" aria-hidden="true">
                <div className="h-full bg-leaf-600 transition-all" style={{ width: `${(visited.size / hs.length) * 100}%` }} />
              </div>
              <p className="mt-1 text-xs text-ink-800/70">{visited.size} of {hs.length} parts explored</p>
            </div>
          </Card>
          <Quiz questions={view.questions} hotspots={hs} onShow={select} lang={getLang(shownLang)?.bcp47} />
          <ChallengePanel key={`${model.id}-${shownLang}`} modelId={model.id} hotspots={hs} questions={view.questions} lang={getLang(shownLang)?.bcp47} selected={selected} onShow={select} />
          {view.note && <p className="text-xs text-ink-800/70" lang={getLang(shownLang)?.bcp47}>ⓘ {view.note}</p>}
          {trMeta && <p className="text-xs text-ink-800/75">Labels translated by AI ({trMeta.provider} · {trMeta.model}), not yet reviewed by a fluent speaker.</p>}
        </div>
      </div>
    </div>
  )
}

function Quiz({ questions, hotspots, onShow, lang }) {
  const [i, setI] = useState(0)
  const [chosen, setChosen] = useState(null)
  const [score, setScore] = useState(0)
  const done = i >= questions.length
  const qq = questions[i]
  return (
    <Card>
      <p className="text-sm font-bold uppercase tracking-wider text-marigold-600">Did you get it?</p>
      {done ? (
        <div className="mt-2">
          <p className="font-display text-3xl font-bold">{score} / {questions.length}</p>
          <Button className="mt-2" size="sm" variant="secondary" onClick={() => { setI(0); setChosen(null); setScore(0) }}>Try again</Button>
        </div>
      ) : (
        <div className="mt-2" lang={lang}>
          <p className="font-semibold">{qq.question}</p>
          <div className="mt-2 grid gap-2">
            {qq.options.map((o, k) => {
              let cls = 'border-line bg-white hover:bg-ink-50'
              if (chosen != null) cls = k === qq.answer ? 'border-leaf-600 bg-leaf-100/60' : k === chosen ? 'border-brick-700 bg-brick-100/50' : 'border-line opacity-60'
              return (
                <button key={k} disabled={chosen != null} className={`min-h-11 rounded-xl border-2 px-3 py-2 text-left ${cls}`}
                  onClick={() => { setChosen(k); if (k === qq.answer) setScore((s) => s + 1) }}>
                  {o}{chosen != null && k === qq.answer && ' ✓'}
                </button>
              )
            })}
          </div>
          {chosen != null && (
            <div className="mt-2 flex flex-wrap items-center gap-2" aria-live="polite">
              <span className={`font-semibold ${chosen === qq.answer ? 'text-leaf-700' : 'text-brick-700'}`}>{chosen === qq.answer ? 'Correct!' : 'Not quite.'}</span>
              {hotspots.some((h) => h.id === qq.hotspot) && <Button size="sm" variant="ghost" onClick={() => onShow(qq.hotspot)}>Show me on the model</Button>}
              <Button size="sm" onClick={() => { setI(i + 1); setChosen(null) }}>{i + 1 < questions.length ? 'Next question' : 'See score'}</Button>
            </div>
          )}
        </div>
      )}
    </Card>
  )
}

// ---------------------------------------------------------------- shapes lab
function ShapesLab() {
  const [engine] = useEngine()
  const [meta, setMeta] = useState(null)
  const [shape, setShape] = useState('cylinder')
  const [dims, setDims] = useState({})
  const [info, setInfo] = useState(null)
  const [error, setError] = useState(null)
  const [selected, setSelected] = useState(null)
  const timer = useRef(null)
  const latest = useRef(0)

  useEffect(() => { api.models3d().then((d) => setMeta(d)).catch(setError) }, [])
  useEffect(() => { if (meta) setDims({ ...meta.shapes[shape].defaults }) }, [meta, shape])
  useEffect(() => {
    if (!meta || !Object.keys(dims).length) return
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      const mine = ++latest.current
      api.solid3d(shape, dims)
        .then((r) => { if (mine === latest.current) { setInfo(r); setError(null) } })
        .catch((e) => { if (mine === latest.current) setError(e) })
    }, 250)
    return () => clearTimeout(timer.current)
  }, [shape, dims, meta])

  if (!meta) return error ? <ErrorNotice error={error} /> : <Spinner label="Loading…" />
  const s = meta.shapes[shape]
  const unitLabel = (name) => (name.toLowerCase().includes('volume') ? 'cubic units' : name.toLowerCase().includes('area') ? 'square units' : 'units')

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Shape">
        {Object.entries(meta.shapes).map(([k, v]) => (
          <button key={k} role="radio" aria-checked={shape === k} onClick={() => { setShape(k); setSelected(null) }}
            className={`min-h-10 rounded-full border px-4 py-1.5 font-semibold ${shape === k ? 'border-ink-900 bg-ink-900 text-white' : 'border-line bg-white hover:bg-ink-50'}`}>{v.title}</button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div>
          {info ? (
            <Viewer engine={engine} key={`${shape}-${engine}`} src={info.file} hotspots={info.hotspots} selected={selected} onSelect={setSelected}
              initialOrbit="30deg 70deg auto" label={s.title} />
          ) : <Spinner label="Building shape…" />}
          {selected && info && (
            <Card className="mt-3">
              <p className="font-bold">{info.hotspots.find((h) => h.id === selected)?.label}</p>
              <p>{info.hotspots.find((h) => h.id === selected)?.insight}</p>
            </Card>
          )}
        </div>
        <div className="space-y-4">
          <Card>
            <p className="mb-2 text-sm font-bold uppercase tracking-wider text-marigold-600">Change the size</p>
            {Object.entries(s.params).map(([p, name]) => (
              <label key={p} className="mb-3 block">
                <span className="flex justify-between text-sm font-semibold"><span>{name} ({p})</span><span>{dims[p] ?? ''}</span></span>
                <input type="range" min={meta.limits[0]} max={meta.limits[1]} step="0.5" value={dims[p] ?? s.defaults[p]} className="w-full accent-[#1f1d4d]"
                  onChange={(e) => setDims((d) => ({ ...d, [p]: Number(e.target.value) }))} />
              </label>
            ))}
          </Card>
          <ErrorNotice error={error} />
          {info && (
            <Card>
              <p className="mb-2 text-sm font-bold uppercase tracking-wider text-marigold-600">Measurements</p>
              <table className="w-full text-sm">
                <tbody>
                  {info.properties.map((p) => (
                    <tr key={p.name} className="border-b border-line/70 last:border-0">
                      <th scope="row" className="py-2 pr-2 text-left font-semibold">{p.name}<span className="block font-normal text-ink-800/75">{p.formula}</span></th>
                      <td className="py-2 text-right"><span className="text-lg font-bold">{p.value}</span> <span className="text-xs text-ink-800/75">{unitLabel(p.name)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-ink-800/75">Calculated with the standard formulas, using π = 3.14159…, rounded to 2 decimals.</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- page
export default function Explore3D() {
  const { id } = useParams()
  const [tab, setTab] = useState('models')
  if (id) return <ModelExplorer id={id} />
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Learn by seeing" title="3D Explore">
        Turn, zoom and tap real-looking 3D models. Each part has one short idea you can read or listen to in your language.
      </PageHeader>
      <Tabs label="3D Explore section" value={tab} onChange={setTab}
        tabs={[{ value: 'models', label: 'Models' }, { value: 'shapes', label: 'Shapes lab (maths)' }]} />
      {tab === 'models' ? <Library /> : <ShapesLab />}
    </div>
  )
}

// Small link used elsewhere (e.g. on a lesson): shows "See it in 3D" only when a matching model exists.
export function See3DLink({ topic, subject }) {
  const [match, setMatch] = useState(null)
  useEffect(() => {
    let alive = true
    const q = [topic, subject].filter(Boolean).join(' ')
    if (!q.trim()) return
    api.search3d(q).then((r) => alive && setMatch(r.matches[0] || null)).catch(() => {})
    return () => { alive = false }
  }, [topic, subject])
  if (!match) return null
  return (
    <Link to={`/explore3d/${match.id}`} className="inline-flex min-h-9 items-center gap-2 rounded-xl bg-leaf-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-leaf-700">
      See it in 3D: {match.title}
    </Link>
  )
}

