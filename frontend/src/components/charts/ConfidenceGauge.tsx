import { withAlpha } from '../../lib/color'

/**
 * Semicircular confidence meter. The track is a light step of the fill's own hue; a tick marks the
 * 50% low-confidence threshold. Exposed to assistive tech as role="meter".
 */
export function ConfidenceGauge({ value, color, size = 168 }: { value: number; color: string; size?: number }) {
  const v = Math.min(1, Math.max(0, value))
  const arc = 'M 12 64 A 52 52 0 0 1 116 64'
  // Threshold tick at 50% (top of the arc).
  return (
    <div
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
      aria-label="Confidence"
      className="relative"
      style={{ width: size, height: size * 0.6 }}
    >
      <svg viewBox="0 0 128 76" className="h-full w-full overflow-visible" aria-hidden="true">
        <path d={arc} fill="none" stroke={withAlpha(color, 0.18)} strokeWidth="11" strokeLinecap="round" />
        <path
          d={arc}
          fill="none"
          stroke={color}
          strokeWidth="11"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${v * 100} 100`}
          className="transition-[stroke-dasharray] duration-700 ease-out"
        />
        <line x1="64" y1="5" x2="64" y2="15" stroke="#94A3B8" strokeWidth="1.5" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <p className="text-2xl font-bold leading-none text-navy-900">{(v * 100).toFixed(1)}%</p>
        <p className="mt-1 text-xs text-slate-500">confidence</p>
      </div>
    </div>
  )
}
