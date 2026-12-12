import type { ReactNode } from 'react'
import { emotionMeta } from '../../data/emotions'

// ---- Section heading ------------------------------------------------------------------------

export function SectionHeading({
  id,
  letter,
  title,
  description,
  accent = 'face',
  children,
}: {
  id: string
  letter: string
  title: string
  description?: ReactNode
  accent?: 'face' | 'text'
  children?: ReactNode
}) {
  const badge = accent === 'face' ? 'bg-brand-600' : 'bg-accent-500'
  return (
    <div id={id} className="flex scroll-mt-24 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white ${badge}`}>
          {letter}
        </span>
        <div>
          <h2 className="text-xl font-bold sm:text-2xl">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
        </div>
      </div>
      {children}
    </div>
  )
}

// ---- Card header -----------------------------------------------------------------------------

export function CardTitle({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="text-base font-semibold">{title}</h3>
        {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

// ---- Segmented control (radio group) ----------------------------------------------------------

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  size = 'sm',
}: {
  value: T
  onChange: (v: T) => void
  options: Array<{ value: T; label: ReactNode; icon?: ReactNode }>
  label: string
  size?: 'sm' | 'md'
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl bg-slate-100 p-1">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`flex items-center gap-1.5 rounded-lg font-medium transition-colors ${
              size === 'md' ? 'px-4 py-2 text-sm' : 'px-3 py-1.5 text-xs'
            } ${active ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600 hover:text-navy-900'}`}
          >
            {o.icon}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

// ---- Switch --------------------------------------------------------------------------------------

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  description?: string
  disabled?: boolean
}) {
  return (
    <label className={`flex items-start justify-between gap-4 ${disabled ? 'opacity-60' : 'cursor-pointer'}`}>
      <span>
        <span className="block text-sm font-medium text-slate-800">{label}</span>
        {description && <span className="block text-xs text-slate-500">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-brand-600' : 'bg-slate-300'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-[22px]' : 'translate-x-0.5'
          }`}
        />
      </button>
    </label>
  )
}

// ---- Emotion chip (colour + emoji + text: never colour alone) -------------------------------------

export function EmotionChip({ label, value, size = 'md' }: { label: string; value?: string; size?: 'sm' | 'md' }) {
  const m = emotionMeta(label)
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border font-medium ${
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm'
      }`}
      style={{ background: m.tint, borderColor: m.color, color: m.textColor }}
    >
      <span aria-hidden="true">{m.emoji}</span>
      {m.name}
      {value && <span className="font-semibold">{value}</span>}
    </span>
  )
}

// ---- KPI card ----------------------------------------------------------------------------------------

export function KpiCard({
  label,
  value,
  hint,
  icon,
  accent = 'face',
  loading,
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon?: ReactNode
  accent?: 'face' | 'text'
  loading?: boolean
}) {
  const iconBg = accent === 'face' ? 'bg-brand-50 text-brand-600' : 'bg-accent-50 text-accent-600'
  return (
    <div className={`card p-4 sm:p-5 ${accent === 'face' ? 'card-face' : 'card-text'}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        {icon && <span className={`rounded-lg p-1.5 ${iconBg}`}>{icon}</span>}
      </div>
      {loading ? (
        <div className="skeleton mt-3 h-8 w-24" />
      ) : (
        <p className="mt-2 text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">{value}</p>
      )}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

// ---- Placeholder for data that has not been exported yet ---------------------------------------

export function DataPlaceholder({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center">
      <span className="rounded-full bg-white p-3 text-slate-400 shadow-sm">{icon}</span>
      <p className="mt-3 font-semibold text-slate-700">{title}</p>
      {children && <div className="mt-1 max-w-md text-sm text-slate-500">{children}</div>}
    </div>
  )
}
