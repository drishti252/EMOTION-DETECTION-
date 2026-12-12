import { FlaskConical, Info, PlugZap, ServerOff } from 'lucide-react'
import { useModelServing } from '../../context/HealthContext'

/**
 * Plain-language status of the live demo:
 *  - red when the analysis service is offline or a model is unavailable
 *  - amber when predictions are simulated (spec 5.5: "Demo mode — predictions are simulated")
 *  - a short note when demonstration models (not the exact models evaluated in the paper) are serving
 */
export function DemoBanner({ models }: { models: Array<'face' | 'text'> }) {
  const face = useModelServing('face')
  const text = useModelServing('text')
  const states = models.map((k) => (k === 'face' ? face : text).serving)

  if (states.includes('offline')) {
    return (
      <div role="status" className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 sm:px-5">
        <ServerOff className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
        <div>
          <p className="font-semibold">Analysis service offline</p>
          <p>Live predictions are unavailable right now. Double-click “Run Website” in the project folder, then refresh this page.</p>
        </div>
      </div>
    )
  }
  if (states.includes('unavailable')) {
    return (
      <div role="status" className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 sm:px-5">
        <PlugZap className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
        <p className="font-semibold">Live predictions are unavailable right now.</p>
      </div>
    )
  }
  if (states.includes('mock')) {
    return (
      <div role="status" className="flex items-start gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 sm:px-5">
        <FlaskConical className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
        <div>
          <p className="font-semibold">Demo mode — predictions are simulated</p>
          <p>No trained model is loaded, so results are generated for demonstration only.</p>
        </div>
      </div>
    )
  }
  if (states.some((s) => s === 'substitute' || s === 'reproduction')) {
    return (
      <p role="note" className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        <span>
          Live predictions come from demonstration models. The figures in <span className="font-medium">Model performance</span> are the
          results reported in the project paper.
        </span>
      </p>
    )
  }
  return null
}
