import { useId, useState } from 'react'
import { useApp } from '../context/AppContext'
import { LanguageSelect, STATUS_META, StatusBadge } from '../components/language'
import { Button, Card, Field, Notice, PageHeader, Select, inputClass } from '../components/ui'
import { downloadText } from '../services/api'
import { db } from '../services/db'
import { speechSupport } from '../services/speech'

const CAP_ORDER = ['text_translation', 'ai_generation', 'speech_to_text', 'text_to_speech', 'pronunciation', 'offline_saved_content', 'offline_generation']
const CAP_SHORT = { text_translation: 'Text translation', ai_generation: 'AI content', speech_to_text: 'Speech-to-text', text_to_speech: 'Text-to-speech', pronunciation: 'Pronunciation', offline_saved_content: 'Offline saved content', offline_generation: 'Offline AI' }

export default function Settings() {
  const { languages, capabilityDefinitions, settings, updateSettings, ttsAvailable, voicesReady, health, translationHealth, catalogue } = useApp()
  const [q, setQ] = useState('')
  const [msg, setMsg] = useState('')
  const ids = { pref: useId(), sec: useId(), grade: useId() }
  const shown = languages.filter((l) => !q || `${l.name} ${l.native_name} ${l.code}`.toLowerCase().includes(q.toLowerCase()))
  const gradeOptions = (catalogue?.academic_levels || []).flatMap((l) => l.classes.map((c) => ({ value: c, label: `Class ${c}` })))

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="My space" title="Language settings">
        Choose your defaults and see exactly which features have been checked for each language.
      </PageHeader>
      <Card>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="My preferred language" htmlFor={ids.pref}><LanguageSelect id={ids.pref} value={settings.preferredLanguage} onChange={(v) => updateSettings({ preferredLanguage: v })} capability="ai_generation" /></Field>
          <Field label="Default second language" htmlFor={ids.sec}><LanguageSelect id={ids.sec} value={settings.secondLanguage} onChange={(v) => updateSettings({ secondLanguage: v })} /></Field>
          <Field label="Default class" htmlFor={ids.grade}><Select id={ids.grade} value={settings.grade} onChange={(v) => updateSettings({ grade: Number(v) })} options={gradeOptions.length ? gradeOptions : [{ value: settings.grade, label: `Class ${settings.grade}` }]} /></Field>
        </div>
        <label className="mt-5 flex items-start gap-3 rounded-xl border border-line p-3">
          <input type="checkbox" className="mt-1" checked={settings.allowUntested} onChange={(e) => updateSettings({ allowUntested: e.target.checked })} />
          <span>
            <span className="font-semibold">Allow languages that have not been tested</span>
            <span className="block text-sm text-ink-800/70">Enables “Not tested” languages (Tamil, Bengali, French …). Output may be poor or wrong; every result will carry a warning. Unavailable features stay disabled.</span>
          </span>
        </label>
      </Card>

      <Card>
        <h2 className="text-xl font-bold">Language capability matrix</h2>
        <div className="mt-2 flex flex-wrap gap-2 text-sm">
          {Object.entries(STATUS_META).map(([k]) => <StatusBadge key={k} status={k} />)}
        </div>
        <ul className="mt-2 space-y-0.5 text-sm text-ink-800/70">
          <li><strong>Verified</strong>: tested and checked by a fluent speaker. <strong>Experimental</strong>: implemented and working, not yet reviewed by a fluent speaker.</li>
          <li><strong>Not tested</strong>: may work through the AI provider but nobody has checked it. <strong>Unavailable</strong>: not implemented.</li>
          <li>“On this device” shows whether your browser has a speech voice / recognition for that language right now.</li>
        </ul>
        <input aria-label="Search languages" className={`${inputClass} mt-3 max-w-sm`} placeholder="Search languages…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Language capability table (scrolls sideways)">
          <table className="w-full min-w-[900px] text-sm">
            <caption className="sr-only">Capability status by language</caption>
            <thead>
              <tr className="border-b border-line text-left">
                <th scope="col" className="py-2 pr-3">Language</th>
                {CAP_ORDER.map((c) => <th key={c} scope="col" className="px-2 py-2" title={capabilityDefinitions[c]}>{CAP_SHORT[c]}</th>)}
                <th scope="col" className="px-2 py-2">On this device</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((l) => (
                <tr key={l.code} className="border-b border-line/60 align-top">
                  <th scope="row" className="py-2 pr-3 text-left font-normal">
                    <span className="font-semibold">{l.native_name}</span><br /><span className="text-ink-800/75">{l.name} · {l.code}</span>
                  </th>
                  {CAP_ORDER.map((c) => <td key={c} className="px-2 py-2"><StatusBadge status={l.capabilities[c]} /></td>)}
                  <td className="px-2 py-2 text-xs">
                    <div>{speechSupport.recognition ? 'Recognition API ✓' : 'No recognition API'}</div>
                    <div>{!voicesReady ? 'Checking voices…' : ttsAvailable(l.code) ? 'Voice installed ✓' : 'No voice installed'}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <h2 className="text-xl font-bold">Data on this device</h2>
        <p className="mt-1 text-sm text-ink-800/70">Saved materials, quiz scores and translation flags are stored only in this browser. Uploaded documents are not stored by the server.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={async () => { const f = await db.listFeedback(); downloadText(JSON.stringify(f, null, 2), 'bhasha-ai-translation-flags.json', 'application/json'); setMsg(`Exported ${f.length} translation flag(s).`) }}>⬇ Export translation flags</Button>
          <Button variant="danger" size="sm" onClick={async () => { if (window.confirm('Delete ALL saved materials, quiz scores and flags from this device? This cannot be undone.')) { await db.clearAll(); setMsg('All local data deleted.') } }}>Delete all local data</Button>
        </div>
        {msg && <Notice kind="success" className="mt-3">{msg}</Notice>}
        <p className="mt-4 text-xs text-ink-800/75">
          Learning service: {health ? `AI ${health.ai.configured ? `${health.ai.provider} · ${health.ai.model}` : 'not configured'} · OCR ${health.ocr.available ? health.ocr.languages.join(', ') : 'not installed'}` : 'not reachable'}
          {' · '}Translation service: {translationHealth ? `AI ${translationHealth.ai.configured ? `${translationHealth.ai.provider} · ${translationHealth.ai.model}` : 'not configured'}` : 'not reachable'}
          {' · '}<a href="/status" className="underline">Service status</a>
        </p>
      </Card>
    </div>
  )
}
