import { useEffect, useState } from 'react'
import type { SelectedImage } from '../../lib/image'

interface Sample {
  file: string
  alt: string
  credit: string
  license: string
  source_url: string
}

let manifest: Promise<Sample[]> | null = null
function loadManifest(): Promise<Sample[]> {
  manifest ??= fetch('/samples/samples.json')
    .then((r) => (r.ok ? r.json() : []))
    .then((d: unknown) => (Array.isArray(d) ? (d as Sample[]) : []))
    .catch(() => [])
  return manifest
}

/** Grid of bundled, openly licensed sample faces (listed in public/samples/samples.json). */
export function SampleFaces({ onPick, disabled }: { onPick: (img: SelectedImage) => void; disabled?: boolean }) {
  const [samples, setSamples] = useState<Sample[]>([])
  const [loading, setLoading] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    loadManifest().then((s) => active && setSamples(s))
    return () => {
      active = false
    }
  }, [])

  if (samples.length === 0) return null

  const pick = async (s: Sample) => {
    setLoading(s.file)
    try {
      const blob = await (await fetch(`/samples/${s.file}`)).blob()
      onPick({ blob, url: URL.createObjectURL(blob), name: s.file, source: 'sample' })
    } finally {
      setLoading(null)
    }
  }

  return (
    <div>
      <p className="text-sm font-medium text-slate-700">Or try a sample face</p>
      <ul className="mt-2 grid grid-cols-4 gap-2">
        {samples.map((s) => (
          <li key={s.file}>
            <button
              type="button"
              onClick={() => pick(s)}
              disabled={disabled || loading !== null}
              className="group block aspect-square w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100 transition hover:border-brand-600 disabled:opacity-60"
              aria-label={`Use sample: ${s.alt}`}
            >
              <img src={`/samples/${s.file}`} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
            </button>
          </li>
        ))}
      </ul>
      <details className="mt-2 text-xs text-slate-500">
        <summary className="cursor-pointer select-none">Image credits</summary>
        <ul className="mt-1 space-y-0.5">
          {samples.map((s) => (
            <li key={s.file}>
              <a href={s.source_url} target="_blank" rel="noreferrer" className="underline hover:text-brand-600">
                {s.alt}
              </a>{' '}
              · {s.credit} · {s.license}
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}
