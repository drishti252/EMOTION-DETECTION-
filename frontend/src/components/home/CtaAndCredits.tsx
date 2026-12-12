import { ArrowRight, BookOpen, GraduationCap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PROJECT } from '../../data/project'

export function CtaSection() {
  return (
    <section className="container-page pb-16">
      <div className="on-dark relative overflow-hidden rounded-3xl bg-navy-900 px-6 py-12 sm:px-12">
        <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-accent-500/25 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-brand-600/30 blur-3xl" aria-hidden="true" />
        <div className="relative grid items-center gap-8 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="flex items-center gap-2 text-sm font-medium text-brand-300">
              <GraduationCap className="h-4 w-4" aria-hidden="true" /> {PROJECT.university}
            </p>
            <h2 className="mt-2 text-3xl font-bold text-white">Explore the methodology, models and literature</h2>
            <p className="mt-3 max-w-xl text-slate-300">
              By {PROJECT.team.join(' & ')} ({PROJECT.department}), guided by {PROJECT.guide}, with co-author {PROJECT.coAuthor.name}.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Link to="/research" className="btn bg-white px-5 py-3 text-navy-900 hover:bg-slate-100">
              <BookOpen className="h-5 w-5" aria-hidden="true" /> Research
            </Link>
            <Link to="/face" className="btn-primary px-5 py-3">
              Facial dashboard <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link to="/text" className="btn-accent px-5 py-3">
              Text dashboard <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}

interface Credit {
  file: string
  alt: string
  credit: string
  license: string
  source_url: string
}

/** Attribution for the openly licensed photographs used on this page. */
export function PhotoCredits() {
  const [credits, setCredits] = useState<Credit[]>([])
  useEffect(() => {
    Promise.all([
      fetch('/images/credits.json').then((r) => (r.ok ? r.json() : [])),
      fetch('/samples/samples.json').then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([a, b]: [Credit[], Credit[]]) => setCredits([...a, ...b.filter((s) => s.file === 'sample-1.jpg')]))
      .catch(() => setCredits([]))
  }, [])
  if (credits.length === 0) return null
  return (
    <div className="container-page pb-10">
      <details className="text-xs text-slate-500">
        <summary className="cursor-pointer select-none font-medium">Photo credits</summary>
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">
          {credits.map((c) => (
            <li key={c.file}>
              <a href={c.source_url} target="_blank" rel="noreferrer" className="underline hover:text-brand-600">
                {c.alt}
              </a>{' '}
              · {c.credit} · {c.license} · via Wikimedia Commons
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}
