import { useId } from 'react'
import { servingOf, useHealth, type ModelServing } from '../../context/HealthContext'

type Tone = 'green' | 'amber' | 'red' | 'gray'

const TONES: Record<Tone, { pill: string; dot: string }> = {
  green: { pill: 'bg-emerald-50 text-emerald-800 border-emerald-200', dot: 'bg-emerald-500' },
  amber: { pill: 'bg-amber-50 text-amber-900 border-amber-300', dot: 'bg-amber-500' },
  red: { pill: 'bg-red-50 text-red-800 border-red-200', dot: 'bg-red-500' },
  gray: { pill: 'bg-slate-100 text-slate-700 border-slate-200', dot: 'bg-slate-400 animate-pulse' },
}

const STATE_TEXT: Record<ModelServing, string> = {
  checking: 'checking…',
  offline: 'offline',
  project: 'ready',
  reproduction: 'ready',
  substitute: 'ready',
  mock: 'simulated (demo mode)',
  unavailable: 'unavailable',
}

/** Navbar status pill driven by GET /api/health (spec section 2). */
export function HealthPill() {
  const { status, health, refresh } = useHealth()
  const tipId = useId()
  const face = servingOf(status, health?.face)
  const text = servingOf(status, health?.text)
  const both = [face, text]

  let tone: Tone
  let label: string
  if (status === 'checking') {
    tone = 'gray'
    label = 'Checking…'
  } else if (status === 'offline') {
    tone = 'red'
    label = 'Offline'
  } else if (both.includes('unavailable')) {
    tone = 'red'
    label = 'Unavailable'
  } else if (both.includes('mock')) {
    tone = 'amber'
    label = 'Demo mode'
  } else {
    tone = 'green'
    label = 'Online'
  }

  return (
    <div className="group relative">
      <button
        type="button"
        onClick={refresh}
        aria-describedby={tipId}
        className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${TONES[tone].pill}`}
      >
        <span className={`h-2 w-2 shrink-0 rounded-full ${TONES[tone].dot}`} aria-hidden="true" />
        <span className="whitespace-nowrap">{label}</span>
      </button>
      <div
        id={tipId}
        role="tooltip"
        className="pointer-events-none invisible absolute right-0 top-full z-50 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-3 text-left text-xs text-slate-700 opacity-0 shadow-card-hover transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100"
      >
        <ul className="space-y-1">
          <li>
            <span className="font-medium">Facial analysis:</span> {STATE_TEXT[face]}
          </li>
          <li>
            <span className="font-medium">Text analysis:</span> {STATE_TEXT[text]}
          </li>
        </ul>
        <p className="mt-2 text-slate-500">Click to re-check.</p>
      </div>
    </div>
  )
}
