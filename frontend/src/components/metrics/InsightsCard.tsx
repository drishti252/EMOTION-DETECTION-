import { ArrowDownRight, ArrowUpRight, Lightbulb, Shuffle } from 'lucide-react'
import type { ReactNode } from 'react'
import type { ModelMetrics } from '../../api/types'
import { emotionMeta } from '../../data/emotions'
import { fixed, int, isNum } from '../../lib/format'
import { CardTitle } from '../ui/primitives'

function name(label: string) {
  const m = emotionMeta(label)
  return (
    <strong className="font-semibold text-navy-900">
      <span aria-hidden="true">{m.emoji}</span> {m.name}
    </strong>
  )
}

/** Top off-diagonal cells by share of the true class. */
function topConfusions(matrix: number[][], classes: string[], k = 3) {
  const out: Array<{ t: string; p: string; share: number; n: number }> = []
  matrix.forEach((row, r) => {
    const total = row.reduce((s, v) => s + v, 0)
    row.forEach((n, c) => {
      if (r !== c && total > 0 && n > 0) out.push({ t: classes[r], p: classes[c], share: n / total, n })
    })
  })
  return out.sort((a, b) => b.share - a.share).slice(0, k)
}

function Item({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span className="text-sm leading-relaxed text-slate-700">{children}</span>
    </li>
  )
}

/**
 * Model insights derived only from the loaded metrics JSON: strongest and weakest classes by F1,
 * the most common confusions (computed when a confusion matrix exists), plus the qualitative notes
 * stored in the JSON "insights" block.
 */
export function InsightsCard({ metrics, accent }: { metrics: ModelMetrics<unknown>; accent: 'face' | 'text' }) {
  const ranked = metrics.per_class.filter((p) => isNum(p.f1)).sort((a, b) => (b.f1 ?? 0) - (a.f1 ?? 0))
  const strong = ranked.slice(0, 2)
  const weak = ranked.slice(-2).reverse()
  const withSupport = (p: (typeof ranked)[number]) => (isNum(p.support) ? `, support ${int(p.support)}` : '')
  const cm = metrics.confusion_matrix
  const confusions = cm && cm.length === metrics.classes.length ? topConfusions(cm, metrics.classes) : []
  const ins = metrics.insights ?? {}

  return (
    <div className={`card ${accent === 'face' ? 'card-face' : 'card-text'} h-full p-5 sm:p-6`}>
      <CardTitle title="Model insights" subtitle="Derived from the evaluation metrics shown on this page." />
      <ul className="mt-4 space-y-3">
        {strong.length > 0 && (
          <Item icon={<ArrowUpRight className="h-4 w-4 text-emerald-600" aria-hidden="true" />}>
            Strongest: {name(strong[0].label)} (F1 {fixed(strong[0].f1)}
            {withSupport(strong[0])})
            {strong[1] && (
              <>
                , then {name(strong[1].label)} (F1 {fixed(strong[1].f1)}
                {withSupport(strong[1])})
              </>
            )}
            .{ins.strong_reason ? ` ${ins.strong_reason}` : ''}
          </Item>
        )}
        {weak.length > 0 && (
          <Item icon={<ArrowDownRight className="h-4 w-4 text-red-600" aria-hidden="true" />}>
            Weakest: {name(weak[0].label)} (F1 {fixed(weak[0].f1)}
            {withSupport(weak[0])})
            {weak[1] && (
              <>
                {' '}and {name(weak[1].label)} (F1 {fixed(weak[1].f1)}
                {withSupport(weak[1])})
              </>
            )}
            .{ins.weak_class_reason || ins.weak_reason ? ` ${ins.weak_class_reason ?? ins.weak_reason}` : ''}
          </Item>
        )}
        {confusions.length > 0 ? (
          <Item icon={<Shuffle className="h-4 w-4 text-amber-600" aria-hidden="true" />}>
            Most frequent confusions:{' '}
            {confusions.map((c, i) => (
              <span key={`${c.t}-${c.p}`}>
                {i > 0 && '; '}
                {name(c.t)} → {name(c.p)} ({(c.share * 100).toFixed(1)}% of true {emotionMeta(c.t).name.toLowerCase()})
              </span>
            ))}
            .
          </Item>
        ) : (
          ins.confusions && (
            <Item icon={<Shuffle className="h-4 w-4 text-amber-600" aria-hidden="true" />}>
              {ins.confusions} <span className="text-slate-500">(as reported; no confusion matrix exported yet)</span>
            </Item>
          )
        )}
        {ranked.length === 0 && (
          <Item icon={<Lightbulb className="h-4 w-4 text-slate-400" aria-hidden="true" />}>Per-class metrics are not available yet.</Item>
        )}
      </ul>
    </div>
  )
}
