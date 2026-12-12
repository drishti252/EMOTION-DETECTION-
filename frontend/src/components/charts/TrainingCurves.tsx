import { LineChart as LineIcon, Table2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { TrainingHistory } from '../../api/types'
import { fixed, isNum } from '../../lib/format'
import { CardTitle, DataPlaceholder, Segmented } from '../ui/primitives'
import { AXIS_TICK, GRID, SERIES_COLORS } from './theme'

interface Point {
  epoch: number
  accuracy?: number
  val_accuracy?: number
  loss?: number
  val_loss?: number
}

type Metric = 'accuracy' | 'loss'

function CurveTooltip({ active, payload, label, metric }: { active?: boolean; payload?: Array<{ payload: Point }>; label?: number; metric: Metric }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  const rows = [
    { name: 'Training', value: p[metric], color: SERIES_COLORS.train },
    { name: 'Validation', value: p[metric === 'accuracy' ? 'val_accuracy' : 'val_loss'], color: SERIES_COLORS.val },
  ]
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-card">
      <p className="mb-1 text-slate-500">Epoch {label}</p>
      {rows.map((r) => (
        <p key={r.name} className="flex items-center gap-2">
          <span className="h-0.5 w-3 rounded" style={{ background: r.color }} />
          <span className="w-12 font-semibold tabular-nums text-navy-900">{isNum(r.value) ? r.value.toFixed(4) : '—'}</span>
          <span className="text-slate-500">{r.name}</span>
        </p>
      ))}
    </div>
  )
}

function Curve({ data, metric, bestEpoch }: { data: Point[]; metric: Metric; bestEpoch?: number | null }) {
  const valKey = metric === 'accuracy' ? 'val_accuracy' : 'val_loss'
  return (
    <figure>
      <figcaption className="mb-2 text-sm font-medium text-slate-700">{metric === 'accuracy' ? 'Accuracy' : 'Loss'}</figcaption>
      <div className="h-60">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 18, right: 16, bottom: 4, left: -8 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis
              dataKey="epoch"
              type="number"
              domain={['dataMin', 'dataMax']}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={{ stroke: GRID }}
              allowDecimals
            />
            <YAxis
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              domain={metric === 'accuracy' ? [0, 1] : [0, 'auto']}
              tickFormatter={(v: number) => (metric === 'accuracy' ? v.toFixed(1) : v.toFixed(2))}
            />
            <Tooltip content={<CurveTooltip metric={metric} />} cursor={{ stroke: '#94A3B8', strokeWidth: 1 }} />
            {isNum(bestEpoch) && (
              <ReferenceLine
                x={bestEpoch}
                stroke="#475569"
                strokeWidth={1}
                label={{ value: `Best epoch ${bestEpoch}`, position: 'top', fill: '#475569', fontSize: 11 }}
              />
            )}
            <Line type="monotone" dataKey={metric} name="Training" stroke={SERIES_COLORS.train} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} connectNulls />
            <Line type="monotone" dataKey={valKey} name="Validation" stroke={SERIES_COLORS.val} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} connectNulls />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  )
}

/** Accuracy and loss per epoch as two separate charts (never a dual axis), with a table view. */
export function TrainingCurves({
  history,
  bestEpoch,
  footer,
  placeholder,
  subtitle,
}: {
  history: TrainingHistory | null
  bestEpoch?: number | null
  footer?: ReactNode
  placeholder: ReactNode
  subtitle?: string
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart')
  const n = history ? Math.max(history.accuracy?.length ?? 0, history.loss?.length ?? 0) : 0
  const data: Point[] = Array.from({ length: n }, (_, i) => ({
    epoch: history?.epoch?.[i] ?? i + 1,
    accuracy: history?.accuracy?.[i],
    val_accuracy: history?.val_accuracy?.[i],
    loss: history?.loss?.[i],
    val_loss: history?.val_loss?.[i],
  }))

  return (
    <div className="flex flex-col gap-4">
      <CardTitle
        title="Training curves"
        subtitle={subtitle}
        action={
          n > 0 ? (
            <Segmented
              label="View"
              value={view}
              onChange={setView}
              options={[
                { value: 'chart', label: 'Chart', icon: <LineIcon className="h-3.5 w-3.5" aria-hidden="true" /> },
                { value: 'table', label: 'Table', icon: <Table2 className="h-3.5 w-3.5" aria-hidden="true" /> },
              ]}
            />
          ) : undefined
        }
      />

      {n === 0 ? (
        <DataPlaceholder icon={<LineIcon className="h-6 w-6" />} title="Training history not available yet">
          {placeholder}
        </DataPlaceholder>
      ) : view === 'chart' ? (
        <>
          <ul className="flex flex-wrap gap-4 text-xs text-slate-600" aria-label="Legend">
            <li className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded" style={{ background: SERIES_COLORS.train }} aria-hidden="true" /> Training
            </li>
            <li className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded" style={{ background: SERIES_COLORS.val }} aria-hidden="true" /> Validation
            </li>
          </ul>
          <div className="grid gap-6 md:grid-cols-2">
            <Curve data={data} metric="accuracy" bestEpoch={bestEpoch} />
            <Curve data={data} metric="loss" bestEpoch={bestEpoch} />
          </div>
        </>
      ) : (
        <div className="max-h-80 overflow-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[480px] text-sm">
            <thead className="sticky top-0 bg-navy-900 text-left text-xs uppercase tracking-wide text-white">
              <tr>
                {['Epoch', 'Train acc.', 'Val acc.', 'Train loss', 'Val loss'].map((h) => (
                  <th key={h} scope="col" className="px-3 py-2.5 text-right font-semibold first:text-left">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((d) => (
                <tr key={d.epoch} className={d.epoch === bestEpoch ? 'bg-brand-50' : ''}>
                  <td className="px-3 py-1.5 tabular-nums">{d.epoch}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{fixed(d.accuracy, 4)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{fixed(d.val_accuracy, 4)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{fixed(d.loss, 4)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{fixed(d.val_loss, 4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {footer}
    </div>
  )
}
