import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api } from '../api/client'
import type { Health, ModelHealth } from '../api/types'

export type BackendStatus = 'checking' | 'online' | 'offline'

/** How a single model is being served right now. */
export type ModelServing =
  | 'checking'
  | 'offline'
  | 'project' // the team's own trained model
  | 'reproduction' // re-trained for the demo with the documented pipeline
  | 'substitute' // a different public model with the same labels
  | 'mock' // simulated output
  | 'unavailable' // not loaded and demo mode disabled

interface HealthContextValue {
  status: BackendStatus
  health: Health | null
  refresh: () => void
}

const HealthContext = createContext<HealthContextValue | null>(null)

const POLL_MS = 15_000
const TIMEOUT_MS = 5_000

export function HealthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<BackendStatus>('checking')
  const [health, setHealth] = useState<Health | null>(null)
  const inFlight = useRef(false)

  const refresh = useCallback(async () => {
    if (inFlight.current) return
    inFlight.current = true
    const ctrl = new AbortController()
    const timer = window.setTimeout(() => ctrl.abort(), TIMEOUT_MS)
    try {
      const h = await api.health(ctrl.signal)
      setHealth(h)
      setStatus('online')
    } catch {
      setHealth(null)
      setStatus('offline')
    } finally {
      window.clearTimeout(timer)
      inFlight.current = false
    }
  }, [])

  useEffect(() => {
    void refresh()
    const id = window.setInterval(() => void refresh(), POLL_MS)
    const onFocus = () => void refresh()
    window.addEventListener('focus', onFocus)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('focus', onFocus)
    }
  }, [refresh])

  const value = useMemo(() => ({ status, health, refresh: () => void refresh() }), [status, health, refresh])
  return <HealthContext.Provider value={value}>{children}</HealthContext.Provider>
}

export function useHealth(): HealthContextValue {
  const ctx = useContext(HealthContext)
  if (!ctx) throw new Error('useHealth must be used inside <HealthProvider>')
  return ctx
}

export function servingOf(status: BackendStatus, model: ModelHealth | undefined): ModelServing {
  if (status === 'checking') return 'checking'
  if (status === 'offline' || !model) return 'offline'
  if (model.loaded) return model.provenance ?? 'project'
  if (model.mock) return 'mock'
  return 'unavailable'
}

/** Serving state of the face or text model, derived from the latest health check. */
export function useModelServing(kind: 'face' | 'text'): { serving: ModelServing; model: ModelHealth | undefined } {
  const { status, health } = useHealth()
  const model = health?.[kind]
  return { serving: servingOf(status, model), model }
}
