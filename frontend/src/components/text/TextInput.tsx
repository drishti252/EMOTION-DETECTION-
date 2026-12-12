import { Eraser, Loader2, MessageSquareText, Sparkles } from 'lucide-react'
import { useId, type KeyboardEvent } from 'react'
import { CardTitle } from '../ui/primitives'

/** Example sentences from the specification (section 7.2). */
export const TEXT_EXAMPLES = [
  'I understand the topic',
  "I'm so bored, nothing to do today",
  "Can't wait for the concert tonight!!",
  'I miss you so much it hurts',
  'Finally submitted the project, what a relief',
  "Worried about tomorrow's exam",
]

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/** Input card (spec 7.2): textarea with live counter, example chips, Analyse (Ctrl/Cmd+Enter) and Clear. */
export function TextInput({
  value,
  onChange,
  onAnalyse,
  onClear,
  busy,
  maxChars,
  compact = false,
  hideActions = false,
  title = 'Input text',
}: {
  value: string
  onChange: (v: string) => void
  onAnalyse: () => void
  onClear: () => void
  busy: boolean
  maxChars: number
  /** Stack the examples under the textarea (for narrow columns). */
  compact?: boolean
  /** Hide Analyse / Clear. */
  hideActions?: boolean
  title?: string
}) {
  const id = useId()
  const len = value.length
  const tooLong = len > maxChars
  const empty = value.trim().length === 0
  const counterTone = tooLong ? 'text-red-600 font-semibold' : len > maxChars * 0.9 ? 'text-amber-700' : 'text-slate-500'

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      if (!empty && !tooLong && !busy) onAnalyse()
    }
  }

  return (
    <div className="card card-text h-full p-5 sm:p-6">
      <CardTitle title={title} subtitle="Type a sentence, tweet or message (1–1,000 characters)." />
      <div className={`mt-4 grid gap-5 ${compact ? '' : 'lg:grid-cols-[minmax(0,1fr)_19rem]'}`}>
        <div>
          <label htmlFor={id} className="sr-only">
            Text to analyse
          </label>
          <textarea
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            rows={6}
            placeholder="e.g. Finally submitted the project, what a relief"
            aria-invalid={tooLong}
            aria-describedby={`${id}-counter ${id}-hint`}
            className={`w-full resize-y rounded-xl border bg-white px-4 py-3 text-[15px] leading-relaxed text-slate-800 shadow-sm outline-none transition focus:ring-4 ${
              tooLong ? 'border-red-300 focus:border-red-400 focus:ring-red-100' : 'border-slate-300 focus:border-accent-500 focus:ring-accent-100'
            }`}
          />
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span id={`${id}-hint`} className="text-slate-500">
              Press <kbd className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-sans">{isMac ? '⌘' : 'Ctrl'}</kbd> +{' '}
              <kbd className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-sans">Enter</kbd> to analyse
            </span>
            <span id={`${id}-counter`} className={`tabular-nums ${counterTone}`} aria-live="polite">
              {len.toLocaleString('en-US')} / {maxChars.toLocaleString('en-US')}
            </span>
          </div>
          {tooLong && (
            <p role="alert" className="mt-2 text-sm text-red-700">
              Text must be at most {maxChars.toLocaleString('en-US')} characters. Please shorten it by {(len - maxChars).toLocaleString('en-US')}.
            </p>
          )}
          {!hideActions && (
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" className="btn-accent px-5 py-2.5" onClick={onAnalyse} disabled={empty || tooLong || busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
                {busy ? 'Analysing…' : 'Analyse emotion'}
              </button>
              <button type="button" className="btn-secondary" onClick={onClear} disabled={busy || len === 0}>
                <Eraser className="h-4 w-4" aria-hidden="true" /> Clear
              </button>
            </div>
          )}
        </div>

        <div>
          <p className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
            <MessageSquareText className="h-4 w-4 text-accent-600" aria-hidden="true" /> Try an example
          </p>
          <ul className={`mt-2 flex flex-wrap gap-2 ${compact ? '' : 'lg:flex-col'}`}>
            {TEXT_EXAMPLES.map((ex) => (
              <li key={ex}>
                <button
                  type="button"
                  onClick={() => onChange(ex)}
                  disabled={busy}
                  className={`rounded-lg border border-slate-200 bg-slate-50 text-left text-slate-700 transition hover:border-accent-500 hover:bg-accent-50 disabled:opacity-60 ${
                    compact ? 'px-2.5 py-1.5 text-xs' : 'w-full px-3 py-2 text-sm'
                  }`}
                >
                  “{ex}”
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
