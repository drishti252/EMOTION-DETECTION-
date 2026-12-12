import type { Probability } from '../../api/types'
import { emotionMeta } from '../../data/emotions'

/**
 * Horizontal probability bars sorted high → low, each bar in its emotion colour with the label,
 * emoji and percentage always visible (never colour alone).
 */
export function ProbBars({ probabilities, labelWidth = '7.5rem' }: { probabilities: Probability[]; labelWidth?: string }) {
  const sorted = [...probabilities].sort((a, b) => b.score - a.score)
  const top = sorted[0]?.label
  return (
    <ol className="space-y-2" aria-label="All emotion probabilities, highest first">
      {sorted.map((p) => {
        const m = emotionMeta(p.label)
        const pctText = `${(p.score * 100).toFixed(1)}%`
        const isTop = p.label === top
        return (
          <li
            key={p.label}
            className="grid items-center gap-3 text-sm"
            style={{ gridTemplateColumns: `${labelWidth} minmax(0,1fr) 3.5rem` }}
          >
            <span className={`flex min-w-0 items-center gap-1.5 ${isTop ? 'font-semibold text-navy-900' : 'text-slate-700'}`}>
              <span aria-hidden="true">{m.emoji}</span>
              <span className="truncate">{m.name}</span>
            </span>
            <span className="h-3 overflow-hidden rounded-r bg-slate-100" aria-hidden="true">
              <span
                className="block h-full rounded-r-[4px] transition-[width] duration-500 ease-out"
                style={{ width: `${Math.max(p.score * 100, p.score > 0 ? 0.6 : 0)}%`, background: m.color }}
              />
            </span>
            <span className={`text-right tabular-nums ${isTop ? 'font-semibold text-navy-900' : 'text-slate-600'}`}>
              {pctText}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
