import { useId, useMemo, useRef, useState } from 'react'
import { useApp } from '../context/AppContext'
import { LanguageSelect } from './language'
import { Field, Select, inputClass } from './ui'

// Searchable combobox: suggestions from the catalogue, but any custom text is accepted.
export function Combobox({ id, value, onChange, groups, placeholder, required }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const listId = useId()
  const blurTimer = useRef(null)
  const q = value.trim().toLowerCase()
  const filtered = useMemo(
    () =>
      groups
        .map((g) => ({ ...g, items: g.items.filter((i) => !q || i.toLowerCase().includes(q)) }))
        .filter((g) => g.items.length),
    [groups, q],
  )
  const flat = filtered.flatMap((g) => g.items)
  const pick = (v) => {
    onChange(v)
    setOpen(false)
    setActive(-1)
  }
  const exact = flat.some((i) => i.toLowerCase() === q)
  return (
    <div className="relative">
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `${listId}-opt-${active}` : undefined}
        autoComplete="off"
        required={required}
        className={inputClass}
        value={value}
        placeholder={placeholder}
        onChange={(e) => {
          onChange(e.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => (blurTimer.current = setTimeout(() => setOpen(false), 150))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setOpen(true)
            setActive((a) => Math.min(a + 1, flat.length - 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((a) => Math.max(a - 1, 0))
          } else if (e.key === 'Enter' && open && active >= 0) {
            e.preventDefault()
            pick(flat[active])
          } else if (e.key === 'Escape') setOpen(false)
        }}
      />
      {open && (flat.length > 0 || q) && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-line bg-white py-1 shadow-lg"
          onMouseDown={() => clearTimeout(blurTimer.current)}
        >
          {q && !exact && (
            <li className="px-3 py-2 text-sm text-ink-700">
              Use custom: <strong>“{value.trim()}”</strong>
            </li>
          )}
          {filtered.map((g) => (
            <li key={g.name} role="presentation">
              {g.name && <p className="px-3 pt-2 text-xs font-bold uppercase tracking-wide text-ink-800/75">{g.name}</p>}
              <ul role="group">
                {g.items.map((item) => {
                  const idx = flat.indexOf(item)
                  return (
                    <li
                      key={item}
                      id={`${listId}-opt-${idx}`}
                      role="option"
                      aria-selected={idx === active}
                      className={`cursor-pointer px-3 py-2 ${idx === active ? 'bg-ink-50' : 'hover:bg-ink-50'}`}
                      onMouseDown={(e) => {
                        e.preventDefault()
                        pick(item)
                      }}
                    >
                      {item}
                    </li>
                  )
                })}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function useLearningContext(initial = {}) {
  const { settings } = useApp()
  const [ctx, setCtx] = useState({
    grade: settings.grade || 6,
    subject: '',
    chapter: '',
    topic: '',
    language: settings.preferredLanguage || 'en',
    difficulty: 'medium',
    instructions: '',
    ...initial,
  })
  const update = (patch) => setCtx((c) => ({ ...c, ...patch }))
  const valid = ctx.subject.trim() && ctx.topic.trim() && ctx.grade >= 1
  const payload = () => ({
    grade: Number(ctx.grade),
    subject: ctx.subject.trim(),
    chapter: ctx.chapter.trim() || null,
    topic: ctx.topic.trim(),
    language: ctx.language,
    difficulty: ctx.difficulty,
    instructions: ctx.instructions.trim() || null,
    allow_untested: settings.allowUntested,
  })
  return { ctx, update, valid, payload }
}

export function LearningContextForm({ ctx, update, showDifficulty = true, showInstructions = true, showChapter = true, languageLabel = 'Language' }) {
  const { catalogue } = useApp()
  const subjectGroups = useMemo(
    () => (catalogue?.subject_groups || []).map((g) => ({ name: g.name, items: g.subjects.map((s) => s.name) })),
    [catalogue],
  )
  const topicGroups = useMemo(() => {
    const subj = (catalogue?.subject_groups || []).flatMap((g) => g.subjects).find((s) => s.name === ctx.subject)
    return subj?.topics?.length ? [{ name: `Suggested for ${subj.name}`, items: subj.topics }] : []
  }, [catalogue, ctx.subject])
  const levels = catalogue?.academic_levels || []
  const gradeOptions = levels.flatMap((l) => l.classes.map((c) => ({ value: c, label: `Class ${c} · ${l.name}` })))
  const ids = { grade: useId(), subject: useId(), chapter: useId(), topic: useId(), lang: useId(), diff: useId(), ins: useId() }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Class / Grade" htmlFor={ids.grade}>
        <Select id={ids.grade} value={ctx.grade} onChange={(v) => update({ grade: Number(v) })}
          options={gradeOptions.length ? gradeOptions : [{ value: ctx.grade, label: `Class ${ctx.grade}` }]} />
      </Field>
      <Field label="Subject" htmlFor={ids.subject} hint="Pick a suggestion or type any subject">
        <Combobox id={ids.subject} value={ctx.subject} onChange={(v) => update({ subject: v })} groups={subjectGroups}
          placeholder="e.g. Mathematics, or your own subject" required />
      </Field>
      {showChapter && (
        <Field label="Chapter (optional)" htmlFor={ids.chapter}>
          <input id={ids.chapter} className={inputClass} value={ctx.chapter} maxLength={200}
            onChange={(e) => update({ chapter: e.target.value })} placeholder="e.g. Chapter 7: Fractions" />
        </Field>
      )}
      <Field label="Topic" htmlFor={ids.topic} hint={topicGroups.length ? 'Suggestions shown — custom topics work too' : 'Type any topic'}>
        <Combobox id={ids.topic} value={ctx.topic} onChange={(v) => update({ topic: v })} groups={topicGroups}
          placeholder="e.g. Adding fractions with the same denominator" required />
      </Field>
      <Field label={languageLabel} htmlFor={ids.lang}>
        <LanguageSelect id={ids.lang} value={ctx.language} onChange={(v) => update({ language: v })} capability="ai_generation" />
      </Field>
      {showDifficulty && (
        <Field label="Difficulty" htmlFor={ids.diff}>
          <Select id={ids.diff} value={ctx.difficulty} onChange={(v) => update({ difficulty: v })}
            options={[{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }]} />
        </Field>
      )}
      {showInstructions && (
        <Field label="Additional instructions (optional)" htmlFor={ids.ins} className="sm:col-span-2">
          <textarea id={ids.ins} className={`${inputClass} min-h-20`} value={ctx.instructions} maxLength={1500}
            onChange={(e) => update({ instructions: e.target.value })}
            placeholder="e.g. Use examples from farming; include a group activity; follow the state board textbook order" />
        </Field>
      )}
    </div>
  )
}
