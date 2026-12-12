import { ShieldAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { NAV_LINKS, PROJECT } from '../../data/project'
import { LogoMark } from './Logo'

export function Footer() {
  return (
    <footer className="on-dark mt-16 bg-navy-900 text-slate-300">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.6fr_1fr] xl:grid-cols-[2fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <LogoMark />
            <span className="text-base font-bold text-white">{PROJECT.shortName}</span>
          </div>
          <p className="mt-4 max-w-md text-sm leading-relaxed">
            <span className="font-semibold text-white">{PROJECT.title}.</span> Two independent models, one for facial
            images and one for text, each evaluated on its own held-out test set. The models are not fused.
          </p>
        </div>

        <div>
          <h2 className="eyebrow text-brand-300">Explore</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {NAV_LINKS.map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="rounded hover:text-white hover:underline">
                  {l.label === 'Facial' ? 'Facial dashboard' : l.label === 'Text' ? 'Text dashboard' : l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-navy-800">
        <div className="container-page flex flex-col gap-2 py-5 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2">
            <ShieldAlert className="mt-px h-4 w-4 shrink-0 text-accent-500" aria-hidden="true" />
            {PROJECT.disclaimer}
          </p>
          <p className="text-slate-400">
            {PROJECT.university} · {PROJECT.year}
          </p>
        </div>
      </div>
    </footer>
  )
}
