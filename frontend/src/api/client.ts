import type { ApiErrorBody, FaceMetrics, FacePrediction, Health, TextMetrics, TextPrediction } from './types'

const API_BASE = (import.meta.env.VITE_API_BASE ?? '/api').replace(/\/$/, '')

/** Error carrying the backend's {"error": {code, message}} payload, or a network failure. */
export class ApiError extends Error {
  readonly code: string
  readonly status: number

  constructor(code: string, message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

function isErrorBody(body: unknown): body is ApiErrorBody {
  return typeof body === 'object' && body !== null && 'error' in body
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${API_BASE}${path}`, init)
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    throw new ApiError(
      'NETWORK',
      'Cannot reach the backend. Make sure the API server is running on port 8000.',
      0,
    )
  }

  const body: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    if (isErrorBody(body)) throw new ApiError(body.error.code, body.error.message, res.status)
    const message =
      res.status === 502 || res.status === 504
        ? 'The backend is not responding. Make sure the API server is running on port 8000.'
        : `Request failed with status ${res.status}.`
    throw new ApiError(`HTTP_${res.status}`, message, res.status)
  }
  return body as T
}

export const api = {
  health: (signal?: AbortSignal) => request<Health>('/health', { signal }),
  faceMetrics: (signal?: AbortSignal) => request<FaceMetrics>('/metrics/face', { signal }),
  textMetrics: (signal?: AbortSignal) => request<TextMetrics>('/metrics/text', { signal }),
  deployedMetrics: (kind: 'face' | 'text', signal?: AbortSignal) =>
    request<FaceMetrics | TextMetrics>(`/metrics/${kind}/deployed`, { signal }),

  predictText(text: string, signal?: AbortSignal) {
    return request<TextPrediction>('/predict/text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
      signal,
    })
  },

  predictFace(image: Blob, filename: string, autoCrop: boolean, signal?: AbortSignal) {
    const form = new FormData()
    form.append('file', image, filename)
    form.append('auto_crop', String(autoCrop))
    return request<FacePrediction>('/predict/face', { method: 'POST', body: form, signal })
  },
}
