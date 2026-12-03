import { useApp } from '../context/AppContext'
import { inputClass } from './ui'

export const STATUS_META = {
  verified: { label: 'Verified', icon: '✓', cls: 'bg-leaf-100 text-leaf-700 border-leaf-100' },
  experimental: { label: 'Experimental', icon: '~', cls: 'bg-marigold-50 text-marigold-600 border-marigold-100' },
  not_tested: { label: 'Not tested', icon: '?', cls: 'bg-ink-50 text-ink-700 border-ink-100' },
  unavailable: { label: 'Unavailable', icon: '✕', cls: 'bg-brick-100/60 text-brick-700 border-brick-100' },
}

export function StatusBadge({ status, prefix }) {
  const m = STATUS_META[status] || STATUS_META.unavailable
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${m.cls}`}>
      <span aria-hidden="true">{m.icon}</span>
      {prefix ? `${prefix}: ` : ''}
      {m.label}
    </span>
  )
}

// A language dropdown driven entirely by the capability registry.
export function LanguageSelect({ id, value, onChange, capability = 'text_translation', allowAuto = false, exclude, label }) {
  const { languages, settings, getLang } = useApp()
  const groups = [
    ['priority', 'Prototype languages'],
    ['indian', 'More Indian languages'],
    ['international', 'International languages'],
  ]
  const usable = (l) => {
    const st = l.capabilities[capability]
    return st === 'verified' || st === 'experimental' || (st === 'not_tested' && settings.allowUntested)
  }
  const current = getLang(value)
  return (
    <div>
      <select
        id={id}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
      >
        {allowAuto && <option value="auto">Detect language automatically</option>}
        {groups.map(([g, name]) => {
          const items = languages.filter((l) => l.group === g)
          if (!items.length) return null
          return (
            <optgroup key={g} label={name}>
              {items.map((l) => {
                const st = l.capabilities[capability]
                const ok = usable(l) && l.code !== exclude
                const tag = st === 'not_tested' ? ' · not tested' : st === 'unavailable' ? ' · unavailable' : ''
                return (
                  <option key={l.code} value={l.code} disabled={!ok}>
                    {l.native_name === l.name ? l.name : `${l.native_name} — ${l.name}`}
                    {tag}
                  </option>
                )
              })}
            </optgroup>
          )
        })}
      </select>
      {current && current.capabilities[capability] !== 'verified' && (
        <div className="mt-1">
          <StatusBadge status={current.capabilities[capability]} />
        </div>
      )}
    </div>
  )
}
