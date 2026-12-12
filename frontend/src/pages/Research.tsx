import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  BarChart3,
  BookOpen,
  Brain,
  Database,
  ExternalLink,
  Filter,
  Lightbulb,
  Rocket,
  Search,
  Sparkles,
  Target,
  Users,
} from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import type { FaceMetrics, TextMetrics } from '../api/types'
import { DatasetSplit } from '../components/charts/DatasetSplit'
import { PageHeader } from '../components/ui/PageHeader'
import { PROJECT } from '../data/project'
import references from '../data/references.json'
import { CNN_LAYERS, DISTILBERT_BLOCKS, FUTURE_WORK, LIMITATIONS, LITERATURE, RESEARCH_GAPS, TOC } from '../data/research'
import { useMetrics } from '../hooks/useMetrics'
import { compact, fixed, int, isNum, pct, sci } from '../lib/format'

interface Reference {
  n: number
  ieee: string
  doi: string | null
  verified: boolean
  note: string | null
}
const REFS = references as Reference[]
const NOT_REPORTED = 'Not reported'

// ---- layout helpers -----------------------------------------------------------------------------

function Section({ id, eyebrow, title, children, icon }: { id: string; eyebrow: string; title: string; children: ReactNode; icon: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 border-b border-slate-200 py-12 first:pt-0 last:border-0">
      <p className="eyebrow flex items-center gap-2 text-brand-600">
        <span aria-hidden="true">{icon}</span>
        {eyebrow}
      </p>
      <h2 id={`${id}-title`} className="mt-1.5 text-2xl font-bold sm:text-3xl">
        {title}
      </h2>
      <div className="mt-6">{children}</div>
    </section>
  )
}

