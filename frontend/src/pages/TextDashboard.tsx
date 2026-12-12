import { Activity, Gauge, Hash, Target } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ApiError, api } from '../api/client'
import type { TextMetrics } from '../api/types'
import { ClassDistribution } from '../components/charts/ClassDistribution'
import { ConfusionMatrix } from '../components/charts/ConfusionMatrix'
import { DatasetSplit } from '../components/charts/DatasetSplit'
import { PerClassMetrics } from '../components/charts/PerClassMetrics'
import { TrainingCurves } from '../components/charts/TrainingCurves'
import { InsightsCard } from '../components/metrics/InsightsCard'
import { SessionAnalytics } from '../components/results/SessionAnalytics'
import { TextInput } from '../components/text/TextInput'
import { TextResult, type TextResultState } from '../components/text/TextResult'
import { Callout } from '../components/ui/Callout'
import { DemoBanner } from '../components/ui/DemoBanner'
import { MetricsError } from '../components/ui/MetricsError'
import { PageHeader } from '../components/ui/PageHeader'
import { CardTitle, KpiCard, SectionHeading } from '../components/ui/primitives'
import { SessionHistory } from '../components/ui/SessionHistory'
import { useHealth } from '../context/HealthContext'
import { newId, useSessionHistory } from '../context/SessionContext'
import { useMetrics } from '../hooks/useMetrics'
import { fixed, int, isNum, pct, sci } from '../lib/format'

function KpiRow({ metrics, loading }: { metrics: TextMetrics | null; loading: boolean }) {
  const o = metrics?.overall
  const decimals = metrics?.display?.accuracy_decimals ?? 2
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <KpiCard accent="text" loading={loading} label="Test accuracy" value={pct(o?.accuracy, decimals)} hint={isNum(metrics?.dataset.test) ? `Held-out test split · ${int(metrics?.dataset.test)} tweets` : undefined} icon={<Target className="h-4 w-4" />} />
      <KpiCard accent="text" loading={loading} label="Macro-F1" value={fixed(o?.macro_f1)} hint="Unweighted mean over 13 classes" icon={<Activity className="h-4 w-4" />} />
      <KpiCard accent="text" loading={loading} label="Weighted-F1" value={fixed(o?.weighted_f1)} hint="Weighted by class support" icon={<Gauge className="h-4 w-4" />} />
      <KpiCard accent="text" loading={loading} label="Max tokens" value={isNum(metrics?.notes.max_len) ? String(metrics?.notes.max_len) : '—'} hint="Tokenizer truncation length" icon={<Hash className="h-4 w-4" />} />
    </div>
  )
}

