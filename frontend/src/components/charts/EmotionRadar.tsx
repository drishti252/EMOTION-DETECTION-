import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from 'recharts'
import type { Probability } from '../../api/types'
import { emotionMeta } from '../../data/emotions'
import { AXIS_TEXT, GRID } from './theme'

interface Point {
  label: string
  axis: string
  score: number
}

function RadarTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: Point }> }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  const m = emotionMeta(p.label)
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-card">
      <p className="text-sm font-semibold text-navy-900">{(p.score * 100).toFixed(1)}%</p>
      <p className="text-slate-600">
        {m.emoji} {m.name}
      </p>
    </div>
  )
}

/**
 * Radar "emotion profile": one axis per class in the model's class order, so the shape of
 * the distribution is comparable between predictions. Exact values are in the bar list beside it.
 */
export function EmotionRadar({ probabilities, color, height = 300 }: { probabilities: Probability[]; color: string; height?: number }) {
  const dense = probabilities.length > 8
  // Scale to the largest probability (rounded up to a clean 10%) so spread-out predictions stay
  // readable; the labelled rings keep the scale explicit.
  const peak = Math.max(0, ...probabilities.map((p) => p.score))
  const domainMax = Math.min(1, Math.max(0.1, Math.ceil(peak * 10 + 1e-9) / 10))
  const data: Point[] = probabilities.map((p) => {
    const m = emotionMeta(p.label)
    return { label: p.label, axis: `${m.emoji} ${m.name}`, score: p.score }
  })
  return (
    <div style={{ height }} className="w-full" role="img" aria-label="Radar chart of the emotion probability profile; exact values are listed in the bar chart">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius={dense ? '68%' : '72%'} margin={{ top: 8, right: 24, bottom: 8, left: 24 }}>
          <PolarGrid stroke={GRID} />
          <PolarAngleAxis dataKey="axis" tick={{ fill: '#334155', fontSize: dense ? 10 : 11 }} />
          <PolarRadiusAxis domain={[0, domainMax]} tickCount={5} tick={{ fill: AXIS_TEXT, fontSize: 9 }} tickFormatter={(v: number) => `${Math.round(v * 100)}%`} axisLine={false} angle={90} />
          <Radar dataKey="score" stroke={color} strokeWidth={2} fill={color} fillOpacity={0.14} dot={{ r: 3, fill: color, stroke: '#fff', strokeWidth: 1.5 }} isAnimationActive={false} />
          <Tooltip content={<RadarTooltip />} />
        </RadarChart>
      </ResponsiveContainer>
      {domainMax < 1 && <p className="-mt-2 text-center text-[11px] text-slate-400">Scale: 0–{Math.round(domainMax * 100)}% (outer ring)</p>}
    </div>
  )
}
