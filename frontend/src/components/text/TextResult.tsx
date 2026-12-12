import { ChevronDown, Clock, Hash, MessageSquareText } from 'lucide-react'
import type { TextPrediction } from '../../api/types'
import { emotionMeta } from '../../data/emotions'
import { sortByScore } from '../../lib/stats'
import { ConfidenceGauge } from '../charts/ConfidenceGauge'
import { EmotionRadar } from '../charts/EmotionRadar'
import { ProbBars } from '../charts/ProbBars'
import { PredictionStats } from '../results/PredictionStats'
import { Callout } from '../ui/Callout'
import { SimulatedBadge } from '../ui/ProvenanceBadge'
import { CardTitle, EmotionChip } from '../ui/primitives'

export type TextResultState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; prediction: TextPrediction }

const CLEANING_STEPS = ['URLs removed', '@mentions removed', '# stripped', 'Contractions expanded', 'Symbols removed', 'Whitespace collapsed', 'Lower-cased']

/** Collapsible preprocessing panel (spec 7.2): original, cleaned text, token count, truncation. */
function PreprocessingPanel({ p }: { p: TextPrediction }) {
  return (
    <details className="group rounded-xl border border-slate-200 bg-slate-50/60 open:bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50">
        <span className="flex flex-wrap items-center gap-2">
          Preprocessing
          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">
            {p.tokens_approximate ? '≈' : ''}
            {p.num_tokens} tokens
          </span>
          {p.truncated && (
            <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">Truncated to {p.max_tokens} tokens</span>
          )}
        </span>
        <ChevronDown className="h-4 w-4 text-slate-500 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-4 border-t border-slate-200 px-4 py-4 text-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Original input</p>
          <p className="mt-1 whitespace-pre-wrap break-words rounded-lg bg-slate-50 px-3 py-2 text-slate-800">{p.input_text}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Cleaned text (sent to the tokenizer)</p>
          <p className="mt-1 break-words rounded-lg bg-accent-50 px-3 py-2 font-mono text-[13px] text-slate-800">{p.cleaned_text}</p>
        </div>
        <ul className="flex flex-wrap gap-1.5" aria-label="Cleaning steps applied">
          {CLEANING_STEPS.map((s, i) => (
            <li key={s} className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs text-slate-600">
              {i + 1}. {s}
            </li>
          ))}
        </ul>
        <dl className="grid gap-3 sm:grid-cols-3">
          <div>
            <dt className="text-xs text-slate-500">Tokens used</dt>
            <dd className="font-semibold text-navy-900">
              {p.tokens_approximate ? '≈ ' : ''}
              {p.num_tokens} / {p.max_tokens}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Truncated</dt>
            <dd className={`font-semibold ${p.truncated ? 'text-red-700' : 'text-navy-900'}`}>{p.truncated ? `Yes: input exceeds ${p.max_tokens} tokens` : 'No'}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Characters</dt>
            <dd className="font-semibold text-navy-900">
              {p.input_text.length} → {p.cleaned_text.length}
            </dd>
          </div>
        </dl>
        {p.tokens_approximate && (
          <p className="text-xs text-slate-500">
            ≈ Demo mode: the token count is an estimate.
          </p>
        )}
      </div>
    </details>
  )
}

function Skeleton() {
  return (
    <div className="grid gap-6 xl:grid-cols-[16rem_minmax(0,1fr)_minmax(0,1fr)]" aria-busy="true" aria-label="Analysing text">
      <div className="flex flex-col items-center gap-3">
        <div className="skeleton h-14 w-14 rounded-full" />
        <div className="skeleton h-7 w-32" />
        <div className="skeleton h-20 w-40 rounded-t-full" />
      </div>
      <div className="space-y-2.5">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="skeleton h-4" style={{ width: `${96 - i * 6}%` }} />
        ))}
      </div>
      <div className="skeleton hidden h-64 rounded-full xl:block" />
    </div>
  )
}

