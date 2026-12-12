import type { ReactNode } from 'react'

type Accent = 'face' | 'text' | 'neutral'

const ACCENT_BAR: Record<Accent, string> = {
  face: 'bg-brand-600',
  text: 'bg-accent-500',
  neutral: 'bg-navy-900',
}
const EYEBROW: Record<Accent, string> = {
  face: 'text-brand-600',
  text: 'text-accent-600',
  neutral: 'text-slate-500',
}

interface PageHeaderProps {
  eyebrow: string
  title: string
  subtitle?: ReactNode
  accent?: Accent
  children?: ReactNode
}

export function PageHeader({ eyebrow, title, subtitle, accent = 'neutral', children }: PageHeaderProps) {
  return (
    <div className="border-b border-slate-200 bg-white">
      <div className="container-page flex flex-col gap-4 py-8 md:flex-row md:items-end md:justify-between md:py-10">
        <div className="flex gap-4">
          <span className={`w-1.5 shrink-0 rounded-full ${ACCENT_BAR[accent]}`} aria-hidden="true" />
          <div>
            <p className={`eyebrow ${EYEBROW[accent]}`}>{eyebrow}</p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{title}</h1>
            {subtitle && <p className="mt-1.5 text-slate-500">{subtitle}</p>}
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}
