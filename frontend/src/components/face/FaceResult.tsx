import { Clock, ScanFace } from 'lucide-react'
import type { FacePrediction } from '../../api/types'
import { emotionMeta } from '../../data/emotions'
import { ConfidenceGauge } from '../charts/ConfidenceGauge'
import { EmotionRadar } from '../charts/EmotionRadar'
import { ProbBars } from '../charts/ProbBars'
import { PredictionStats } from '../results/PredictionStats'
import { Callout } from '../ui/Callout'
import { SimulatedBadge } from '../ui/ProvenanceBadge'
import { CardTitle, EmotionChip } from '../ui/primitives'

export type FaceResultState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; prediction: FacePrediction; imageUrl: string }

/** The analysed image with the detected face box drawn on an overlay in image-pixel coordinates. */
export function FacePreview({ url, prediction }: { url: string; prediction: FacePrediction }) {
  const { face_box: box, image_size: size } = prediction
  const color = emotionMeta(prediction.predicted_label).color
  return (
    <div className="flex items-center justify-center overflow-hidden rounded-xl bg-slate-100 p-2">
      <div className="relative inline-block">
        <img src={url} alt="Analysed image" className="block max-h-64 w-auto max-w-full rounded-lg" />
        {box && (
          <>
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox={`0 0 ${size.w} ${size.h}`}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="none" stroke="#FFFFFF" strokeWidth={5} vectorEffect="non-scaling-stroke" rx={4} />
              <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="none" stroke={color} strokeWidth={3} vectorEffect="non-scaling-stroke" rx={4} />
            </svg>
            <span
              className="absolute -translate-y-full rounded-t-md px-1.5 py-0.5 text-[10px] font-semibold text-white"
              style={{ left: `${(box.x / size.w) * 100}%`, top: `${(box.y / size.h) * 100}%`, background: '#13274F' }}
            >
              Face
            </span>
          </>
        )}
      </div>
    </div>
  )
}

function ResultSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Analysing image">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="skeleton h-56" />
        <div className="flex flex-col items-center justify-center gap-3">
          <div className="skeleton h-14 w-14 rounded-full" />
          <div className="skeleton h-7 w-32" />
          <div className="skeleton h-20 w-40 rounded-t-full" />
        </div>
      </div>
      <div className="space-y-2.5">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="skeleton h-4" style={{ width: `${95 - i * 9}%` }} />
        ))}
      </div>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="flex h-full min-h-[18rem] flex-col items-center justify-center text-center">
      <div className="relative">
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-50 text-brand-600">
          <ScanFace className="h-10 w-10" aria-hidden="true" />
        </span>
        <span className="absolute -right-3 -top-2 text-2xl" aria-hidden="true">{'\u{1F60A}'}</span>
        <span className="absolute -bottom-1 -left-4 text-2xl" aria-hidden="true">{'\u{1F632}'}</span>
      </div>
      <p className="mt-5 font-semibold text-navy-900">No analysis yet</p>
      <p className="mt-1 max-w-xs text-sm text-slate-500">
        Upload or capture a face, then click <span className="font-medium text-slate-700">Analyse emotion</span> to see the
        predicted emotion and all seven probabilities.
      </p>
    </div>
  )
}

/** Result card (spec 6.2): empty state, skeleton, prediction details and warnings. */
export function FaceResult({ state }: { state: FaceResultState }) {
  return (
    <div className="card card-face flex h-full flex-col gap-5 p-5 sm:p-6" aria-live="polite">
      <CardTitle
        title="Prediction"
        action={state.status === 'success' ? <SimulatedBadge mock={state.prediction.mock} /> : undefined}
      />

      {state.status === 'idle' && <EmptyState />}
      {state.status === 'loading' && <ResultSkeleton />}
      {state.status === 'error' && (
        <Callout tone="error" role="alert" title="Analysis failed">
          {state.message}
        </Callout>
      )}
      {state.status === 'success' && <ResultBody prediction={state.prediction} imageUrl={state.imageUrl} />}
    </div>
  )
}

function ResultBody({ prediction: p, imageUrl }: { prediction: FacePrediction; imageUrl: string }) {
  const m = emotionMeta(p.predicted_label)
  const sorted = [...p.probabilities].sort((a, b) => b.score - a.score)
  const second = sorted[1]

  return (
    <div className="animate-fade-up space-y-5">
      <div className="grid items-center gap-5 sm:grid-cols-2">
        <FacePreview url={imageUrl} prediction={p} />
        <div className="flex flex-col items-center text-center">
          <p className="eyebrow text-slate-500">Predicted emotion</p>
          <p className="mt-1 text-6xl leading-none" aria-hidden="true">
            {m.emoji}
          </p>
          <p className="mt-2 text-3xl font-bold" style={{ color: m.textColor }}>
            {m.name}
          </p>
          <div className="mt-3">
            <ConfidenceGauge value={p.confidence} color={m.color} />
          </div>
          {second && (
            <p className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm text-slate-600">
              Second guess: <EmotionChip label={second.label} value={`${(second.score * 100).toFixed(second.score < 0.1 ? 1 : 0)}%`} size="sm" />
            </p>
          )}
        </div>
      </div>

      {(p.confidence < 0.5 || (p.auto_crop && !p.face_detected)) && (
        <div className="space-y-2">
          {p.confidence < 0.5 && (
            <Callout tone="warning" title="Low confidence — the expression may be ambiguous">
              The top emotion has less than 50% probability. Consider the second guess as well.
            </Callout>
          )}
          {p.auto_crop && !p.face_detected && (
            <Callout tone="warning" title="No face detected — predicted on the whole image; results may be unreliable">
              Try a well-lit, front-facing photo where the face fills more of the frame.
            </Callout>
          )}
        </div>
      )}

      <PredictionStats probabilities={p.probabilities} confidence={p.confidence} inferenceMs={p.inference_ms} />

      <div className="grid gap-6 xl:grid-cols-2">
        <figure>
          <figcaption className="mb-3 text-sm font-medium text-slate-700">All emotions, highest first</figcaption>
          <ProbBars probabilities={p.probabilities} labelWidth="6.5rem" />
        </figure>
        <figure>
          <figcaption className="text-sm font-medium text-slate-700">Emotion profile</figcaption>
          <EmotionRadar probabilities={p.probabilities} color="#2B5CB8" height={260} />
        </figure>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Inference time: <strong className="text-slate-700">{p.inference_ms} ms</strong>
        </span>
        <span>
          {p.auto_crop ? (p.face_detected ? 'Auto-crop: face found' : 'Auto-crop: no face found') : 'Auto-crop off: whole image used'} ·{' '}
          {p.image_size.w}×{p.image_size.h}px
        </span>
      </div>
    </div>
  )
}
