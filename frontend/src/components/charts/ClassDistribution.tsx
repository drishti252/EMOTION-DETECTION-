import type { PerClassMetric } from '../../api/types'
import { emotionMeta } from '../../data/emotions'
import { int, isNum } from '../../lib/format'
import { CardTitle } from '../ui/primitives'

/**
 * Test-set support per class, largest first, one hue for every bar (nominal categories), with the
 * count at each bar tip so the class imbalance is readable without hovering.
 */
export function ClassDistribution({ perClass, color, subtitle }: { perClass: PerClassMetric[]; color: string; subtitle?: string }) {
  const rows = perClass.filter((p): p is PerClassMetric & { support: number } => isNum(p.support)).sort((a, b) => b.support - a.support)
  const max = rows[0]?.support ?? 0
  const min = rows[rows.length - 1]
  const total = rows.reduce((s, r) => s + r.support, 0)

  return (
    <div className="flex h-full flex-col gap-4">
      <CardTitle title="Class distribution" subtitle={subtitle ?? 'Test-set samples per emotion (support)'} />
      {rows.length === 0 ? (
        <p className="text-sm text-slate-500">Per-class support is not available.</p>
      ) : (
        <>
          <ol className="space-y-1.5" aria-label="Samples per class, largest first">
            {rows.map((r) => {
              const m = emotionMeta(r.label)
              return (
                <li key={r.label} className="grid grid-cols-[7rem_minmax(0,1fr)_3.5rem] items-center gap-3 text-sm">
                  <span className="flex min-w-0 items-center gap-1.5 text-slate-700">
                    <span aria-hidden="true">{m.emoji}</span>
                    <span className="truncate">{m.name}</span>
                  </span>
                  <span className="h-3 rounded-r bg-slate-100" aria-hidden="true">
                    <span className="block h-full rounded-r-[4px]" style={{ width: `${(r.support / max) * 100}%`, background: color }} />
                  </span>
                  <span className="text-right tabular-nums text-slate-700">{int(r.support)}</span>
                </li>
              )
            })}
          </ol>
          {min && (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <strong className="text-navy-900">Imbalance:</strong> {emotionMeta(rows[0].label).name} has {int(rows[0].support)} samples vs{' '}
              {emotionMeta(min.label).name} {int(min.support)}, a {(rows[0].support / Math.max(1, min.support)).toFixed(0)}× difference · total{' '}
              {int(total)}.
            </p>
          )}
        </>
      )}
    </div>
  )
}
