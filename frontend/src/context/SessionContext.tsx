import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Probability } from '../api/types'

export const HISTORY_LIMIT = 20

export interface HistoryEntry {
  id: string
  label: string
  confidence: number
  time: Date
  simulated: boolean
  /** Full probability vector (class order), for the session analytics charts. */
  probabilities?: Probability[]
  /** Face: small JPEG data-URL thumbnail. */
  thumb?: string
  /** Text: the analysed text (shown truncated to 60 characters). */
  text?: string
}

interface SessionValue {
  face: HistoryEntry[]
  text: HistoryEntry[]
  add: (kind: 'face' | 'text', entry: HistoryEntry) => void
  clear: (kind: 'face' | 'text') => void
}

const SessionContext = createContext<SessionValue | null>(null)

/**
 * Prediction history for the current browser session. It lives in React state only: nothing is
 * written to localStorage, cookies or the server, and it disappears when the tab is closed.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [face, setFace] = useState<HistoryEntry[]>([])
  const [text, setText] = useState<HistoryEntry[]>([])

  const add = useCallback((kind: 'face' | 'text', entry: HistoryEntry) => {
    const set = kind === 'face' ? setFace : setText
    set((prev) => [entry, ...prev].slice(0, HISTORY_LIMIT))
  }, [])
  const clear = useCallback((kind: 'face' | 'text') => (kind === 'face' ? setFace : setText)([]), [])

  const value = useMemo(() => ({ face, text, add, clear }), [face, text, add, clear])
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSessionHistory(kind: 'face' | 'text') {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSessionHistory must be used inside <SessionProvider>')
  return {
    entries: ctx[kind],
    add: (entry: HistoryEntry) => ctx.add(kind, entry),
    clear: () => ctx.clear(kind),
  }
}

let counter = 0
export function newId(): string {
  counter += 1
  return `${Date.now().toString(36)}-${counter}`
}
