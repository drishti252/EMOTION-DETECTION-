import { Clock, Crosshair, Gauge, Scale } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Probability } from '../../api/types'
import { certainty, margin } from '../../lib/stats'

function Tile({ icon, label, value, hint }: { icon: ReactNode; label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5" title={hint}>
      <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
        {icon}
        {label}
      </p>
      <p className="mt-0.5 text-lg font-bold text-navy-900">{value}</p>
      <p className="text-[11px] leading-tight text-slate-500">{hint}</p>
    </div>
  )
}

/** Compact numbers that summarise how decisive a single prediction is. */
export function PredictionStats({
  probabilities,
  confidence,
  inferenceMs,
  extra,
}: {
  probabilities: Probability[]
  confidence: number
  inferenceMs: number
  extra?: { label: string; value: string; hint: string; icon: ReactNode }
}) {
  const m = margin(probabilities)
  const c = certainty(probabilities)
  return (
    <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
      <Tile icon={<Crosshair className="h-3.5 w-3.5" aria-hidden="true" />} label="Confidence" value={`${(confidence * 100).toFixed(1)}%`} hint="Probability of the top emotion" />
      <Tile icon={<Scale className="h-3.5 w-3.5" aria-hidden="true" />} label="Margin" value={`${(m * 100).toFixed(1)} pts`} hint="Lead over the second guess" />
      <Tile icon={<Gauge className="h-3.5 w-3.5" aria-hidden="true" />} label="Certainty" value={`${(c * 100).toFixed(0)}%`} hint="1 − normalised entropy" />
      {extra ? (
        <Tile icon={extra.icon} label={extra.label} value={extra.value} hint={extra.hint} />
      ) : (
        <Tile icon={<Clock className="h-3.5 w-3.5" aria-hidden="true" />} label="Inference" value={`${inferenceMs} ms`} hint="Model forward pass" />
      )}
    </div>
  )
}
