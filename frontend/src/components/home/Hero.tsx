import { ArrowRight, BookOpen, MessageSquareText, ScanFace } from 'lucide-react'
import { Link } from 'react-router-dom'
import { HERO_FACE_EMOTIONS, emotionMeta } from '../../data/emotions'
import { PROJECT } from '../../data/project'

/* Face box found by the backend's Haar cascade on sample-1.jpg (960×1440), as percentages. */
const BOX = { left: (338 / 960) * 100, top: (339 / 1440) * 100, width: (407 / 960) * 100, height: (408 / 1440) * 100 }

function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none" aria-hidden="true">
      <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-brand-600/30 via-transparent to-accent-500/25 blur-2xl" />
      <div className="relative grid grid-cols-5 gap-4">
        {/* Facial branch card */}
        <div className="col-span-3 overflow-hidden rounded-2xl border border-white/15 bg-white/5 shadow-2xl backdrop-blur">
          <div className="flex items-center justify-between border-b border-white/10 px-3 py-2 text-[11px] font-medium text-brand-300">
            <span className="flex items-center gap-1.5">
              <ScanFace className="h-3.5 w-3.5" /> Facial branch
            </span>
            <span className="text-slate-400">7 emotions</span>
          </div>
          <div className="relative">
            <img src="/samples/sample-1.jpg" alt="" className="block w-full" width={960} height={1440} />
            <div
              className="absolute rounded-md border-[3px] border-brand-300 shadow-[0_0_0_2px_rgba(255,255,255,0.6)]"
              style={{ left: `${BOX.left}%`, top: `${BOX.top}%`, width: `${BOX.width}%`, height: `${BOX.height}%` }}
            >
              <span className="absolute -top-6 left-0 whitespace-nowrap rounded-md bg-brand-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                Face detected
              </span>
            </div>
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/90 to-transparent p-3 pt-10">
              <div className="flex flex-wrap gap-1.5">
                {['happy', 'neutral', 'surprise'].map((l) => {
                  const m = emotionMeta(l)
                  return (
                    <span key={l} className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium text-navy-900">
                      {m.emoji} {m.name}
                    </span>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Text branch card + independence note */}
        <div className="col-span-2 flex flex-col gap-4 pt-10">
          <div className="rounded-2xl border border-white/15 bg-white/5 p-3 shadow-2xl backdrop-blur">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-accent-500">
              <MessageSquareText className="h-3.5 w-3.5" /> Text branch
            </p>
            <div className="mt-2 rounded-xl rounded-tl-sm bg-white px-3 py-2 text-sm font-medium text-navy-900">“I understand the topic”</div>
            <p className="mt-2 text-[11px] text-slate-400">13 emotions</p>
          </div>
          <div className="rounded-2xl border border-white/15 bg-white/5 p-3 text-[11px] leading-relaxed text-slate-300 backdrop-blur">
            <span className="font-semibold text-white">Two independent models.</span> Each modality is analysed on its own, with no fused
            prediction.
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {['sad', 'fear', 'angry', 'disgust'].map((l) => (
              <span key={l} className="flex aspect-square items-center justify-center rounded-xl bg-white/10 text-xl">
                {emotionMeta(l).emoji}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export function Hero() {
  return (
    <section className="on-dark relative overflow-hidden bg-navy-900">
      {/* subtle dotted grid + glow */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '22px 22px' }}
        aria-hidden="true"
      />
      <div className="pointer-events-none absolute -right-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-brand-600/25 blur-3xl" aria-hidden="true" />
      <div className="container-page relative grid items-center gap-12 py-16 sm:py-20 lg:grid-cols-[1.1fr_1fr] lg:py-24">
        <div className="animate-fade-up">
          <p className="inline-flex flex-wrap items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-brand-300">
            <span className="h-1.5 w-1.5 rounded-full bg-accent-500" aria-hidden="true" />
            {PROJECT.university} · {PROJECT.department} · Research project {PROJECT.year}
          </p>
          <div className="mt-6 border-l-4 border-accent-500 pl-5">
            <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl xl:text-6xl">
              Multimodal Emotion Detection Using <span className="text-brand-300">Facial Images</span> and{' '}
              <span className="text-accent-500">Text</span>
            </h1>
          </div>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">
            One model reads emotion from faces and another reads it from words. Try both live and explore how they were
            evaluated.
          </p>
          <ul className="mt-6 flex flex-wrap gap-2" aria-label="The seven facial emotions">
            {HERO_FACE_EMOTIONS.map((l) => {
              const m = emotionMeta(l)
              return (
                <li key={l} className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-sm font-medium text-white">
                  <span aria-hidden="true">{m.emoji}</span>
                  {m.name}
                </li>
              )
            })}
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/face" className="btn-primary px-5 py-3 text-base">
              <ScanFace className="h-5 w-5" aria-hidden="true" /> Try Facial Dashboard <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link to="/text" className="btn-accent px-5 py-3 text-base">
              <MessageSquareText className="h-5 w-5" aria-hidden="true" /> Try Text Dashboard <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link to="/research" className="btn px-4 py-3 text-base text-slate-200 hover:bg-white/10 hover:text-white">
              <BookOpen className="h-5 w-5" aria-hidden="true" /> Read the research
            </Link>
          </div>
        </div>
        <HeroVisual />
      </div>
    </section>
  )
}
