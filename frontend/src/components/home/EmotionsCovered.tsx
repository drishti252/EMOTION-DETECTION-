import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { HERO_FACE_EMOTIONS, emotionMeta } from '../../data/emotions'
import { TEXT_EMOTIONS_DISPLAY } from '../../data/home'

function Tile({ label, size }: { label: string; size: 'lg' | 'sm' }) {
  const m = emotionMeta(label)
  return (
    <li
      className={`flex flex-col items-center justify-center rounded-2xl border text-center transition hover:-translate-y-0.5 hover:shadow-card ${
        size === 'lg' ? 'gap-2 p-4' : 'gap-1 p-3'
      }`}
      style={{ background: m.tint, borderColor: m.color }}
    >
      <span className={size === 'lg' ? 'text-4xl' : 'text-2xl'} aria-hidden="true">
        {m.emoji}
      </span>
      <span className="text-sm font-semibold" style={{ color: m.textColor }}>
        {m.name}
      </span>
    </li>
  )
}

/** The two label sets, side by side. */
export function EmotionsCovered() {
  return (
    <section aria-labelledby="emotions-title" className="container-page py-20">
      <div className="mx-auto max-w-2xl text-center">
        <p className="eyebrow text-brand-600">What the models recognise</p>
        <h2 id="emotions-title" className="mt-2 text-3xl font-bold sm:text-4xl">
          20 emotions across two label sets
        </h2>
      </div>
      <div className="mt-12 grid gap-6 lg:grid-cols-2">
        <div className="card card-face p-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-lg font-semibold">7 facial emotions</h3>
            <Link to="/face" className="flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
              Try it <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <ul className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4">
            {HERO_FACE_EMOTIONS.map((l) => (
              <Tile key={l} label={l} size="lg" />
            ))}
          </ul>
        </div>
        <div className="card card-text p-6">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-lg font-semibold">13 text emotions</h3>
            <Link to="/text" className="flex items-center gap-1 text-sm font-medium text-accent-600 hover:underline">
              Try it <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <ul className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {TEXT_EMOTIONS_DISPLAY.map((l) => (
              <Tile key={l} label={l} size="sm" />
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