function DatasetCard({ metrics }: { metrics: TextMetrics }) {
  const d = metrics.dataset
  const n = metrics.notes
  const cleaning = Array.isArray(metrics.preprocessing?.cleaning)
    ? (metrics.preprocessing!.cleaning as string[])
    : ['Remove URLs', 'Remove @mentions', 'Strip #', 'Expand contractions', 'Remove non-alphanumerics', 'Collapse whitespace', 'Lowercase']
  const setup: Array<[string, string]> = [
    ['Learning rate', isNum(n.lr) ? sci(n.lr) : '—'],
    ['Weight decay', isNum(n.weight_decay) ? String(n.weight_decay) : '—'],
    ['Batch size (train / eval)', n.batch_size ?? '—'],
    ['Mixed precision (fp16)', n.fp16 === true ? 'Yes' : n.fp16 === false ? 'No' : '—'],
    ['Hardware', n.hardware ?? '—'],
    ['Max tokens', isNum(n.max_len) ? String(n.max_len) : '—'],
  ]
  return (
    <div className="card card-text h-full p-5 sm:p-6">
      <CardTitle
        title="Dataset & training"
        subtitle={
          isNum(d.original) && isNum(d.after_cleaning)
            ? `${int(d.original)} tweets → ${int(d.after_cleaning)} after cleaning`
            : undefined
        }
      />
      <div className="mt-4">
        <DatasetSplit
          accent="text"
          unit="tweets"
          parts={[
            { label: 'Training', value: d.train },
            { label: 'Validation', value: d.val },
            { label: 'Test', value: d.test },
          ]}
        />
      </div>
      <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500">Cleaning steps (in order)</p>
      <ol className="mt-2 flex flex-wrap gap-2">
        {cleaning.map((s, i) => (
          <li key={s} className="chip border-accent-100 bg-accent-50 text-accent-700">
            {i + 1}. {s}
          </li>
        ))}
      </ol>
      <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500">Training setup</p>
      <dl className="mt-1 text-sm">
        {setup.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 border-b border-slate-100 py-1.5">
            <dt className="text-slate-500">{k}</dt>
            <dd className="text-right font-medium text-navy-900">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export default function TextDashboard() {
  const { data: reported, error, loading, reload } = useMetrics('text')
  const { health } = useHealth()
  const history = useSessionHistory('text')
  const maxChars = health?.limits.max_text_chars ?? 1000

  const [text, setText] = useState('')
  const [result, setResult] = useState<TextResultState>({ status: 'idle' })
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => () => abortRef.current?.abort(), [])

  const analyse = async () => {
    const value = text
    if (!value.trim() || value.length > maxChars) return
    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl
    setResult({ status: 'loading' })
    try {
      const prediction = await api.predictText(value, ctrl.signal)
      setResult({ status: 'success', prediction })
      history.add({
        id: newId(),
        label: prediction.predicted_label,
        confidence: prediction.confidence,
        time: new Date(),
        simulated: prediction.mock,
        text: value,
        probabilities: prediction.probabilities,
      })
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setResult({ status: 'error', message: err instanceof ApiError ? err.message : 'Something went wrong. Please try again.' })
    }
  }

  const clear = () => {
    setText('')
    setResult({ status: 'idle' })
  }

  const metrics = reported

  const subtitle = reported ? (
    `${reported.classes.length} emotions · trained on ${int(reported.dataset.train)} tweets`
  ) : loading ? (
    <span className="skeleton inline-block h-4 w-72 align-middle" aria-label="Loading" />
  ) : null

  return (
    <>
      <PageHeader eyebrow="Dashboard 2" title="Text Emotion Dashboard" subtitle={subtitle} accent="text">
        <nav aria-label="On this page" className="flex gap-2 text-sm">
          <a href="#live" className="btn-secondary px-3 py-1.5">A · Live analysis</a>
          <a href="#performance" className="btn-secondary px-3 py-1.5">B · Model performance</a>
        </nav>
      </PageHeader>

      <div className="container-page space-y-6 py-8">
        {error ? <MetricsError error={error} onRetry={reload} /> : <KpiRow metrics={reported} loading={loading} />}

        {/* ---------------- A. Live analysis ---------------- */}
        <section aria-label="Live text analysis" className="space-y-5 pt-4">
          <SectionHeading id="live" letter="A" accent="text" title="Live text analysis" description="Type or paste text and see how the model reads its emotion." />
          <DemoBanner models={['text']} />
          <TextInput value={text} onChange={setText} onAnalyse={analyse} onClear={clear} busy={result.status === 'loading'} maxChars={maxChars} />
          <TextResult state={result} />
          <SessionHistory kind="text" entries={history.entries} onClear={history.clear} />
          <SessionAnalytics entries={history.entries} accent="text" />
        </section>

        {/* ---------------- B. Model performance ---------------- */}
        <section aria-label="Model performance" className="space-y-5 pt-6">
          <SectionHeading
            id="performance"
            letter="B"
            accent="text"
            title="Model performance"
            description="Evaluation of the project's text model as reported in the research paper."
          />

          {metrics && (
            <Callout tone="note">
              <span className="font-medium">Source:</span> {metrics.source ?? 'Project research paper.'}
            </Callout>
          )}

          {loading && !metrics && <div className="skeleton h-96" />}
          {metrics && (
            <>
              <div className="grid gap-5 xl:grid-cols-12">
                <div className="card card-text p-5 sm:p-6 xl:col-span-7">
                  <PerClassMetrics perClass={metrics.per_class} sortable subtitle="Precision, recall, F1-score and support on the test set" />
                  {metrics.notes.support_note && <p className="mt-3 text-xs text-slate-500">{metrics.notes.support_note}</p>}
                </div>
                <div className="card card-text p-5 sm:p-6 xl:col-span-5">
                  <ClassDistribution perClass={metrics.per_class} color="#E8763A" />
                </div>
              </div>

              <div className="card card-text p-5 sm:p-6">
                <ConfusionMatrix
                  matrix={metrics.confusion_matrix}
                  classes={metrics.classes}
                  accent="text"
                  unit="tweets"
                  placeholder={
                    <>
                      The paper does not include the 13×13 confusion matrix, so it is not shown here rather than estimated. Export it
                      from the notebook (Appendix 13.4) into <code>text_metrics.json</code> to display it.
                    </>
                  }
                />
              </div>

              <div className="card card-text p-5 sm:p-6">
                <TrainingCurves
                  history={metrics.training_history}
                  bestEpoch={metrics.notes.best_epoch}
                  subtitle="Accuracy and loss per epoch"
                  placeholder={<>Per-epoch history was not exported with the reported results (Appendix 13.4).</>}
                  footer={
                    metrics.notes.honesty_note ? (
                      <Callout tone="note" title="Note on validation accuracy">
                        {metrics.notes.honesty_note}
                      </Callout>
                    ) : undefined
                  }
                />
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <DatasetCard metrics={metrics} />
                <InsightsCard metrics={metrics} accent="text" />
              </div>
            </>
          )}
        </section>
      </div>
    </>
  )
}
