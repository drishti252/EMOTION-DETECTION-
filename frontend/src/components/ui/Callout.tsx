import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'
import type { ReactNode } from 'react'

type Tone = 'info' | 'warning' | 'error' | 'success' | 'note'

const STYLES: Record<Tone, { box: string; icon: string; Icon: typeof Info }> = {
  info: { box: 'border-brand-100 bg-brand-50 text-navy-900', icon: 'text-brand-600', Icon: Info },
  warning: { box: 'border-amber-300 bg-amber-50 text-amber-950', icon: 'text-amber-600', Icon: AlertTriangle },
  error: { box: 'border-red-200 bg-red-50 text-red-900', icon: 'text-red-600', Icon: XCircle },
  success: { box: 'border-emerald-200 bg-emerald-50 text-emerald-900', icon: 'text-emerald-600', Icon: CheckCircle2 },
  // Research-gap / caveat callouts use the orange-50 token (spec section 11).
  note: { box: 'border-accent-100 bg-accent-50 text-slate-800', icon: 'text-accent-600', Icon: Info },
}

interface CalloutProps {
  tone?: Tone
  title?: ReactNode
  children?: ReactNode
  className?: string
  action?: ReactNode
  role?: 'alert' | 'status'
}

export function Callout({ tone = 'info', title, children, className = '', action, role }: CalloutProps) {
  const s = STYLES[tone]
  return (
    <div role={role} className={`flex gap-3 rounded-xl border px-4 py-3 text-sm ${s.box} ${className}`}>
      <s.Icon className={`mt-0.5 h-4 w-4 shrink-0 ${s.icon}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? 'mt-0.5' : ''}>{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  )
}
