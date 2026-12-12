import { BookOpen, Bot, FlaskConical, HeartPulse, Headphones, Share2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { USE_CASES } from '../../data/home'

const ICONS: Record<string, ReactNode> = {
  learning: <BookOpen className="h-4 w-4" />,
  mental: <HeartPulse className="h-4 w-4" />,
  customer: <Headphones className="h-4 w-4" />,
  assistant: <Bot className="h-4 w-4" />,
  social: <Share2 className="h-4 w-4" />,
  research: <FlaskConical className="h-4 w-4" />,
}

/** Six use-case cards with photographs (spec 9.1). */
export function UseCases() {
  return (
    <section aria-labelledby="usecases-title" className="bg-white py-20">
      <div className="container-page">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="eyebrow text-brand-600">Applications</p>
            <h2 id="usecases-title" className="mt-2 text-3xl font-bold sm:text-4xl">
              Where emotion-aware systems can help
            </h2>
          </div>
          <p className="max-w-md text-sm text-slate-500">Potential applications that motivate the project. The website itself is a research demonstration.</p>
        </div>
        <ul className="mt-12 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {USE_CASES.map((u) => (
            <li key={u.id} className="card group overflow-hidden transition hover:-translate-y-1 hover:shadow-card-hover">
              <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
                <img
                  src={u.image}
                  alt={u.alt}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-navy-950/60 via-transparent to-transparent" aria-hidden="true" />
                <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-navy-900 shadow">
                  <span className="text-brand-600" aria-hidden="true">
                    {ICONS[u.id]}
                  </span>
                  {u.title}
                </span>
              </div>
              <div className="p-5">
                <h3 className="font-semibold">{u.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{u.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
