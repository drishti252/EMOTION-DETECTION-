import type { Probability } from '../api/types'

export function sortByScore(probs: Probability[]): Probability[] {
  return [...probs].sort((a, b) => b.score - a.score)
}

/** Top-1 minus top-2 probability (0..1). Small margins mean the model is torn between two emotions. */
export function margin(probs: Probability[]): number {
  const [a, b] = sortByScore(probs)
  return a && b ? a.score - b.score : a?.score ?? 0
}

/**
 * Certainty = 1 − normalised Shannon entropy (0..1). 1 means all probability on one class; 0 means a
 * perfectly flat distribution. Computed from the returned probabilities only.
 */
export function certainty(probs: Probability[]): number {
  const n = probs.length
  if (n < 2) return 1
  const total = probs.reduce((s, p) => s + p.score, 0) || 1
  const h = probs.reduce((s, p) => {
    const q = p.score / total
    return q > 0 ? s - q * Math.log(q) : s
  }, 0)
  return Math.max(0, 1 - h / Math.log(n))
}

/** Mean probability per class over several predictions (all in the same class order). */
export function meanProfile(runs: Probability[][]): Probability[] {
  if (runs.length === 0) return []
  return runs[0].map((p, i) => ({
    label: p.label,
    score: runs.reduce((s, r) => s + (r[i]?.score ?? 0), 0) / runs.length,
  }))
}
