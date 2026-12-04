import { useState } from 'react'

export function PageHeader({ eyebrow, title, children }) {
  return (
    <header className="mb-6">
      {eyebrow && <p className="text-sm font-semibold uppercase tracking-wider text-marigold-600">{eyebrow}</p>}
      <h1 className="text-3xl sm:text-4xl font-bold text-ink-900">{title}</h1>
      {children && <p className="mt-2 max-w-3xl text-ink-800/80">{children}</p>}
    </header>
  )
}

export function Card({ className = '', children, ...rest }) {
  return (
    <section className={`rounded-2xl border border-line bg-white p-5 shadow-[0_1px_0_rgba(31,29,77,0.04)] ${className}`} {...rest}>
      {children}
    </section>
  )
}

const VARIANTS = {
  primary: 'bg-ink-900 text-white hover:bg-ink-800 disabled:bg-ink-900/40',
  accent: 'bg-marigold-400 text-ink-950 hover:bg-marigold-500 disabled:bg-marigold-400/50',
  secondary: 'bg-white text-ink-900 border border-line hover:bg-ink-50 disabled:text-ink-900/40',
  ghost: 'text-ink-800 hover:bg-ink-50 disabled:text-ink-900/40',
  danger: 'bg-white text-brick-700 border border-brick-100 hover:bg-brick-100',
}

export function Button({ variant = 'primary', size = 'md', loading = false, className = '', children, disabled, ...rest }) {
  const sizes = { sm: 'px-3 py-1.5 text-sm min-h-9', md: 'px-4 py-2.5 min-h-11', lg: 'px-6 py-3 text-lg min-h-12' }
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:cursor-not-allowed ${VARIANTS[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <Spinner small />}
      {children}
    </button>
  )
}

export function Spinner({ small = false, label }) {
  return (
    <span role={label ? 'status' : undefined} className="inline-flex items-center gap-2">
      <span
        className={`${small ? 'h-4 w-4 border-2' : 'h-6 w-6 border-[3px]'} inline-block animate-spin rounded-full border-current border-r-transparent`}
        aria-hidden="true"
      />
      {label && <span>{label}</span>}
    </span>
  )
}

export function Field({ label, hint, htmlFor, children, className = '' }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-semibold text-ink-900">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-ink-800/70">{hint}</p>}
    </div>
  )
}

export const inputClass =
  'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-ink-950 placeholder:text-ink-800/40 focus:border-ink-600 min-h-11'

export function Select({ id, value, onChange, options, className = '', ...rest }) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={`${inputClass} ${className}`} {...rest}>
      {options.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

const NOTICE = {
  error: { cls: 'border-brick-100 bg-brick-100/50 text-brick-700', icon: '⚠', label: 'Error' },
  warning: { cls: 'border-marigold-100 bg-marigold-50 text-ink-900', icon: '!', label: 'Note' },
  info: { cls: 'border-ink-100 bg-ink-50 text-ink-900', icon: 'i', label: 'Info' },
  success: { cls: 'border-leaf-100 bg-leaf-100/60 text-leaf-700', icon: '✓', label: 'Done' },
}

export function Notice({ kind = 'info', title, children, action, className = '' }) {
  const n = NOTICE[kind]
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className={`flex gap-3 rounded-xl border p-3 text-sm ${n.cls} ${className}`}>
      <span aria-hidden="true" className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-current/10 text-xs font-bold">
        {n.icon}
      </span>
      <div className="min-w-0 flex-1">
        <span className="sr-only">{n.label}: </span>
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  )
}

export function ErrorNotice({ error, onRetry }) {
  if (!error) return null
  const message = typeof error === 'string' ? error : error.message
  return (
    <Notice
      kind="error"
      action={onRetry && <Button variant="secondary" size="sm" onClick={onRetry}>Try again</Button>}
    >
      {message}
    </Notice>
  )
}

export function Tabs({ tabs, value, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-xl border border-line bg-white p-1">
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={`rounded-lg px-4 py-2 text-sm font-semibold min-h-10 ${value === t.value ? 'bg-ink-900 text-white' : 'text-ink-800 hover:bg-ink-50'}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function CopyButton({ text, label = 'Copy' }) {
  const [done, setDone] = useState(false)
  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setDone(true)
          setTimeout(() => setDone(false), 1500)
        } catch {
          /* clipboard blocked */
        }
      }}
      disabled={!text}
    >
      {done ? 'Copied ✓' : label}
    </Button>
  )
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-line p-8 text-center">
      <p className="font-display text-xl font-semibold text-ink-900">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-md text-ink-800/70">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
