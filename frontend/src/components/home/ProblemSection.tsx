import { Layers, MonitorPlay } from 'lucide-react'
import { emotionMeta } from '../../data/emotions'

/** Problem statement (spec 9.1): why one modality is not enough + the online-learning scenario. */
export function ProblemSection() {
  const sad = emotionMeta('sad')
  return (
    <section aria-labelledby="problem-title" className="container-page py-20">
      <div className="grid items-center gap-12 lg:grid-cols-2">
        <div>
          <p className="eyebrow text-brand-600">The problem</p>
          <h2 id="problem-title" className="mt-2 text-3xl font-bold sm:text-4xl">
            Emotions show up in our faces <span className="text-slate-400">and</span> in our words
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-slate-600">
            People express how they feel through facial expressions and through language, and the two do not always agree. A system that
            listens to only one of them can miss, or misread, what a person is really feeling.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="card card-face p-5">
              <span className="inline-flex rounded-lg bg-brand-50 p-2 text-brand-600">
                <Layers className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-3 font-semibold">Why one modality is not enough</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Text can hide sarcasm, politeness or masking; faces can be ambiguous, badly lit or turned away. Looking at both gives a fuller
                picture than either signal alone.
              </p>
            </div>
            <div className="card card-text p-5">
              <span className="inline-flex rounded-lg bg-accent-50 p-2 text-accent-600">
                <MonitorPlay className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-3 font-semibold">The online-learning scenario</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                A student types “I understand the topic”, yet their face shows confusion or sadness. The text alone says everything is fine;
                the face suggests otherwise.
              </p>
            </div>
          </div>
        </div>

        <figure className="relative">
          <div className="overflow-hidden rounded-3xl shadow-card-hover">
            <img
              src="/images/scenario-online-class.jpg"
              alt="A video lesson on a laptop screen"
              width={1280}
              height={960}
              loading="lazy"
              decoding="async"
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
          {/* illustrative overlays: what the student writes vs what the face shows */}
          <div className="absolute -left-3 top-8 max-w-[15rem] rounded-2xl rounded-bl-sm bg-white p-3 shadow-card-hover sm:-left-6" aria-hidden="true">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-accent-600">Student types</p>
            <p className="mt-0.5 font-semibold text-navy-900">“I understand the topic” 👍</p>
          </div>
          <div className="absolute -right-3 bottom-10 rounded-2xl bg-white p-3 shadow-card-hover sm:-right-6" aria-hidden="true">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-600">Face shows</p>
            <p className="mt-0.5 flex items-center gap-1.5 font-semibold" style={{ color: sad.textColor }}>
              <span className="text-xl">{sad.emoji}</span> Sadness / confusion
            </p>
          </div>
          <figcaption className="mt-3 text-center text-xs text-slate-500">Illustration of the project’s motivating scenario.</figcaption>
        </figure>
      </div>
    </section>
  )
}
