import { FlaskConical } from 'lucide-react'

/** Shown on a result only when it was simulated (no trained model loaded). */
export function SimulatedBadge({ mock }: { mock: boolean }) {
  if (!mock) return null
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900">
      <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" /> Simulated (demo mode)
    </span>
  )
}
