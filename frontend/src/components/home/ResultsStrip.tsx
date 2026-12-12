import { Info } from 'lucide-react'
import { servingOf, useHealth } from '../../context/HealthContext'
import { useMetrics } from '../../hooks/useMetrics'
import { int, isNum, pct } from '../../lib/format'

function Stat({ value, label, sub, accent, loading }: { value: string; label: string; sub?: string; accent: string; loading: boolean }) {
  return (
    <div className="relative px-5 py-6 sm:px-6">
      <span className={`absolute left-0 top-6 h-10 w-1 rounded-r ${accent}`} aria-hidden="true" />
      {loading ? <div className="skeleton h-10 w-28" /> : <p className="text-4xl font-extrabold tracking-tight text-navy-900">{value}</p>}
      <p className="mt-1 text-sm font-semibold text-slate-700">{label}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  )
}

/** Headline results (spec 9.1), read from the metrics JSON files, never hard-coded. */
export function ResultsStrip() {
  const face = useMetrics('face')
  const text = useMetrics('text')
  const { status, health } = useHealth()
  const f = face.data
  const t = text.data
  const loading = face.loading || text.loading
  const faceImages = f ? (f.dataset.train ?? 0) + (f.dataset.val ?? 0) + (f.dataset.test ?? 0) : null
  const standIns = [servingOf(status, health?.face), servingOf(status, health?.text)].some((s) => s === 'substitute' || s === 'reproduction' || s === 'mock')

  return (
    <section aria-label="Project results" className="container-page relative z-10 -mt-10">
      <div className="card grid grid-cols-2 divide-slate-100 overflow-hidden lg:grid-cols-4 lg:divide-x">
        <Stat loading={loading} accent="bg-brand-600" value={pct(f?.overall.accuracy, f?.display?.accuracy_decimals ?? 2)} label="Facial test accuracy" sub={f ? `${f.classes.length} emotions` : undefined} />
        <Stat loading={loading} accent="bg-accent-500" value={pct(t?.overall.accuracy, t?.display?.accuracy_decimals ?? 2)} label="Text test accuracy" sub={t ? `${t.classes.length} emotions` : undefined} />
        <Stat loading={loading} accent="bg-navy-900" value={f && t ? `${f.classes.length} + ${t.classes.length}` : '—'} label="Emotion classes" sub="Facial + text label sets" />
        <Stat
          loading={loading}
          accent="bg-emerald-600"
          value={isNum(faceImages) && isNum(t?.dataset.after_cleaning) ? `${Math.round((faceImages + (t?.dataset.after_cleaning ?? 0)) / 1000)}K+` : '—'}
          label="Training & test samples"
          sub={isNum(faceImages) && t ? `${int(faceImages)} face images · ${int(t.dataset.after_cleaning)} tweets` : undefined}
        />
      </div>
      <p className="mt-3 flex items-start gap-1.5 px-1 text-xs text-slate-500">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Test accuracies are the project models’ reported results on their held-out test sets. They are two separate models; there is no
          combined accuracy.
          {standIns && (
            <>
              {' '}The live demos use demonstration models.
            </>
          )}
        </span>
      </p>
    </section>
  )
}
