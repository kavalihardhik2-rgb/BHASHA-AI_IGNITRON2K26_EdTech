import { useState } from 'react'
import { Button, Card, PageHeader } from '../components/ui'
import { useApp } from '../context/AppContext'
import { api } from '../services/api'
import { translationApi } from '../services/translationApi'

const when = (t) => (t ? new Date(t * 1000).toLocaleString() : 'never')

function Row({ label, children }) {
  return (
    <div className="flex flex-wrap justify-between gap-2 border-b border-line/60 py-1.5 text-sm">
      <dt className="text-ink-800/80">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  )
}

function ServiceCard({ title, port, folder, state, health, onProbe, probing, extra }) {
  const check = health?.ai_check
  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">{title}</h2>
        <span className={`rounded-full px-3 py-1 text-sm font-bold ${state === 'up' ? 'bg-leaf-100 text-leaf-800' : state === 'down' ? 'bg-brick-100 text-brick-800' : 'bg-ink-100'}`}>
          {state === 'up' ? 'Reachable' : state === 'down' ? 'Not reachable' : 'Checking'}
        </span>
      </div>
      {state === 'down' ? (
        <p className="text-sm">Start it from <code>{folder}</code> with <code>uvicorn app.main:app --port {port}</code>.</p>
      ) : health ? (
        <dl>
          <Row label="Version">{health.version}</Row>
          <Row label="AI provider configured">{health.ai.configured ? `${health.ai.provider} · ${health.ai.model}` : 'No'}</Row>
          <Row label="AI connection check">
            {check ? (check.reachable ? `Working (${check.latency_ms} ms, ${when(check.checked_at)})` : `Failed: ${check.error?.code}`) : 'Not checked yet'}
          </Row>
          <Row label="AI calls since start">{health.usage.calls} ({health.usage.errors} failed)</Row>
          <Row label="Last successful AI call">{when(health.usage.last_success)}</Row>
          <Row label="Last error">{health.usage.last_error ? `${health.usage.last_error.code} (${when(health.usage.last_error.at)})` : 'none'}</Row>
          <Row label="Median AI latency">{health.usage.median_latency_ms ? `${health.usage.median_latency_ms} ms` : '–'}</Row>
          {extra}
        </dl>
      ) : null}
      {state === 'up' && (
        <Button variant="secondary" size="sm" loading={probing} onClick={onProbe}>Check the AI connection now</Button>
      )}
      <p className="text-xs text-ink-800/75">
        "Configured" only means a key is present. The connection check makes one tiny real AI request (cached for five minutes), so a
        green result means the key, model and network actually work.
      </p>
    </Card>
  )
}

export default function Status() {
  const { services, health, translationHealth, refresh, languages } = useApp()
  const [tProbe, setTProbe] = useState(null)
  const [eProbe, setEProbe] = useState(null)
  const [busy, setBusy] = useState('')
  const target = languages.filter((l) => l.target_release)
  const caps = ['text_translation', 'speech_to_text', 'text_to_speech', 'language_detection', 'glossary']
  const label = { verified: 'Verified', experimental: 'Experimental', not_tested: 'Untested', unavailable: 'Disabled' }
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Diagnostics" title="Service status">
        BHASHA AI runs as two separate backends. Each one can be up while the other is down. No keys or student content are shown here.
      </PageHeader>
      <div className="grid gap-4 lg:grid-cols-2">
        <ServiceCard title="Translation service (Phase 1)" port={8001} folder="backend/phase1_translation" state={services.translation}
          health={tProbe || translationHealth} probing={busy === 't'}
          onProbe={async () => { setBusy('t'); try { setTProbe(await translationApi.health(true)) } finally { setBusy('') } }} />
        <ServiceCard title="Learning service (Phase 2)" port={8002} folder="backend/phase2_education" state={services.education}
          health={eProbe || health} probing={busy === 'e'}
          onProbe={async () => { setBusy('e'); try { setEProbe(await api.health(true)) } finally { setBusy('') } }}
          extra={health && <>
            <Row label="OCR for scanned pages">{health.ocr.available ? health.ocr.languages.join(', ') : 'not installed'}</Row>
            <Row label="Translation service seen from here">{health.translation_service?.reachable ? 'reachable' : 'not reachable'}</Row>
          </>} />
      </div>
      <Button variant="secondary" onClick={refresh}>Refresh</Button>
      <Card>
        <h2 className="mb-2 text-xl font-bold">Target languages and what each can do</h2>
        <div className="overflow-x-auto" role="region" aria-label="Language capability matrix" tabIndex={0}>
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead><tr className="border-b border-line"><th className="py-2 pr-3">Language</th>{caps.map((c) => <th key={c} className="py-2 pr-3">{c.replaceAll('_', ' ')}</th>)}</tr></thead>
            <tbody>
              {target.map((l) => (
                <tr key={l.code} className="border-b border-line/60">
                  <td className="py-1.5 pr-3 font-semibold">{l.name}</td>
                  {caps.map((c) => <td key={c} className="py-1.5 pr-3">{label[l.capabilities[c]] || '–'}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-ink-800/75">Nothing is marked Verified until a live test and a fluent-speaker review have been recorded. Speech depends on the browser and the device's installed voices.</p>
      </Card>
    </div>
  )
}
