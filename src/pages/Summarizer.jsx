import { useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { AIMeta, AIRequired, Markdown, SaveButton, SpeakButton } from '../components/common'
import { LanguageSelect } from '../components/language'
import { Button, Card, CopyButton, ErrorNotice, Field, Notice, PageHeader, Select, Tabs, inputClass } from '../components/ui'
import { api, downloadText } from '../services/api'

export const FORMATS = [
  ['short', 'Short summary', 'Only the most important ideas, briefly'],
  ['detailed', 'Detailed summary', 'Main ideas with supporting points, by section'],
  ['key_points', 'Key points', 'Organised bullet points for quick revision'],
  ['definitions', 'Important definitions', 'Terms and student-friendly definitions'],
  ['revision_notes', 'Exam revision notes', 'Compact notes: facts, terms, relationships'],
]
const ACCEPT = '.pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain'

export default function Summarizer() {
  const { settings, aiReady, translationReady, catalogue, health, getLang } = useApp()
  const navigate = useNavigate()
  const [mode, setMode] = useState('paste')
  const [text, setText] = useState('')
  const [file, setFile] = useState(null)
  const [fileError, setFileError] = useState('')
  const [format, setFormat] = useState('short')
  const [outLang, setOutLang] = useState(settings.preferredLanguage || 'en')
  const [grade, setGrade] = useState(settings.grade || 8)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [res, setRes] = useState(null)
  const [source, setSource] = useState(null) // { text, name, extraction }
  const [showOriginal, setShowOriginal] = useState(false)
  const [trLang, setTrLang] = useState('')
  const [translated, setTranslated] = useState(null)
  const [trBusy, setTrBusy] = useState(false)
  const inputRef = useRef(null)
  const ids = { text: useId(), file: useId(), lang: useId(), grade: useId(), tr: useId() }
  const maxMb = health?.limits?.max_upload_mb || 15
  const maxChars = health?.limits?.max_document_chars || 150000
  const gradeOptions = (catalogue?.academic_levels || []).flatMap((l) => l.classes.map((c) => ({ value: c, label: `Class ${c} · ${l.name}` })))

  const pickFile = (f) => {
    setFileError('')
    setFile(null)
    if (!f) return
    const ok = /\.(pdf|docx|txt)$/i.test(f.name)
    if (!ok) return setFileError(f.name.toLowerCase().endsWith('.doc') ? 'Old .doc files are not supported. Save as .docx or PDF.' : 'Choose a PDF, DOCX or TXT file.')
    if (f.size > maxMb * 1024 * 1024) return setFileError(`This file is ${(f.size / 1048576).toFixed(1)} MB. The limit is ${maxMb} MB.`)
    setFile(f)
  }

  const run = async (fmt = format, opts = {}) => {
    setLoading(true)
    setError(null)
    setTranslated(null)
    try {
      let r
      const reuse = opts.reuseSource && source
      if (!reuse && mode === 'upload') {
        r = await api.summarizeDocument(file, { format: fmt, output_language: outLang, grade, allow_untested: settings.allowUntested })
        setSource({ text: r.source_text, name: file.name, extraction: r.extraction })
      } else {
        const srcText = reuse ? source.text : text
        r = await api.summarizeText({ text: srcText, format: fmt, output_language: outLang, grade: Number(grade), allow_untested: settings.allowUntested })
        if (reuse) r.extraction = source.extraction
        else setSource({ text: srcText, name: null, extraction: null })
      }
      setFormat(fmt)
      setRes(r)
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }

  const translateSummary = async (target) => {
    setTrLang(target)
    setTrBusy(true)
    setError(null)
    try {
      const r = await api.translate({ text: res.summary_markdown, source_language: res.output_language, target_language: target, allow_untested: settings.allowUntested })
      setTranslated({ language: target, text: r.translated_text, meta: r.meta })
    } catch (e) {
      setError(e)
    } finally {
      setTrBusy(false)
    }
  }

  const canRun = mode === 'paste' ? text.trim().length >= 80 && text.length <= maxChars : !!file
  const fmtName = FORMATS.find((f) => f[0] === (res?.format || format))?.[1]
  const title = `${fmtName}${source?.name ? ` — ${source.name}` : ''}`
  const ext = res?.extraction
  const outL = res && getLang(res.output_language)
  const defaultTr = res && (res.output_language === 'en' ? 'hi' : 'en')

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Study tools" title="Textbook & paragraph summariser">
        Turn long chapters into short, clear study material in the language and level you choose. The summary uses only the text you provide.
      </PageHeader>
      <AIRequired />
      <Card>
        <Tabs label="Input method" value={mode} onChange={setMode} tabs={[{ value: 'paste', label: 'Paste text' }, { value: 'upload', label: 'Upload a file' }]} />
        <div className="mt-4">
          {mode === 'paste' ? (
            <div>
              <label htmlFor={ids.text} className="mb-1 block font-semibold">Paragraphs or chapter text</label>
              <textarea id={ids.text} className={`${inputClass} min-h-56`} value={text} onChange={(e) => setText(e.target.value)}
                placeholder="Paste one or more paragraphs, or a whole chapter section, in any supported language…" />
              <p className={`mt-1 text-xs ${text.length > maxChars ? 'text-brick-700' : 'text-ink-800/75'}`}>
                {text.trim().split(/\s+/).filter(Boolean).length.toLocaleString()} words · {text.length.toLocaleString()} / {maxChars.toLocaleString()} characters
                {text.trim() && text.trim().length < 80 && ' · paste at least a few sentences'}
              </p>
            </div>
          ) : (
            <div>
              <label htmlFor={ids.file} className="mb-1 block font-semibold">Textbook or document file</label>
              <div
                className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-paper p-6 text-center"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); pickFile(e.dataTransfer.files?.[0]) }}
              >
                <p className="font-semibold">{file ? `📄 ${file.name} (${(file.size / 1048576).toFixed(2)} MB)` : 'Drop a PDF, DOCX or TXT file here'}</p>
                <input ref={inputRef} id={ids.file} type="file" accept={ACCEPT} className="sr-only" onChange={(e) => pickFile(e.target.files?.[0])} />
                <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>{file ? 'Choose another file' : 'Choose file'}</Button>
                <p className="text-xs text-ink-800/75">
                  Up to {maxMb} MB · up to {health?.limits?.max_document_pages || 120} pages. Scanned PDFs need OCR, which is{' '}
                  {health?.ocr?.available ? `installed (${health.ocr.languages.join(', ')})` : 'not installed on this server — scanned pages will be reported as unreadable'}.
                  Files are processed in memory and not stored.
                </p>
              </div>
              {fileError && <p className="mt-2 text-sm text-brick-700" role="alert">{fileError}</p>}
            </div>
          )}
        </div>
        <fieldset className="mt-5">
          <legend className="mb-2 font-semibold">Summary format</legend>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {FORMATS.map(([v, l, d]) => (
              <label key={v} className={`cursor-pointer rounded-xl border-2 p-3 ${format === v ? 'border-ink-900 bg-ink-50' : 'border-line hover:bg-ink-50/50'}`}>
                <input type="radio" name="format" value={v} checked={format === v} onChange={() => setFormat(v)} className="sr-only" />
                <span className="block font-semibold">{format === v ? '● ' : '○ '}{l}</span>
                <span className="block text-xs text-ink-800/70">{d}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Summary language" htmlFor={ids.lang} hint="Can differ from the source language"><LanguageSelect id={ids.lang} value={outLang} onChange={setOutLang} capability="ai_generation" /></Field>
          <Field label="Class / level" htmlFor={ids.grade} hint="Vocabulary, depth and length adapt to the level">
            <Select id={ids.grade} value={grade} onChange={(v) => setGrade(Number(v))} options={gradeOptions.length ? gradeOptions : [{ value: grade, label: `Class ${grade}` }]} />
          </Field>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button size="lg" onClick={() => run(format)} loading={loading} disabled={!canRun || !aiReady}>{loading ? 'Summarising…' : 'Summarise'}</Button>
          {loading && <span role="status" className="text-sm text-ink-800/75">Long documents are processed in parts; this can take a minute or two.</span>}
        </div>
      </Card>
      <ErrorNotice error={error} />
      {error?.code === 'no_text_found' && error.details && <ExtractionReport ext={error.details} />}

      {res && (
        <div className="space-y-4">
          {ext && <ExtractionReport ext={ext} />}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={showOriginal} onChange={(e) => setShowOriginal(e.target.checked)} /> Show original text alongside</label>
            <div className="flex flex-wrap gap-2">
              <CopyButton text={res.summary_markdown} />
              <SpeakButton text={res.summary_markdown.replace(/[#*_`>]/g, '')} language={res.output_language} />
              <SaveButton build={() => ({ type: 'summary', title, grade: res.grade, language: res.output_language,
                data: { summary_markdown: res.summary_markdown, format: res.format, source_name: source?.name, source_excerpt: source?.text?.slice(0, 20000), extraction: ext || null, translated } })} />
              <Button variant="secondary" size="sm" onClick={() => api.exportDocx(title, res.summary_markdown + (translated ? `\n\n---\n\n${translated.text}` : '')).catch(setError)}>⬇ Word file</Button>
              <Button variant="secondary" size="sm" onClick={() => downloadText(res.summary_markdown, `${title.replace(/[^\p{L}\p{N}_-]+/gu, '_')}.md`)}>⬇ Markdown</Button>
              <Button variant="secondary" size="sm" onClick={() => navigate('/flashcards', { state: { sourceText: res.summary_markdown.slice(0, 20000) } })}>Make flashcards →</Button>
            </div>
          </div>
          <div className={`grid gap-4 ${showOriginal ? 'lg:grid-cols-2' : ''}`}>
            {showOriginal && (
              <Card className="max-h-[75vh] overflow-y-auto">
                <p className="mb-2 text-sm font-bold uppercase tracking-wider text-ink-800/75">Original {source?.name ? `· ${source.name}` : ''}</p>
                <div className="whitespace-pre-wrap text-[15px]">{source?.text}</div>
              </Card>
            )}
            <Card>
              <p className="mb-2 text-sm font-bold uppercase tracking-wider text-marigold-600">{fmtName} · {outL?.name} · Class {res.grade}</p>
              <Markdown dir={outL?.rtl ? 'rtl' : 'ltr'}>{res.summary_markdown}</Markdown>
              <p className="mt-3 text-xs text-ink-800/75">
                Source: {res.source_stats.words.toLocaleString()} words{res.source_stats.chunks > 1 ? `, processed in ${res.source_stats.chunks} parts` : ''}.
              </p>
            </Card>
          </div>
          <Card>
            <p className="mb-2 font-semibold">Change format (uses the same source)</p>
            <div className="flex flex-wrap gap-2">
              {FORMATS.map(([v, l]) => (
                <Button key={v} size="sm" variant={v === res.format ? 'primary' : 'secondary'} onClick={() => run(v, { reuseSource: true })} disabled={loading || !aiReady}>{v === res.format ? '↻ Regenerate' : l}</Button>
              ))}
            </div>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
              <Field label="Translate this summary into" htmlFor={ids.tr} className="flex-1">
                <LanguageSelect id={ids.tr} value={trLang && trLang !== res.output_language ? trLang : defaultTr} onChange={setTrLang} exclude={res.output_language} />
              </Field>
              <Button onClick={() => translateSummary(trLang && trLang !== res.output_language ? trLang : defaultTr)} loading={trBusy} disabled={!translationReady}>Translate summary</Button>
            </div>
            {translated && (
              <div className="mt-4 rounded-xl border border-line p-4">
                <p className="mb-2 text-sm font-bold uppercase tracking-wider text-marigold-600">{getLang(translated.language)?.name}</p>
                <Markdown dir={getLang(translated.language)?.rtl ? 'rtl' : 'ltr'}>{translated.text}</Markdown>
                <div className="mt-2"><AIMeta meta={translated.meta} review={false} /></div>
              </div>
            )}
            <div className="mt-4"><AIMeta meta={{ ...res.meta, warnings: res.meta.warnings.filter((w) => !(ext?.warnings || []).includes(w)) }} /></div>
          </Card>
        </div>
      )}
    </div>
  )
}

export function ExtractionReport({ ext }) {
  const pages = ext.pages_total
  const read = ext.pages_with_text?.length || 0
  const kind = !ext.characters ? 'error' : ext.warnings?.length ? 'warning' : 'success'
  return (
    <Notice kind={kind} title={`Text extraction: ${ext.file_name}`}>
      {ext.file_type === 'pdf' ? (
        <p>Read text from <strong>{read}</strong> of {pages} page{pages === 1 ? '' : 's'}{ext.pages_ocr?.length ? ` (${ext.pages_ocr.length} using OCR)` : ''} · {ext.characters.toLocaleString()} characters.</p>
      ) : (
        <p>Extracted {ext.characters.toLocaleString()} characters from this {ext.file_type.toUpperCase()} file.</p>
      )}
      {ext.warnings?.length > 0 && <ul className="mt-1 list-disc pl-5">{ext.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>}
      {kind !== 'error' && <p className="mt-1 text-xs">The summary covers only the text listed above.</p>}
    </Notice>
  )
}
