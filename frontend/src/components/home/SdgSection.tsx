import { SDGS } from '../../data/home'

/** SDG 3, 4 and 9 (spec 9.1), each in its official colour. */
export function SdgSection() {
  return (
    <section aria-labelledby="sdg-title" className="container-page py-20">
      <div className="mx-auto max-w-2xl text-center">
        <p className="eyebrow text-brand-600">Sustainable Development Goals</p>
        <h2 id="sdg-title" className="mt-2 text-3xl font-bold sm:text-4xl">
          Aligned with three UN SDGs
        </h2>
      </div>
      <ul className="mt-12 grid gap-6 md:grid-cols-3">
        {SDGS.map((s) => (
          <li key={s.number} className="card overflow-hidden">
            <div className="flex items-center gap-4 px-6 py-5 text-white" style={{ background: s.color }}>
              <span className="text-5xl font-extrabold leading-none">{s.number}</span>
              <span className="text-sm font-bold uppercase leading-tight tracking-wide">{s.title}</span>
            </div>
            <p className="p-6 text-sm leading-relaxed text-slate-600">
              <span className="font-semibold text-navy-900">SDG {s.number}.</span> {s.text}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
