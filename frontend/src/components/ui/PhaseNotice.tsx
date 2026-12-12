import { Construction } from 'lucide-react'

/** Temporary marker for sections that are scheduled for a later build phase. */
export function PhaseNotice({ phase, items }: { phase: number; items: string[] }) {
  return (
    <div className="card border-dashed p-6 sm:p-8">
      <div className="flex items-start gap-3">
        <Construction className="mt-0.5 h-5 w-5 shrink-0 text-accent-500" aria-hidden="true" />
        <div>
          <p className="font-semibold text-navy-900">Scheduled for build phase {phase}</p>
          <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-slate-600">
            {items.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
