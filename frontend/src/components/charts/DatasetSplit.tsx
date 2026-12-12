import { int, isNum } from '../../lib/format'
import { RAMPS, type Accent } from './theme'

/** Part-to-whole split bar (train / validation / test) with a labelled legend underneath. */
export function DatasetSplit({ parts, accent, unit }: { parts: Array<{ label: string; value: number | null }>; accent: Accent; unit: string }) {
  const known = parts.filter((p): p is { label: string; value: number } => isNum(p.value))
  const total = known.reduce((s, p) => s + p.value, 0)
  if (!total) return <p className="text-sm text-slate-500">Split sizes not available.</p>
  const colors = RAMPS[accent].steps

  return (
    <div>
      <div className="flex h-4 w-full gap-[2px]" role="img" aria-label={known.map((p) => `${p.label} ${int(p.value)} ${unit}`).join(', ')}>
        {known.map((p, i) => (
          <span
            key={p.label}
            className={`h-full ${i === 0 ? 'rounded-l-[4px]' : ''} ${i === known.length - 1 ? 'rounded-r-[4px]' : ''}`}
            style={{ width: `${(p.value / total) * 100}%`, background: colors[i % colors.length] }}
          />
        ))}
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
        {known.map((p, i) => (
          <div key={p.label}>
            <dt className="flex items-center gap-1.5 text-xs text-slate-500">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: colors[i % colors.length] }} aria-hidden="true" />
              {p.label}
            </dt>
            <dd className="font-semibold text-navy-900">
              {int(p.value)} <span className="text-xs font-normal text-slate-500">({((p.value / total) * 100).toFixed(1)}%)</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
