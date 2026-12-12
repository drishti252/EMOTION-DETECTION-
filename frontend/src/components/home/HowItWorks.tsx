import { ArrowDown, ArrowRight, BarChart3, Brain, Cpu, Crop, FileText, Filter, Image as ImageIcon, Smile, Tags } from 'lucide-react'
import type { ReactNode } from 'react'

interface Step {
  icon: ReactNode
  title: string
  detail: string
}

const FACE: Step[] = [
  { icon: <ImageIcon className="h-5 w-5" />, title: 'Input', detail: 'Uploaded photo or webcam frame' },
  { icon: <Crop className="h-5 w-5" />, title: 'Preprocessing', detail: 'Face detection, crop and resize' },
  { icon: <Cpu className="h-5 w-5" />, title: 'Model', detail: 'Facial emotion model' },
  { icon: <Smile className="h-5 w-5" />, title: 'Prediction', detail: '7 emotion probabilities' },
]

const TEXT: Step[] = [
  { icon: <FileText className="h-5 w-5" />, title: 'Input', detail: 'Sentence, tweet or message' },
  { icon: <Filter className="h-5 w-5" />, title: 'Preprocessing', detail: 'Text cleaning and tokenisation' },
  { icon: <Brain className="h-5 w-5" />, title: 'Model', detail: 'Text emotion model' },
  { icon: <Tags className="h-5 w-5" />, title: 'Prediction', detail: '13 emotion probabilities' },
]

function Pipeline({ label, steps, tone }: { label: string; steps: Step[]; tone: 'face' | 'text' }) {
  const c =
    tone === 'face'
      ? { chip: 'bg-brand-600', icon: 'bg-brand-50 text-brand-600', border: 'border-t-brand-600', text: 'text-brand-600' }
      : { chip: 'bg-accent-600', icon: 'bg-accent-50 text-accent-600', border: 'border-t-accent-500', text: 'text-accent-600' }
  return (
    <div>
      <p className={`mb-3 inline-flex rounded-full px-3 py-1 text-xs font-semibold text-white ${c.chip}`}>{label}</p>
      <ol className="flex flex-col items-stretch gap-2 md:flex-row md:items-center">
        {steps.map((s, i) => (
          <li key={s.title} className="flex flex-col items-center gap-2 md:flex-1 md:flex-row">
            <div className={`card w-full border-t-4 p-4 ${c.border}`}>
              <span className={`inline-flex rounded-lg p-2 ${c.icon}`} aria-hidden="true">
                {s.icon}
              </span>
              <p className={`mt-2 text-xs font-semibold uppercase tracking-wide ${c.text}`}>
                {i + 1}. {s.title}
              </p>
              <p className="mt-0.5 text-sm font-medium text-slate-800">{s.detail}</p>
            </div>
            {i < steps.length - 1 && (
              <>
                <ArrowRight className="hidden h-5 w-5 shrink-0 text-slate-300 md:block" aria-hidden="true" />
                <ArrowDown className="h-5 w-5 shrink-0 text-slate-300 md:hidden" aria-hidden="true" />
              </>
            )}
          </li>
        ))}
      </ol>
    </div>
  )
}

/** How it works (spec 9.1): two horizontal pipelines feeding one evaluation stage. */
export function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="bg-white py-20">
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow text-brand-600">How it works</p>
          <h2 id="how-title" className="mt-2 text-3xl font-bold sm:text-4xl">
            Two pipelines, one evaluation framework
          </h2>
          <p className="mt-3 text-slate-600">
            Each modality has its own preprocessing and model. Both are measured with the same metrics on held-out test data.
          </p>
        </div>
        <div className="mt-12 space-y-8">
          <Pipeline label="Facial emotion detection" steps={FACE} tone="face" />
          <Pipeline label="Text emotion detection" steps={TEXT} tone="text" />
        </div>
        <div className="mt-8 flex justify-center" aria-hidden="true">
          <ArrowDown className="h-6 w-6 text-slate-300" />
        </div>
        <div className="on-dark mt-4 flex flex-col items-center gap-4 rounded-2xl bg-navy-900 px-6 py-5 text-white md:flex-row md:justify-between">
          <p className="flex items-center gap-2 font-semibold">
            <BarChart3 className="h-5 w-5 text-brand-300" aria-hidden="true" /> Evaluation
          </p>
          <ul className="flex flex-wrap justify-center gap-2 text-sm">
            {['Accuracy', 'Precision', 'Recall', 'F1-score', 'Confusion matrix'].map((m) => (
              <li key={m} className="rounded-full border border-white/20 bg-white/10 px-3 py-1">
                {m}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
