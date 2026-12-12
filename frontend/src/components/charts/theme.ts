/**
 * Chart colours. The three-series palette (precision / recall / F1, and train / validation) uses
 * design tokens blue-600, blue-300 and orange-500; it passes the dataviz palette validator
 * (lightness band, chroma floor, CVD ΔE ≥ 23 adjacent). Two of the fills are below 3:1 against
 * white, so every chart also ships a table view or visible value labels.
 */
export const METRIC_COLORS = {
  precision: '#2B5CB8',
  recall: '#8FB4F5',
  f1: '#E8763A',
} as const

export const SERIES_COLORS = {
  train: '#2B5CB8',
  val: '#E8763A',
} as const

export const GRID = '#E2E8F0'
export const AXIS_TEXT = '#64748B'
export const INK = '#1E293B'

/** Sequential ramps (one hue, light → dark) for heatmaps and split bars. */
export const RAMPS = {
  face: { light: '#F1F5FD', dark: '#1B3F8A', steps: ['#2B5CB8', '#6C95DE', '#B4CBF2'] },
  text: { light: '#FDF0E8', dark: '#9A4318', steps: ['#C95F27', '#EE9A6B', '#F8CDB3'] },
} as const

export type Accent = keyof typeof RAMPS

export const AXIS_TICK = { fill: AXIS_TEXT, fontSize: 12 }
