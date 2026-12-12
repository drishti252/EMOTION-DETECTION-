import { Grid3x3 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { emotionMeta } from '../../data/emotions'
import { luminanceOf, mix } from '../../lib/color'
import { CardTitle, DataPlaceholder, Segmented } from '../ui/primitives'
import { RAMPS, type Accent } from './theme'

type Mode = 'counts' | 'normalised'

interface Hover {
  r: number
  c: number
}

/**
 * Confusion matrix heatmap: true labels on rows, predicted on columns. Cell colour is always the
 * row-normalised value (one hue, light → dark); the number shown toggles between counts and
 * row-normalised proportions; hover or keyboard focus shows the raw count (spec 6.3 / 7.3).
 */
export function ConfusionMatrix({
  matrix,
  classes,
  accent,
  placeholder,
  subtitle,
  unit = 'samples',
}: {
  matrix: number[][] | null
  classes: string[]
  accent: Accent
  placeholder: ReactNode
  subtitle?: string
  unit?: string
}) {
  const [mode, setMode] = useState<Mode>('counts')
  const [hover, setHover] = useState<Hover | null>(null)
  const valid =
    Array.isArray(matrix) && matrix.length === classes.length && matrix.every((row) => Array.isArray(row) && row.length === classes.length)

  const header = (
    <CardTitle
      title="Confusion matrix"
      subtitle={subtitle ?? 'Rows: true label · Columns: predicted label · Colour: share of the true class'}
      action={
        valid ? (
          <Segmented
            label="Cell values"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'counts', label: 'Counts' },
              { value: 'normalised', label: 'Normalised' },
            ]}
          />
        ) : undefined
      }
    />
  )

  if (!valid) {
    return (
      <div className="flex h-full flex-col gap-4">
        {header}
        <DataPlaceholder icon={<Grid3x3 className="h-6 w-6" />} title="Confusion matrix not available yet">
          {placeholder}
        </DataPlaceholder>
      </div>
    )
  }

  const rows = matrix!
  const rowTotals = rows.map((r) => r.reduce((s, v) => s + v, 0))
  const ramp = RAMPS[accent]
  const dense = classes.length > 8
  const cell = dense ? 'min-w-[2.6rem] h-10 text-[11px]' : 'min-w-[3.25rem] h-12 text-xs'
  const hovered = hover ? { t: classes[hover.r], p: classes[hover.c], n: rows[hover.r][hover.c], total: rowTotals[hover.r] } : null

  return (
    <div className="flex h-full flex-col gap-4">
      {header}
      <div className="relative">
        <div className="overflow-x-auto pb-1">
          <table className="mx-auto border-separate border-spacing-[2px]" aria-label="Confusion matrix">
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-10 bg-white p-1 text-left align-bottom text-[11px] font-medium text-slate-400">
                  true ↓ / predicted →
                </th>
                {classes.map((c) => {
                  const m = emotionMeta(c)
                  return (
                    <th key={c} scope="col" className={`p-0 align-bottom font-medium text-slate-600 ${dense ? 'h-20' : 'h-8'}`}>
                      {dense ? (
                        <span className="mx-auto block w-4 origin-bottom-left translate-x-3 -rotate-45 whitespace-nowrap text-[11px]">
                          {m.emoji} {m.name}
                        </span>
                      ) : (
                        <span className="block whitespace-nowrap px-1 text-center text-xs">
                          <span aria-hidden="true">{m.emoji}</span> {m.name}
                        </span>
                      )}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, r) => {
                const m = emotionMeta(classes[r])
                return (
                  <tr key={classes[r]}>
                    <th scope="row" className="sticky left-0 z-10 whitespace-nowrap bg-white pr-2 text-right text-xs font-medium text-slate-600">
                      <span aria-hidden="true">{m.emoji}</span> {m.name}
                    </th>
                    {row.map((n, c) => {
                      const share = rowTotals[r] ? n / rowTotals[r] : 0
                      const bg = mix(ramp.light, ramp.dark, share)
                      const light = luminanceOf(bg) < 0.35
                      const shown = mode === 'counts' ? n.toLocaleString('en-US') : share.toFixed(2)
                      const isHover = hover?.r === r && hover?.c === c
                      return (
                        <td
                          key={c}
                          tabIndex={0}
                          aria-label={`True ${classes[r]}, predicted ${classes[c]}: ${n} (${(share * 100).toFixed(1)}% of true ${classes[r]})`}
                          onMouseEnter={() => setHover({ r, c })}
                          onMouseLeave={() => setHover(null)}
                          onFocus={() => setHover({ r, c })}
                          onBlur={() => setHover(null)}
                          className={`${cell} cursor-default rounded-[4px] px-1 text-center tabular-nums transition-shadow ${
                            r === c ? 'font-bold' : ''
                          } ${isHover ? 'ring-2 ring-navy-900 ring-offset-1' : ''}`}
                          style={{ background: bg, color: light ? '#FFFFFF' : '#1E293B' }}
                        >
                          {shown}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex min-h-[2.5rem] flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <p aria-live="polite" className="text-slate-700">
            {hovered ? (
              <>
                <span className="font-semibold text-navy-900">{hovered.n.toLocaleString('en-US')}</span> {unit} of true{' '}
                <strong>{emotionMeta(hovered.t).name}</strong> predicted as <strong>{emotionMeta(hovered.p).name}</strong> (
                {hovered.total ? ((hovered.n / hovered.total) * 100).toFixed(1) : '0.0'}% of {hovered.total.toLocaleString('en-US')})
              </>
            ) : (
              'Hover or focus a cell to see its raw count.'
            )}
          </p>
          <span className="flex items-center gap-2">
            0%
            <span className="h-2.5 w-24 rounded" style={{ background: `linear-gradient(90deg, ${ramp.light}, ${ramp.dark})` }} aria-hidden="true" />
            100% of row
          </span>
        </div>
      </div>
    </div>
  )
}