function EmptyState() {
  return (
    <div className="flex min-h-[14rem] flex-col items-center justify-center text-center">
      <div className="relative">
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-accent-50 text-accent-600">
          <MessageSquareText className="h-10 w-10" aria-hidden="true" />
        </span>
        <span className="absolute -right-3 -top-2 text-2xl" aria-hidden="true">{'\u{1F929}'}</span>
        <span className="absolute -bottom-1 -left-4 text-2xl" aria-hidden="true">{'\u{1F61F}'}</span>
      </div>
      <p className="mt-5 font-semibold text-navy-900">No analysis yet</p>
      <p className="mt-1 max-w-sm text-sm text-slate-500">
        Type some text or pick an example, then click <span className="font-medium text-slate-700">Analyse emotion</span> to see all
        13 emotion probabilities.
      </p>
    </div>
  )
}

/** Result card (spec 7.2): emoji, label, gauge, top-3, all 13 probabilities, radar and preprocessing. */
export function TextResult({ state }: { state: TextResultState }) {
  return (
    <div className="card card-text flex flex-col gap-5 p-5 sm:p-6" aria-live="polite">
      <CardTitle
        title="Prediction"
        action={state.status === 'success' ? <SimulatedBadge mock={state.prediction.mock} /> : undefined}
      />
      {state.status === 'idle' && <EmptyState />}
      {state.status === 'loading' && <Skeleton />}
      {state.status === 'error' && (
        <Callout tone="error" role="alert" title="Analysis failed">
          {state.message}
        </Callout>
      )}
      {state.status === 'success' && <Body p={state.prediction} />}
    </div>
  )
}

function Body({ p }: { p: TextPrediction }) {
  const m = emotionMeta(p.predicted_label)
  const top3 = sortByScore(p.probabilities).slice(0, 3)
  return (
    <div className="animate-fade-up space-y-5">
      <div className="grid gap-6 xl:grid-cols-[16rem_minmax(0,1fr)_minmax(0,1fr)]">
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
          <div className="mt-4 w-full">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Top 3</p>
            <ol className="mt-2 flex flex-wrap justify-center gap-1.5">
              {top3.map((t, i) => (
                <li key={t.label} className="flex items-center gap-1">
                  <span className="text-xs text-slate-400">{i + 1}.</span>
                  <EmotionChip label={t.label} value={`${(t.score * 100).toFixed(t.score < 0.1 ? 1 : 0)}%`} size="sm" />
                </li>
              ))}
            </ol>
          </div>
        </div>
        <figure>
          <figcaption className="mb-3 text-sm font-medium text-slate-700">All 13 emotions, highest first</figcaption>
          <ProbBars probabilities={p.probabilities} labelWidth="7rem" />
        </figure>
        <figure>
          <figcaption className="text-sm font-medium text-slate-700">Emotion profile</figcaption>
          <EmotionRadar probabilities={p.probabilities} color="#E8763A" height={320} />
        </figure>
      </div>

      <PredictionStats
        probabilities={p.probabilities}
        confidence={p.confidence}
        inferenceMs={p.inference_ms}
        extra={{
          icon: <Hash className="h-3.5 w-3.5" aria-hidden="true" />,
          label: 'Tokens',
          value: `${p.tokens_approximate ? '≈' : ''}${p.num_tokens} / ${p.max_tokens}`,
          hint: p.truncated ? 'Input was truncated' : 'Within the 128-token limit',
        }}
      />

      {p.confidence < 0.5 && (
        <Callout tone="warning" title="Low confidence — the text may express mixed or subtle emotions">
          The top emotion has less than 50% probability. Check the top-3 list as well.
        </Callout>
      )}
      {p.truncated && (
        <Callout tone="warning" title={`Input exceeds ${p.max_tokens} tokens`}>
          Only the first {p.max_tokens} tokens were used for this prediction.
        </Callout>
      )}

      <PreprocessingPanel p={p} />

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Inference time: <strong className="text-slate-700">{p.inference_ms} ms</strong>
        </span>
      </div>
    </div>
  )
}
