import { useCallback, useEffect, useState } from 'react'
import { ApiError, api } from '../api/client'
import type { FaceMetrics, TextMetrics } from '../api/types'

type Kind = 'face' | 'text'
type MetricsOf<K extends Kind> = K extends 'face' ? FaceMetrics : TextMetrics

// One request per metrics file per page load, shared by every component that needs it.
const cache: { face?: Promise<FaceMetrics>; text?: Promise<TextMetrics> } = {}

function fetchMetrics<K extends Kind>(kind: K, force: boolean): Promise<MetricsOf<K>> {
  if (force || !cache[kind]) {
    const p = (kind === 'face' ? api.faceMetrics() : api.textMetrics()) as Promise<MetricsOf<K>>
    // Drop failed requests from the cache so "Retry" really retries.
    p.catch(() => {
      if (cache[kind] === (p as unknown)) delete cache[kind]
    })
    ;(cache as Record<Kind, Promise<unknown>>)[kind] = p
  }
  return cache[kind] as Promise<MetricsOf<K>>
}

export interface MetricsState<T> {
  data: T | null
  error: ApiError | null
  loading: boolean
  reload: () => void
}

/**
 * Measured metrics of the model serving live predictions (GET /api/metrics/{kind}/deployed).
 * Resolves to null while that file does not exist yet (for example while re-training is running).
 */
export function useDeployedMetrics<K extends Kind>(kind: K): { data: MetricsOf<K> | null; loading: boolean; reload: () => void } {
  const [data, setData] = useState<MetricsOf<K> | null>(null)
  const [loading, setLoading] = useState(true)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    api
      .deployedMetrics(kind)
      .then((m) => active && setData(m as MetricsOf<K>))
      .catch(() => active && setData(null))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [kind, tick])

  return { data, loading, reload: () => setTick((t) => t + 1) }
}

export function useMetrics<K extends Kind>(kind: K): MetricsState<MetricsOf<K>> {
  const [data, setData] = useState<MetricsOf<K> | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(
    (force: boolean) => {
      let active = true
      setLoading(true)
      setError(null)
      fetchMetrics(kind, force)
        .then((m) => active && setData(m))
        .catch((e: unknown) => {
          if (!active) return
          setError(e instanceof ApiError ? e : new ApiError('UNKNOWN', 'Could not load metrics.', 0))
        })
        .finally(() => active && setLoading(false))
      return () => {
        active = false
      }
    },
    [kind],
  )

  useEffect(() => load(false), [load])

  return { data, error, loading, reload: () => void load(true) }
}
