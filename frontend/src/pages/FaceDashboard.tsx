import { Activity, Boxes, Gauge, Layers, Target } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ApiError, api } from '../api/client'
import type { FaceMetrics } from '../api/types'
import { ConfusionMatrix } from '../components/charts/ConfusionMatrix'
import { DatasetSplit } from '../components/charts/DatasetSplit'
import { PerClassMetrics } from '../components/charts/PerClassMetrics'
import { TrainingCurves } from '../components/charts/TrainingCurves'
import { FaceResult, type FaceResultState } from '../components/face/FaceResult'
import { ImageInput, type InputTab } from '../components/face/ImageInput'
import { InsightsCard } from '../components/metrics/InsightsCard'
import { SessionAnalytics } from '../components/results/SessionAnalytics'
import { Callout } from '../components/ui/Callout'
import { DemoBanner } from '../components/ui/DemoBanner'
import { MetricsError } from '../components/ui/MetricsError'
import { PageHeader } from '../components/ui/PageHeader'
import { CardTitle, KpiCard, SectionHeading } from '../components/ui/primitives'
import { SessionHistory } from '../components/ui/SessionHistory'
import { useHealth } from '../context/HealthContext'
import { newId, useSessionHistory } from '../context/SessionContext'
import { useMetrics } from '../hooks/useMetrics'
import { compact, fixed, int, isNum, pct } from '../lib/format'
import { useSelectedImage } from '../hooks/useSelectedImage'
import { DEFAULT_MAX_UPLOAD, makeThumbnail } from '../lib/image'

function KpiRow({ metrics, loading }: { metrics: FaceMetrics | null; loading: boolean }) {
  const o = metrics?.overall
  const decimals = metrics?.display?.accuracy_decimals ?? 2
  const testN = metrics?.dataset.test
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <KpiCard loading={loading} label="Test accuracy" value={pct(o?.accuracy, decimals)} hint={isNum(testN) ? `Held-out test set · ${int(testN)} images` : undefined} icon={<Target className="h-4 w-4" />} />
      <KpiCard loading={loading} label="Macro-F1" value={fixed(o?.macro_f1)} hint="Unweighted mean over 7 classes" icon={<Activity className="h-4 w-4" />} />
      <KpiCard loading={loading} label="Weighted-F1" value={fixed(o?.weighted_f1)} hint="Weighted by class support" icon={<Gauge className="h-4 w-4" />} />
      <KpiCard loading={loading} label="Parameters" value={compact(metrics?.notes.params)} hint="Trainable parameters" icon={<Boxes className="h-4 w-4" />} />
    </div>
  )
}

