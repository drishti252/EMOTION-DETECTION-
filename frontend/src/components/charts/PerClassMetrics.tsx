import { BarChart3, Table2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { PerClassMetric } from '../../api/types'
import { emotionMeta } from '../../data/emotions'
import { fixed, int, isNum } from '../../lib/format'
import { CardTitle, Segmented } from '../ui/primitives'
import { AXIS_TICK, GRID, METRIC_COLORS } from './theme'

type View = 'chart' | 'table'
type Sort = 'class' | 'f1' | 'support' | 'alpha'

const SERIES = [
  { key: 'precision', name: 'Precision', color: METRIC_COLORS.precision },
  { key: 'recall', name: 'Recall', color: METRIC_COLORS.recall },
  { key: 'f1', name: 'F1-score', color: METRIC_COLORS.f1 },
] as const

interface Row extends PerClassMetric {
  display: string
}

function MetricsTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: Row }> }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-card">
      <p className="mb-1 font-semibold text-navy-900">{row.display}</p>
      {SERIES.map((s) => (
        <p key={s.key} className="flex items-center gap-2">
          <span className="h-0.5 w-3 rounded" style={{ background: s.color }} />
          <span className="w-9 font-semibold tabular-nums text-navy-900">{fixed(row[s.key])}</span>
          <span className="text-slate-500">{s.name}</span>
        </p>
      ))}
      {isNum(row.support) && <p className="mt-1 text-slate-500">Support: {int(row.support)}</p>}
    </div>
  )
}

/**
 * Precision / recall / F1 per class as a grouped horizontal bar chart, with a table view
 * (spec 6.3 and 7.3). Horizontal bars keep 13 class names readable.
 */
export function PerClassMetrics({
  perClass,
  sortable = false,
  title = 'Per-class metrics',
  subtitle,
}: {
  perClass: PerClassMetric[]
  sortable?: boolean
  title?: string
  subtitle?: string
}) {
  const [view, setView] = useState<View>('chart')
  const [sort, setSort] = useState<Sort>(sortable ? 'f1' : 'class')
  const hasSupport = perClass.some((p) => isNum(p.support))

  const rows: Row[] = useMemo(() => {
    const base = perClass.map((p) => {
      const m = emotionMeta(p.label)
      return { ...p, display: `${m.emoji} ${m.name}` }
    })
    const by = (f: (r: Row) => number | null) => (a: Row, b: Row) => (f(b) ?? -1) - (f(a) ?? -1)
    if (sort === 'f1') return [...base].sort(by((r) => r.f1))
    if (sort === 'support') return [...base].sort(by((r) => r.support))
    if (sort === 'alpha') return [...base].sort((a, b) => a.label.localeCompare(b.label))
    return base
  }, [perClass, sort])

  const sortOptions: Array<{ value: Sort; label: string }> = [
    { value: 'f1', label: 'F1' },
    ...(hasSupport ? [{ value: 'support' as Sort, label: 'Support' }] : []),
    { value: 'alpha', label: 'A–Z' },
  ]

  const chartHeight = rows.length * 34 + 40

  return (
    <div className="flex h-full flex-col gap-4">
      <CardTitle
        title={title}
        subtitle={subtitle}
        action={
          <Segmented
            label="View"
            value={view}
            onChange={setView}
            options={[
              { value: 'chart', label: 'Chart', icon: <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" /> },
              { value: 'table', label: 'Table', icon: <Table2 className="h-3.5 w-3.5" aria-hidden="true" /> },
            ]}
          />
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap gap-4 text-xs text-slate-600" aria-label="Legend">
          {SERIES.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} aria-hidden="true" />
              {s.name}
            </li>
          ))}
        </ul>
        {sortable && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span id="perclass-sort">Sort by</span>
            <Segmented label="Sort by" value={sort} onChange={setSort} options={sortOptions} />
          </div>
        )}
      </div>

      {view === 'chart' ? (
        <div style={{ height: chartHeight }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 4 }} barGap={2} barCategoryGap={8}>
              <CartesianGrid horizontal={false} stroke={GRID} />
              <XAxis
                type="number"
                domain={[0, 1]}
                ticks={[0, 0.25, 0.5, 0.75, 1]}
                tickFormatter={(v: number) => v.toFixed(2)}
                tick={AXIS_TICK}
                axisLine={{ stroke: GRID }}
                tickLine={false}
              />
              <YAxis type="category" dataKey="display" width={118} tick={{ ...AXIS_TICK, fill: '#1E293B' }} axisLine={false} tickLine={false} />
              <Tooltip content={<MetricsTooltip />} cursor={{ fill: 'rgba(19,39,79,0.04)' }} />
              {SERIES.map((s) => (
                <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} barSize={7} radius={[0, 4, 4, 0]} isAnimationActive={false} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[420px] text-sm">
            <thead className="bg-navy-900 text-left text-xs uppercase tracking-wide text-white">
              <tr>
                <th scope="col" className="px-3 py-2.5 font-semibold">Class</th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">Precision</th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">Recall</th>
                <th scope="col" className="px-3 py-2.5 text-right font-semibold">F1</th>
                {hasSupport && <th scope="col" className="px-3 py-2.5 text-right font-semibold">Support</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.label} className="hover:bg-slate-50">
                  <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-medium text-slate-800">{r.display}</th>
                  <td className="px-3 py-2 text-right tabular-nums">{fixed(r.precision)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{fixed(r.recall)}</td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums text-navy-900">{fixed(r.f1)}</td>
                  {hasSupport && <td className="px-3 py-2 text-right tabular-nums">{int(r.support)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          {!hasSupport && (
            <p className="border-t border-slate-100 px-3 py-2 text-xs text-slate-500">
              Per-class support is not available yet; it will appear once the notebook's classification report is exported.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
