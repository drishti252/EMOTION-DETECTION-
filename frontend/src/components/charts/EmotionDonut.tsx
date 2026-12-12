import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { emotionMeta } from '../../data/emotions'

interface Slice {
  label: string
  count: number
}

function DonutTooltip({ active, payload, total }: { active?: boolean; payload?: Array<{ payload: Slice }>; total: number }) {
  if (!active || !payload?.length) return null
  const s = payload[0].payload
  const m = emotionMeta(s.label)
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-card">
      <p className="text-sm font-semibold text-navy-900">
        {s.count} <span className="font-normal text-slate-500">({((s.count / total) * 100).toFixed(0)}%)</span>
      </p>
      <p className="flex items-center gap-1.5 text-slate-600">
        <span className="h-0.5 w-3 rounded" style={{ background: m.color }} />
        {m.emoji} {m.name}
      </p>
    </div>
  )
}

/** Distribution of predicted labels in this session (spec 6.2 / 7.2). */
export function EmotionDonut({ labels }: { labels: string[] }) {
  const counts = new Map<string, number>()
  for (const l of labels) counts.set(l, (counts.get(l) ?? 0) + 1)
  const data: Slice[] = [...counts.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count)
  const total = labels.length

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row md:flex-col">
      <div className="relative h-44 w-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="count"
              nameKey="label"
              innerRadius="62%"
              outerRadius="100%"
              stroke="#FFFFFF"
              strokeWidth={2}
              startAngle={90}
              endAngle={-270}
              isAnimationActive={false}
            >
              {data.map((d) => (
                <Cell key={d.label} fill={emotionMeta(d.label).color} />
              ))}
            </Pie>
            <Tooltip content={<DonutTooltip total={total} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-navy-900">{total}</span>
          <span className="text-xs text-slate-500">{total === 1 ? 'prediction' : 'predictions'}</span>
        </div>
      </div>
      <ul className="w-full space-y-1.5 text-sm" aria-label="Session label distribution">
        {data.map((d) => {
          const m = emotionMeta(d.label)
          return (
            <li key={d.label} className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: m.color }} aria-hidden="true" />
              <span aria-hidden="true">{m.emoji}</span>
              <span className="flex-1 text-slate-700">{m.name}</span>
              <span className="tabular-nums font-medium text-navy-900">{d.count}</span>
              <span className="w-10 text-right tabular-nums text-slate-500">{((d.count / total) * 100).toFixed(0)}%</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
