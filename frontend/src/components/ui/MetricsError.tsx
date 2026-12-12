import { RefreshCw } from 'lucide-react'
import type { ApiError } from '../../api/client'
import { Callout } from './Callout'

export function MetricsError({ error, onRetry }: { error: ApiError; onRetry: () => void }) {
  return (
    <Callout
      tone="error"
      role="alert"
      title="Could not load the evaluation metrics"
      action={
        <button type="button" className="btn-secondary px-3 py-1.5" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> Retry
        </button>
      }
    >
      {error.message}
    </Callout>
  )
}