function Toc() {
  return (
    <nav aria-label="On this page" className="sticky top-24 hidden xl:block">
      <p className="eyebrow text-slate-500">On this page</p>
      <ol className="mt-3 space-y-1 border-l border-slate-200 text-sm">
        {TOC.map((t) => (
          <li key={t.id}>
            <a href={`#${t.id}`} className="-ml-px block border-l-2 border-transparent py-1 pl-3 text-slate-600 hover:border-brand-600 hover:text-navy-900">
              {t.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}

// ---- methodology -----------------------------------------------------------------------------------

const STEPS = [
  { icon: <Database className="h-5 w-5" />, title: 'Data collection', face: 'Labelled facial-expression images, 7 classes', text: 'CrowdFlower-style tweets, 13 emotion labels' },
  { icon: <Filter className="h-5 w-5" />, title: 'Preprocessing', face: 'RGB, resize 224×224, rescale 1/255, augmentation', text: 'Clean text, lowercase, WordPiece tokenise (128)' },
  { icon: <Sparkles className="h-5 w-5" />, title: 'Feature extraction', face: 'Learned by 4 convolution + pooling blocks', text: 'Contextual embeddings from 6 transformer blocks' },
  { icon: <Brain className="h-5 w-5" />, title: 'Training', face: 'Supervised; early stopping on validation', text: 'Fine-tuning; best checkpoint on validation' },
  { icon: <BarChart3 className="h-5 w-5" />, title: 'Evaluation', face: 'Held-out test set', text: 'Held-out test split' },
]

function Methodology() {
  return (
    <ol className="grid gap-3 lg:grid-cols-5">
      {STEPS.map((s, i) => (
        <li key={s.title} className="relative">
          <div className="card h-full p-4">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-white" aria-hidden="true">
                {s.icon}
              </span>
              <span className="text-xs font-semibold text-slate-400">Step {i + 1}</span>
            </div>
            <p className="mt-3 font-semibold text-navy-900">{s.title}</p>
            <p className="mt-2 border-l-2 border-brand-600 pl-2 text-xs text-slate-600">
              <span className="font-semibold text-brand-700">Face:</span> {s.face}
            </p>
            <p className="mt-1.5 border-l-2 border-accent-500 pl-2 text-xs text-slate-600">
              <span className="font-semibold text-accent-700">Text:</span> {s.text}
            </p>
          </div>
          {i < STEPS.length - 1 && (
            <ArrowRight className="absolute -right-3 top-1/2 z-10 hidden h-5 w-5 -translate-y-1/2 rounded-full bg-slate-50 text-slate-400 lg:block" aria-hidden="true" />
          )}
        </li>
      ))}
    </ol>
  )
}

// ---- data ------------------------------------------------------------------------------------------------

function DataSection({ face, text }: { face: FaceMetrics | null; text: TextMetrics | null }) {
  const aug = Array.isArray(face?.preprocessing?.augmentation) ? (face!.preprocessing!.augmentation as string[]) : []
  const inf = Array.isArray(face?.preprocessing?.inference) ? (face!.preprocessing!.inference as string[]) : []
  const cleaning = Array.isArray(text?.preprocessing?.cleaning) ? (text!.preprocessing!.cleaning as string[]) : []
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="card card-face p-5 sm:p-6">
        <h3 className="text-lg font-semibold">Facial images</h3>
        <p className="mt-1 text-sm text-slate-600">
          {face ? `${int((face.dataset.train ?? 0) + (face.dataset.val ?? 0) + (face.dataset.test ?? 0))} labelled face images across ${face.classes.length} emotions.` : '—'}
        </p>
        {face && (
          <div className="mt-4">
            <DatasetSplit accent="face" unit="images" parts={[{ label: 'Training', value: face.dataset.train }, { label: 'Validation', value: face.dataset.val }, { label: 'Test', value: face.dataset.test }]} />
          </div>
        )}
        <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500">Preprocessing (training and inference)</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {inf.map((s) => (
            <li key={s} className="chip border-brand-100 bg-brand-50 text-brand-700">{s}</li>
          ))}
        </ul>
        <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Augmentation (training only)</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {aug.map((s) => (
            <li key={s} className="chip border-slate-200 bg-slate-50 text-slate-700">{s}</li>
          ))}
        </ul>
      </div>
      <div className="card card-text p-5 sm:p-6">
        <h3 className="text-lg font-semibold">Text (tweets)</h3>
        <p className="mt-1 text-sm text-slate-600">
          {text && isNum(text.dataset.original) ? `${int(text.dataset.original)} tweets, ${int(text.dataset.after_cleaning)} after cleaning, across ${text.classes.length} emotions.` : '—'}
        </p>
        {text && (
          <div className="mt-4">
            <DatasetSplit accent="text" unit="tweets" parts={[{ label: 'Training', value: text.dataset.train }, { label: 'Validation', value: text.dataset.val }, { label: 'Test', value: text.dataset.test }]} />
          </div>
        )}
        <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500">Cleaning pipeline (in this order)</p>
        <ol className="mt-2 flex flex-wrap gap-2">
          {cleaning.map((s, i) => (
            <li key={s} className="chip border-accent-100 bg-accent-50 text-accent-700">
              {i + 1}. {s}
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-slate-600">
          Tokenised with the <span className="font-medium">distilbert-base-uncased</span> tokenizer, truncated at {isNum(text?.notes.max_len) ? text?.notes.max_len : '—'} tokens.
        </p>
      </div>
    </div>
  )
}

// ---- architectures -----------------------------------------------------------------------------------

const LAYER_STYLE: Record<string, { color: string; label: string }> = {
  input: { color: '#94A3B8', label: 'Input' },
  conv: { color: '#2B5CB8', label: 'Convolution' },
  pool: { color: '#8FB4F5', label: 'Max pooling' },
  flat: { color: '#64748B', label: 'Flatten' },
  dense: { color: '#E8763A', label: 'Dense' },
  drop: { color: '#CBD5E1', label: 'Dropout' },
  out: { color: '#13274F', label: 'Output' },
}

function blockSize(layer: (typeof CNN_LAYERS)[number]): { w: number; h: number } {
  const side = parseInt(layer.shape, 10)
  if (layer.kind === 'flat') return { w: 10, h: 150 }
  if (layer.kind === 'dense' || layer.kind === 'drop') return { w: 18, h: 90 }
  if (layer.kind === 'out') return { w: 18, h: 36 }
  const h = Math.round(30 + (side / 224) * 120)
  return { w: layer.kind === 'pool' ? 16 : 26, h }
}

function CnnDiagram({ reportedParams }: { reportedParams: number | null | undefined }) {
  const total = CNN_LAYERS.reduce((s, l) => s + l.params, 0)
  const matches = isNum(reportedParams) && reportedParams === total
  return (
    <div className="card card-face p-5 sm:p-6">
      <h3 className="text-lg font-semibold">Custom CNN (facial branch)</h3>
      <p className="mt-1 text-sm text-slate-600">Four convolution + max-pooling blocks with 32 / 64 / 128 / 256 filters, followed by a dense classifier. Block height is proportional to the feature-map size.</p>
      <div className="mt-5 overflow-x-auto pb-2">
        <div className="flex min-w-[760px] items-end justify-between gap-1.5" role="img" aria-label="CNN layer diagram: input 224×224×3, four conv and pool blocks down to 12×12×256, flatten, dense 256, dropout, dense 7 softmax">
          {CNN_LAYERS.map((l, i) => {
            const { w, h } = blockSize(l)
            return (
              <div key={i} className="flex flex-col items-center gap-1.5">
                <div className="rounded-[4px]" style={{ width: w, height: h, background: LAYER_STYLE[l.kind].color, boxShadow: '3px -3px 0 rgba(19,39,79,0.12)' }} />
                <span className="w-14 text-center text-[10px] leading-tight text-slate-600">{l.shape}</span>
              </div>
            )
          })}
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600" aria-label="Legend">
        {Object.entries(LAYER_STYLE).map(([k, s]) => (
          <li key={k} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} aria-hidden="true" /> {s.label}
          </li>
        ))}
      </ul>
      <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[460px] text-sm">
          <thead className="bg-navy-900 text-left text-xs uppercase tracking-wide text-white">
            <tr>
              <th scope="col" className="px-3 py-2.5 font-semibold">Layer</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Output shape</th>
              <th scope="col" className="px-3 py-2.5 text-right font-semibold">Parameters</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {CNN_LAYERS.map((l, i) => (
              <tr key={i}>
                <td className="px-3 py-1.5">
                  <span className="mr-2 inline-block h-2 w-2 rounded-sm align-middle" style={{ background: LAYER_STYLE[l.kind].color }} aria-hidden="true" />
                  {l.name}
                </td>
                <td className="px-3 py-1.5 tabular-nums text-slate-600">{l.shape}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{l.params ? l.params.toLocaleString('en-US') : '—'}</td>
              </tr>
            ))}
            <tr className="bg-slate-50 font-semibold">
              <td className="px-3 py-2" colSpan={2}>
                Total trainable parameters
              </td>
              <td className="px-3 py-2 text-right tabular-nums text-navy-900">{total.toLocaleString('en-US')}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Output shapes assume unpadded (“valid”) 3×3 convolutions and 2×2 pooling, the only configuration consistent with the reported parameter count
        {isNum(reportedParams) ? ` (${reportedParams.toLocaleString('en-US')}${matches ? ', matched exactly' : ''})` : ''}.
      </p>
    </div>
  )
}

const BERT_STYLE: Record<string, string> = {
  input: 'border-slate-300 bg-white',
  tok: 'border-accent-100 bg-accent-50',
  emb: 'border-accent-100 bg-accent-50',
  tf: 'border-accent-500 bg-white',
  cls: 'border-slate-300 bg-slate-50',
  head: 'border-navy-900 bg-white',
  out: 'border-navy-900 bg-navy-900 text-white',
}

function BertDiagram() {
  return (
    <div className="card card-text p-5 sm:p-6">
      <h3 className="text-lg font-semibold">DistilBERT + classification head (text branch)</h3>
      <p className="mt-1 text-sm text-slate-600">Fine-tuned distilbert-base-uncased loaded with AutoModelForSequenceClassification.</p>
      <ol className="mx-auto mt-5 flex max-w-xl flex-col items-stretch" aria-label="DistilBERT architecture, top to bottom">
        {DISTILBERT_BLOCKS.map((b, i) => (
          <li key={b.name} className="flex flex-col items-center">
            <div className={`relative w-full rounded-xl border-2 px-4 py-3 text-center ${BERT_STYLE[b.kind]}`}>
              {b.kind === 'tf' && (
                <>
                  <span className="absolute inset-x-2 -bottom-1.5 -z-10 h-full rounded-xl border-2 border-accent-100 bg-white" aria-hidden="true" />
                  <span className="absolute inset-x-4 -bottom-3 -z-20 h-full rounded-xl border-2 border-accent-100 bg-white" aria-hidden="true" />
                </>
              )}
              <p className={`font-semibold ${b.kind === 'out' ? 'text-white' : 'text-navy-900'}`}>{b.name}</p>
              <p className={`text-xs ${b.kind === 'out' ? 'text-slate-300' : 'text-slate-600'}`}>{b.detail}</p>
            </div>
            {i < DISTILBERT_BLOCKS.length - 1 && <ArrowDown className={`h-5 w-5 text-slate-300 ${b.kind === 'tf' ? 'mt-3' : 'my-1'}`} aria-hidden="true" />}
          </li>
        ))}
      </ol>
    </div>
  )
}

// ---- training & hyper-parameters ------------------------------------------------------------------------

function HyperTable({ face, text }: { face: FaceMetrics | null; text: TextMetrics | null }) {
  const ft = face?.training ?? {}
  const tn = text?.notes
  const aug = Array.isArray(face?.preprocessing?.augmentation) ? (face!.preprocessing!.augmentation as string[]).join(', ') : NOT_REPORTED
  const rows: Array<[string, string, string]> = [
    ['Framework', face?.architecture?.framework ?? '—', text?.architecture?.framework ?? '—'],
    ['Input', face?.architecture?.input ?? '—', isNum(tn?.max_len) ? `Cleaned text, up to ${tn?.max_len} tokens` : '—'],
    ['Output classes', face ? String(face.classes.length) : '—', text ? String(text.classes.length) : '—'],
    ['Trainable parameters', compact(face?.notes.params), NOT_REPORTED],
    ['Optimizer', ft.optimizer ? String(ft.optimizer) : NOT_REPORTED, NOT_REPORTED],
    ['Learning rate', isNum(ft.learning_rate) ? String(ft.learning_rate) : NOT_REPORTED, isNum(tn?.lr) ? sci(tn?.lr) : NOT_REPORTED],
    ['Weight decay', NOT_REPORTED, isNum(tn?.weight_decay) ? String(tn?.weight_decay) : NOT_REPORTED],
    ['Batch size', isNum(ft.batch_size) ? String(ft.batch_size) : NOT_REPORTED, tn?.batch_size ?? NOT_REPORTED],
    ['Regularisation', 'Dropout 0.5; data augmentation', 'Weight decay; dropout in the classification head'],
    ['Augmentation', aug, 'None'],
    ['Stopping / selection', isNum(face?.notes.best_epoch) ? `Best epoch ${face?.notes.best_epoch}; early stopping at epoch ${face?.notes.stopped_epoch}` : NOT_REPORTED, 'Best checkpoint on validation'],
    ['Precision / hardware', NOT_REPORTED, [tn?.fp16 ? 'fp16' : null, tn?.hardware].filter(Boolean).join(' · ') || NOT_REPORTED],
  ]
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-navy-900 text-left text-xs uppercase tracking-wide text-white">
          <tr>
            <th scope="col" className="px-4 py-3 font-semibold">Setting</th>
            <th scope="col" className="px-4 py-3 font-semibold">Facial CNN</th>
            <th scope="col" className="px-4 py-3 font-semibold">Text DistilBERT</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map(([k, f, t]) => (
            <tr key={k}>
              <th scope="row" className="px-4 py-2.5 text-left font-medium text-slate-700">{k}</th>
              <td className={`px-4 py-2.5 ${f === NOT_REPORTED ? 'italic text-slate-400' : 'text-slate-800'}`}>{f}</td>
              <td className={`px-4 py-2.5 ${t === NOT_REPORTED ? 'italic text-slate-400' : 'text-slate-800'}`}>{t}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ---- evaluation -------------------------------------------------------------------------------------------

function Formula({ name, children, note }: { name: string; children: ReactNode; note: string }) {
  return (
    <div className="card p-4">
      <p className="font-semibold text-navy-900">{name}</p>
      <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-center font-mono text-sm text-slate-800">{children}</p>
      <p className="mt-2 text-xs text-slate-500">{note}</p>
    </div>
  )
}

function Evaluation({ face, text }: { face: FaceMetrics | null; text: TextMetrics | null }) {
  const rows: Array<[string, string, string]> = [
    ['Test accuracy', pct(face?.overall.accuracy, face?.display?.accuracy_decimals ?? 2), pct(text?.overall.accuracy, text?.display?.accuracy_decimals ?? 2)],
    ['Macro precision', fixed(face?.overall.macro_precision), fixed(text?.overall.macro_precision)],
    ['Macro recall', fixed(face?.overall.macro_recall), fixed(text?.overall.macro_recall)],
    ['Macro-F1', fixed(face?.overall.macro_f1), fixed(text?.overall.macro_f1)],
    ['Weighted-F1', fixed(face?.overall.weighted_f1), fixed(text?.overall.weighted_f1)],
  ]
  return (
    <div className="space-y-6">
      <p className="max-w-3xl text-slate-600">
        Each model is evaluated only on its own held-out test data, never seen during training or model selection. Because the models use different
        datasets and label sets, their scores are reported separately; there is no combined accuracy.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Formula name="Accuracy" note="Share of test samples whose top prediction is correct.">correct ÷ total</Formula>
        <Formula name="Precision" note="Of the samples predicted as a class, how many truly belong to it.">TP ÷ (TP + FP)</Formula>
        <Formula name="Recall" note="Of the samples that belong to a class, how many were found.">TP ÷ (TP + FN)</Formula>
        <Formula name="F1-score" note="Harmonic mean of precision and recall; macro = unweighted class mean, weighted = by support.">2·P·R ÷ (P + R)</Formula>
      </div>
      <p className="text-sm text-slate-600">
        A <span className="font-medium">confusion matrix</span> (true class on rows, predicted class on columns) shows which emotions are mistaken for each other.
      </p>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[420px] text-sm">
          <caption className="px-4 pt-3 text-left text-sm font-semibold text-navy-900">Reported results (research paper)</caption>
          <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th scope="col" className="px-4 py-2 font-semibold">Metric</th>
              <th scope="col" className="px-4 py-2 text-right font-semibold">Facial CNN</th>
              <th scope="col" className="px-4 py-2 text-right font-semibold">Text DistilBERT</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map(([k, f, t]) => (
              <tr key={k}>
                <th scope="row" className="px-4 py-2 text-left font-medium text-slate-700">{k}</th>
                <td className="px-4 py-2 text-right tabular-nums">{f}</td>
                <td className="px-4 py-2 text-right tabular-nums">{t}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {text?.notes.honesty_note && (
        <p className="flex items-start gap-2 rounded-xl border border-accent-100 bg-accent-50 px-4 py-3 text-sm text-slate-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" aria-hidden="true" />
          {text.notes.honesty_note}
        </p>
      )}
    </div>
  )
}

// ---- literature --------------------------------------------------------------------------------------------

function Literature() {
  const [q, setQ] = useState('')
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return LITERATURE
    return LITERATURE.filter((p) => [p.title, p.authors, p.venue, String(p.year), p.method, p.gap].some((f) => f.toLowerCase().includes(needle)))
  }, [q])
  const doiOf = (ref: number) => REFS.find((r) => r.n === ref)?.doi ?? null

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative w-full max-w-md">
          <span className="sr-only">Search the literature survey</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search title, author, venue, method or gap…"
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm shadow-sm outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100"
          />
        </label>
        <p className="text-sm text-slate-500" aria-live="polite">
          Showing {rows.length} of {LITERATURE.length} papers
        </p>
      </div>
      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-navy-900 text-left text-xs uppercase tracking-wide text-white">
            <tr>
              <th scope="col" className="px-3 py-3 font-semibold">Ref</th>
              <th scope="col" className="px-3 py-3 font-semibold">Title</th>
              <th scope="col" className="px-3 py-3 font-semibold">Venue, year</th>
              <th scope="col" className="px-3 py-3 font-semibold">Method</th>
              <th scope="col" className="px-3 py-3 font-semibold">Research gap</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 align-top">
            {rows.map((p) => {
              const doi = doiOf(p.ref)
              return (
                <tr key={p.ref} className="hover:bg-slate-50">
                  <td className="px-3 py-3 font-semibold text-brand-700">[{p.ref}]</td>
                  <td className="px-3 py-3">
                    <p className="font-medium text-navy-900">{p.title}</p>
                    <p className="text-xs text-slate-500">
                      {p.authors}
                      {doi && (
                        <>
                          {' · '}
                          <a href={`https://doi.org/${doi}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-brand-600 hover:underline">
                            DOI <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        </>
                      )}
                    </p>
                  </td>
                  <td className="px-3 py-3 text-slate-700">
                    {p.venue}, {p.year}
                  </td>
                  <td className="px-3 py-3 text-slate-700">{p.method}</td>
                  <td className="px-3 py-3">
                    <span className="rounded-md bg-accent-50 px-2 py-1 text-slate-800">{p.gap}</span>
                  </td>
                </tr>
              )
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-8 text-center text-slate-500">
                  No papers match “{q}”.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ---- page ----------------------------------------------------------------------------------------------------

function InfoCards({ items, tone }: { items: ReadonlyArray<{ title: string; text: string; refs?: number[] }>; tone: 'gap' | 'limit' | 'future' }) {
  const style = { gap: 'border-accent-100 bg-accent-50', limit: 'border-slate-200 bg-white', future: 'border-brand-100 bg-brand-50' }[tone]
  return (
    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {items.map((it) => (
        <li key={it.title} className={`rounded-2xl border p-5 ${style}`}>
          <p className="font-semibold text-navy-900">{it.title}</p>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{it.text}</p>
          {it.refs && <p className="mt-2 text-xs font-medium text-accent-700">Refs {it.refs.map((r) => `[${r}]`).join(' ')}</p>}
        </li>
      ))}
    </ul>
  )
}

export default function Research() {
  const { data: face } = useMetrics('face')
  const { data: text } = useMetrics('text')
  const people = [
    ...PROJECT.team.map((n) => ({ name: n, role: 'Student researcher', org: `${PROJECT.department}, ${PROJECT.university}` })),
    { name: PROJECT.guide, role: 'Project guide', org: PROJECT.university },
    { name: PROJECT.coAuthor.name, role: 'Co-author', org: PROJECT.coAuthor.affiliation === 'MRU' ? PROJECT.university : PROJECT.coAuthor.affiliation },
  ]

  return (
    <>
      <PageHeader eyebrow="Research" title="Methodology & Literature" subtitle="How the two models were built, trained and evaluated, and the work they build on." />
      <div className="container-page grid gap-10 py-10 xl:grid-cols-[13rem_minmax(0,1fr)]">
        <aside>
          <Toc />
        </aside>
        <div className="min-w-0">
          <Section id="overview" eyebrow="Overview" title="Project summary" icon={<BookOpen className="h-4 w-4" />}>
            <p className="max-w-3xl text-lg leading-relaxed text-slate-600">
              {PROJECT.title} studies how emotion can be recognised from two modalities. A custom convolutional neural network classifies seven emotions from
              facial images, and a fine-tuned DistilBERT transformer classifies thirteen emotions from short texts. The two models are trained and evaluated
              independently; this website lets visitors try both and inspect their evaluation results.
            </p>
          </Section>

          <Section id="methodology" eyebrow="Methodology" title="From raw data to evaluated models" icon={<Target className="h-4 w-4" />}>
            <Methodology />
          </Section>

          <Section id="data" eyebrow="Data collection & preprocessing" title="Datasets and preprocessing" icon={<Database className="h-4 w-4" />}>
            <DataSection face={face} text={text} />
          </Section>

          <Section id="architecture" eyebrow="Model architectures" title="Two architectures, one per modality" icon={<Brain className="h-4 w-4" />}>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-5 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <CnnDiagram reportedParams={face?.notes.params} />
              <BertDiagram />
            </div>
          </Section>

          <Section id="training" eyebrow="Training methodology" title="Training setup and hyper-parameters" icon={<Sparkles className="h-4 w-4" />}>
            <div className="mb-5 grid gap-4 md:grid-cols-2">
              <div className="card card-face p-5 text-sm text-slate-700">
                <p className="font-semibold text-navy-900">Facial CNN</p>
                <p className="mt-1.5">
                  Trained from scratch in TensorFlow/Keras on augmented face images, with validation monitored every epoch. Early stopping kept the weights from the
                  best epoch{isNum(face?.notes.best_epoch) ? ` (${face?.notes.best_epoch})` : ''} and stopped training
                  {isNum(face?.notes.stopped_epoch) ? ` at epoch ${face?.notes.stopped_epoch}` : ''}.
                </p>
              </div>
              <div className="card card-text p-5 text-sm text-slate-700">
                <p className="font-semibold text-navy-900">Text DistilBERT</p>
                <p className="mt-1.5">
                  Fine-tuned from the pre-trained distilbert-base-uncased checkpoint with the Hugging Face Transformers library; the best checkpoint on the validation
                  split was kept for testing.
                </p>
              </div>
            </div>
            <HyperTable face={face} text={text} />
            <p className="mt-2 text-xs text-slate-500">“Not reported” marks settings that are not documented in the project sources; they are left blank rather than guessed.</p>
          </Section>

          <Section id="evaluation" eyebrow="Evaluation methodology" title="How the models are measured" icon={<BarChart3 className="h-4 w-4" />}>
            <Evaluation face={face} text={text} />
          </Section>

          <Section id="literature" eyebrow="Literature survey" title="Related work" icon={<Search className="h-4 w-4" />}>
            <Literature />
          </Section>

          <Section id="gaps" eyebrow="Research gaps" title="What existing work leaves open" icon={<Lightbulb className="h-4 w-4" />}>
            <InfoCards items={RESEARCH_GAPS} tone="gap" />
          </Section>

          <Section id="limitations" eyebrow="Limitations & future work" title="Honest limitations and next steps" icon={<Rocket className="h-4 w-4" />}>
            <h3 className="mb-3 flex items-center gap-2 font-semibold text-slate-700">
              <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" /> Limitations
            </h3>
            <InfoCards items={LIMITATIONS} tone="limit" />
            <h3 className="mb-3 mt-8 flex items-center gap-2 font-semibold text-slate-700">
              <Rocket className="h-4 w-4 text-brand-600" aria-hidden="true" /> Future work
            </h3>
            <InfoCards items={FUTURE_WORK} tone="future" />
          </Section>

          <Section id="team" eyebrow="Team" title="People behind the project" icon={<Users className="h-4 w-4" />}>
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {people.map((p) => (
                <li key={p.name} className="card flex items-center gap-4 p-5">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-navy-900 text-base font-bold text-white" aria-hidden="true">
                    {p.name.replace(/^Dr\.\s*/, '').split(' ').map((w) => w[0]).slice(0, 2).join('')}
                  </span>
                  <div>
                    <p className="font-semibold text-navy-900">{p.name}</p>
                    <p className="text-sm text-brand-700">{p.role}</p>
                    <p className="text-xs text-slate-500">{p.org}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Section>

          <Section id="references" eyebrow="References" title="References (IEEE)" icon={<BookOpen className="h-4 w-4" />}>
            <ol className="space-y-3 text-sm">
              {REFS.map((r) => {
                const [body] = r.ieee.split(', doi:')
                return (
                  <li key={r.n} className="flex gap-3">
                    <span className="w-8 shrink-0 font-semibold text-brand-700">[{r.n}]</span>
                    <div>
                      <p className="text-slate-800">
                        {body}
                        {r.doi ? (
                          <>
                            , doi:{' '}
                            <a href={`https://doi.org/${r.doi}`} target="_blank" rel="noreferrer" className="break-all text-brand-600 hover:underline">
                              {r.doi}
                            </a>
                            .
                          </>
                        ) : (
                          ''
                        )}
                      </p>
                      {r.note && <p className="mt-0.5 text-xs text-slate-500">Note: {r.note}</p>}
                    </div>
                  </li>
                )
              })}
            </ol>
            <p className="mt-5 text-xs text-slate-500">
              Author names, volumes and pages were taken from the Crossref records of the DOIs listed in the project specification.
            </p>
          </Section>
        </div>
      </div>
    </>
  )
}
