import { TrendingUp } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { HistoryEntry } from '../../context/SessionContext'
import { emotionMeta } from '../../data/emotions'
import { meanProfile } from '../../lib/stats'
import { ProbBars } from '../charts/ProbBars'
import { AXIS_TICK, GRID } from '../charts/theme'
import { CardTitle } from '../ui/primitives'

interface Point {
  n: number
  confidence: number
  label: string
  time: Date
  simulated: boolean
}

const TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

function TimelineTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: Point }> }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  const m = emotionMeta(p.label)
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-card">
      <p className="text-sm font-semibold text-navy-900">{(p.confidence * 100).toFixed(1)}%</p>
      <p className="text-slate-600">
        {m.emoji} {m.name}
        {p.simulated ? ' (simulated)' : ''}
      </p>
      <p className="text-slate-400">
        #{p.n} · {TIME.format(p.time)}
      </p>
    </div>
  )
}

function EmotionDot(props: { cx?: number; cy?: number; payload?: Point }) {
  const { cx, cy, payload } = props
  if (cx === undefined || cy === undefined || !payload) return null
  return <circle cx={cx} cy={cy} r={5} fill={emotionMeta(payload.label).color} stroke="#fff" strokeWidth={2} />
}

/**
 * Session-level charts: confidence of each prediction in order (dots coloured by emotion, with the
 * 50% low-confidence threshold) and the mean probability of every emotion across the session.
 */
export function SessionAnalytics({ entries, accent }: { entries: HistoryEntry[]; accent: 'face' | 'text' }) {
  const ordered = [...entries].reverse() // oldest → newest
  const data: Point[] = ordered.map((e, i) => ({ n: i + 1, confidence: e.confidence, label: e.label, time: e.time, simulated: e.simulated }))
  const runs = ordered.map((e) => e.probabilities ?? []).filter((r) => r.length > 0)
  const profile = meanProfile(runs)
  const avgConfidence = data.reduce((s, d) => s + d.confidence, 0) / (data.length || 1)
  const lowCount = data.filter((d) => d.confidence < 0.5).length

  return (
    <div className={`card ${accent === 'face' ? 'card-face' : 'card-text'} p-5 sm:p-6`}>
      <CardTitle
        title="Session analytics"
        subtitle="How your predictions in this session compare. Updated after every analysis."
      />
      {entries.length === 0 ? (
        <div className="mt-5 flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 py-10 text-center">
          <TrendingUp className="h-6 w-6 text-slate-400" aria-hidden="true" />
          <p className="mt-2 text-sm text-slate-500">Charts appear after your first prediction.</p>
        </div>
      ) : (
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <figure>
            <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-sm font-medium text-slate-700">Confidence per prediction</span>
              <span className="text-xs text-slate-500">
                Mean {(avgConfidence * 100).toFixed(1)}% · {lowCount} below 50%
              </span>
            </figcaption>
            <div className="mt-2 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 12, right: 12, bottom: 4, left: -12 }}>
                  <CartesianGrid vertical={false} stroke={GRID} />
                  <XAxis dataKey="n" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: GRID }} allowDecimals={false} label={{ value: 'Prediction #', position: 'insideBottomRight', offset: -2, fill: '#94A3B8', fontSize: 11 }} />
                  <YAxis domain={[0, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]} tickFormatter={(v: number) => `${v * 100}%`} tick={AXIS_TICK} tickLine={false} axisLine={false} />
                  <ReferenceLine y={0.5} stroke="#D97706" strokeWidth={1} label={{ value: 'Low-confidence threshold', position: 'insideTopRight', fill: '#B45309', fontSize: 10 }} />
                  <Tooltip content={<TimelineTooltip />} cursor={{ stroke: '#94A3B8', strokeWidth: 1 }} />
                  <Line type="linear" dataKey="confidence" stroke="#94A3B8" strokeWidth={2} dot={<EmotionDot />} activeDot={{ r: 7, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-1 text-xs text-slate-500">Dots are coloured by the predicted emotion; hover for details.</p>
          </figure>
          <figure>
            <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-sm font-medium text-slate-700">Average emotion profile</span>
              <span className="text-xs text-slate-500">Mean probability over {runs.length} prediction{runs.length === 1 ? '' : 's'}</span>
            </figcaption>
            <div className="mt-3">
              <ProbBars probabilities={profile} labelWidth="6.5rem" />
            </div>
          </figure>
        </div>
      )}
    </div>
  )
}