function DatasetCard({ metrics }: { metrics: FaceMetrics }) {
  const prep = metrics.preprocessing ?? {}
  const inference = Array.isArray(prep.inference) ? prep.inference : []
  const augmentation = Array.isArray(prep.augmentation) ? prep.augmentation : []
  const training = metrics.training ?? {}
  const trainingRows: Array<[string, string]> = [
    ['Best epoch', isNum(metrics.notes.best_epoch) ? String(metrics.notes.best_epoch) : '—'],
    ['Stopped at epoch', isNum(metrics.notes.stopped_epoch) ? `${metrics.notes.stopped_epoch} (early stopping)` : '—'],
    ['Optimizer', training.optimizer ? String(training.optimizer) : 'Not reported'],
    ['Learning rate', isNum(training.learning_rate) ? String(training.learning_rate) : 'Not reported'],
    ['Batch size', isNum(training.batch_size) ? String(training.batch_size) : 'Not reported'],
  ]
  return (
    <div className="card card-face h-full p-5 sm:p-6">
      <CardTitle title="Dataset & training" subtitle={`${int((metrics.dataset.train ?? 0) + (metrics.dataset.val ?? 0) + (metrics.dataset.test ?? 0))} facial images, 7 classes`} />
      <div className="mt-4">
        <DatasetSplit
          accent="face"
          unit="images"
          parts={[
            { label: 'Training', value: metrics.dataset.train },
            { label: 'Validation', value: metrics.dataset.val },
            { label: 'Test', value: metrics.dataset.test },
          ]}
        />
      </div>
      {inference.length > 0 && (
        <div className="mt-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Preprocessing</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {inference.map((s) => (
              <li key={s} className="chip border-brand-100 bg-brand-50 text-brand-700">{s}</li>
            ))}
          </ul>
        </div>
      )}
      {augmentation.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Training augmentation</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {augmentation.map((s) => (
              <li key={s} className="chip border-slate-200 bg-slate-50 text-slate-700">{s}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500">Training</p>
      <dl className="mt-1 text-sm">
        {trainingRows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 border-b border-slate-100 py-1.5">
            <dt className="text-slate-500">{k}</dt>
            <dd className={`text-right ${v === 'Not reported' ? 'italic text-slate-400' : 'font-medium text-navy-900'}`}>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export default function FaceDashboard() {
  const { data: metrics, error, loading, reload } = useMetrics('face')
  const { health } = useHealth()
  const history = useSessionHistory('face')
  const maxBytes = health?.limits.max_upload_bytes ?? DEFAULT_MAX_UPLOAD

  const [tab, setTab] = useState<InputTab>('upload')
  const [uploadImage, setUploadImage] = useSelectedImage()
  const [webcamImage, setWebcamImage] = useSelectedImage()
  const [autoCrop, setAutoCrop] = useState(true)
  const [result, setResult] = useState<FaceResultState>({ status: 'idle' })
  const abortRef = useRef<AbortController | null>(null)
  const resultUrlRef = useRef<string | null>(null)

  useEffect(
    () => () => {
      abortRef.current?.abort()
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current)
    },
    [],
  )

  const analyse = async () => {
    const img = tab === 'upload' ? uploadImage : webcamImage
    if (!img) return
    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl
    setResult({ status: 'loading' })
    try {
      const prediction = await api.predictFace(img.blob, img.name, autoCrop, ctrl.signal)
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current)
      const imageUrl = URL.createObjectURL(img.blob)
      resultUrlRef.current = imageUrl
      setResult({ status: 'success', prediction, imageUrl })
      const thumb = await makeThumbnail(img.blob)
      history.add({
        id: newId(),
        label: prediction.predicted_label,
        confidence: prediction.confidence,
        time: new Date(),
        simulated: prediction.mock,
        thumb,
        probabilities: prediction.probabilities,
      })
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setResult({ status: 'error', message: err instanceof ApiError ? err.message : 'Something went wrong. Please try again.' })
    }
  }

  const subtitle = metrics ? (
    `${metrics.classes.length} emotions · trained on ${int(metrics.dataset.train)} facial images`
  ) : loading ? (
    <span className="skeleton inline-block h-4 w-72 align-middle" aria-label="Loading" />
  ) : null

  return (
    <>
      <PageHeader eyebrow="Dashboard 1" title="Facial Emotion Dashboard" subtitle={subtitle} accent="face">
        <nav aria-label="On this page" className="flex gap-2 text-sm">
          <a href="#live" className="btn-secondary px-3 py-1.5">A · Live analysis</a>
          <a href="#performance" className="btn-secondary px-3 py-1.5">B · Model performance</a>
        </nav>
      </PageHeader>

      <div className="container-page space-y-6 py-8">
        {error ? <MetricsError error={error} onRetry={reload} /> : <KpiRow metrics={metrics} loading={loading} />}

        {/* ---------------- A. Live analysis ---------------- */}
        <section aria-labelledby="live-title" className="space-y-5 pt-4">
          <SectionHeading id="live" letter="A" title="Live emotion analysis" description="Try the model on your own photo or webcam frame." />
          <span id="live-title" className="sr-only">Live emotion analysis</span>
          <DemoBanner models={['face']} />
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-12">
            <div className="flex flex-col gap-5 xl:col-span-5">
              <ImageInput
                tab={tab}
                onTabChange={setTab}
                uploadImage={uploadImage}
                webcamImage={webcamImage}
                onUploadImage={setUploadImage}
                onWebcamImage={setWebcamImage}
                autoCrop={autoCrop}
                onAutoCropChange={setAutoCrop}
                onAnalyse={analyse}
                busy={result.status === 'loading'}
                maxBytes={maxBytes}
              />
            </div>
            <div className="xl:col-span-7">
              <FaceResult state={result} />
            </div>
          </div>
          <SessionHistory kind="face" entries={history.entries} onClear={history.clear} />
          <SessionAnalytics entries={history.entries} accent="face" />
        </section>

        {/* ---------------- B. Model performance ---------------- */}
        <section aria-labelledby="perf-title" className="space-y-5 pt-6">
          <SectionHeading
            id="performance"
            letter="B"
            title="Model performance"
            description="Evaluation of the project's facial model on its held-out test set."
          />
          <span id="perf-title" className="sr-only">Model performance</span>
          {metrics && (
            <Callout tone="note">
              <span className="font-medium">Source:</span> {metrics.source ?? 'Project research paper.'}
            </Callout>
          )}
          {loading && !metrics && <div className="skeleton h-96" />}
          {metrics && (
            <>
              <div className="grid gap-5 xl:grid-cols-12">
                <div className="card card-face p-5 sm:p-6 xl:col-span-6">
                  <PerClassMetrics perClass={metrics.per_class} subtitle="Precision, recall and F1-score on the test set" />
                </div>
                <div className="card card-face p-5 sm:p-6 xl:col-span-6">
                  <ConfusionMatrix
                    matrix={metrics.confusion_matrix}
                    classes={metrics.classes}
                    accent="face"
                    unit="images"
                    placeholder={
                      <>
                        The confusion matrix is not in <code>face_metrics.json</code> yet. Export the confusion matrix from the
                        notebook (Appendix 13.4) instead of estimating it.
                      </>
                    }
                  />
                </div>
              </div>

              <div className="card card-face p-5 sm:p-6">
                <TrainingCurves
                  history={metrics.training_history}
                  bestEpoch={metrics.notes.best_epoch}
                  subtitle="Accuracy and loss per epoch for the training and validation sets"
                  placeholder={
                    <>
                      Per-epoch history was not exported with the reported results. Export{' '}
                      <code>history.history</code> from the notebook (Appendix 13.4) to draw the curves.
                    </>
                  }
                  footer={
                    <div className="flex flex-wrap gap-2 text-sm">
                      {isNum(metrics.notes.best_epoch) && (
                        <span className="chip border-slate-200 bg-slate-50 text-slate-700">
                          <Layers className="h-3.5 w-3.5" aria-hidden="true" /> Best epoch: {metrics.notes.best_epoch}
                        </span>
                      )}
                      {isNum(metrics.notes.stopped_epoch) && (
                        <span className="chip border-slate-200 bg-slate-50 text-slate-700">Early stopping at epoch {metrics.notes.stopped_epoch}</span>
                      )}
                    </div>
                  }
                />
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <DatasetCard metrics={metrics} />
                <InsightsCard metrics={metrics} accent="face" />
              </div>
            </>
          )}
        </section>
      </div>
    </>
  )
}
