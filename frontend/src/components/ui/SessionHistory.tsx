import { History, Trash2 } from 'lucide-react'
import { EmotionDonut } from '../charts/EmotionDonut'
import { HISTORY_LIMIT, type HistoryEntry } from '../../context/SessionContext'
import { CardTitle, EmotionChip } from './primitives'

const TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

function preview(text: string): string {
  return text.length > 60 ? `${text.slice(0, 60)}…` : text
}

/** Last 20 predictions of this browser session (newest first) plus a donut of their labels. */
export function SessionHistory({
  entries,
  onClear,
  kind,
}: {
  entries: HistoryEntry[]
  onClear: () => void
  kind: 'face' | 'text'
}) {
  const accent = kind === 'face' ? 'card-face' : 'card-text'
  return (
    <div className={`card ${accent} p-5 sm:p-6`}>
      <CardTitle
        title="Session history"
        subtitle={`Your last ${HISTORY_LIMIT} predictions in this browser tab, newest first. Kept in memory only, never saved.`}
        action={
          <button type="button" className="btn-secondary px-3 py-1.5" onClick={onClear} disabled={entries.length === 0}>
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Clear
          </button>
        }
      />

      {entries.length === 0 ? (
        <div className="mt-5 flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 py-10 text-center">
          <History className="h-6 w-6 text-slate-400" aria-hidden="true" />
          <p className="mt-2 text-sm text-slate-500">Predictions you make will appear here.</p>
        </div>
      ) : (
        <div className="mt-5 grid gap-6 md:grid-cols-[minmax(0,1fr)_16rem]">
          <div className="max-h-[26rem] overflow-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[440px] text-sm">
              <thead className="sticky top-0 z-10 bg-navy-900 text-left text-xs uppercase tracking-wide text-white">
                <tr>
                  <th scope="col" className="px-3 py-2.5 font-semibold">{kind === 'face' ? 'Image' : 'Text'}</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">Emotion</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">Confidence</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2">
                      {kind === 'face' ? (
                        e.thumb ? (
                          <img src={e.thumb} alt="" className="h-11 w-11 rounded-md object-cover" />
                        ) : (
                          <span className="block h-11 w-11 rounded-md bg-slate-200" />
                        )
                      ) : (
                        <span className="block max-w-[18rem] text-slate-700" title={e.text}>
                          {preview(e.text ?? '')}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <EmotionChip label={e.label} size="sm" />
                        {e.simulated && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-900">sim</span>}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{(e.confidence * 100).toFixed(1)}%</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-slate-500">{TIME.format(e.time)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <p className="mb-3 text-sm font-medium text-slate-700">Emotion distribution</p>
            <EmotionDonut labels={entries.map((e) => e.label)} />
          </div>
        </div>
      )}
    </div>
  )
}
