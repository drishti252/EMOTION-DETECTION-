/** Formatting helpers. All return an em dash for missing values so null never renders as "NaN". */

export const MISSING = '—'

export function isNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

/** 0.823 → "82.3%" (decimals = digits after the percent's decimal point). */
export function pct(v: number | null | undefined, decimals = 1): string {
  return isNum(v) ? `${(v * 100).toFixed(decimals)}%` : MISSING
}

/** 0.78 → "0.78" */
export function fixed(v: number | null | undefined, decimals = 2): string {
  return isNum(v) ? v.toFixed(decimals) : MISSING
}

/** 12271 → "12,271" */
export function int(v: number | null | undefined): string {
  return isNum(v) ? Math.round(v).toLocaleString('en-US') : MISSING
}

/** 9827655 → "9.83 M" */
export function compact(v: number | null | undefined): string {
  if (!isNum(v)) return MISSING
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)} B`
  if (v >= 1e6) return `${(v / 1e6).toFixed(2)} M`
  if (v >= 1e3) return `${(v / 1e3).toFixed(1)} K`
  return String(v)
}

/** 2e-5 → "2 × 10⁻⁵" */
export function sci(v: number | null | undefined): string {
  if (!isNum(v)) return MISSING
  if (v === 0) return '0'
  const exp = Math.floor(Math.log10(Math.abs(v)))
  if (exp > -3 && exp < 4) return String(v)
  const mant = +(v / 10 ** exp).toFixed(2)
  const sup = String(exp).replace(/[-0-9]/g, (c) => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(c)])
  return `${mant} × 10${sup}`
}

export function bytesLabel(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${Math.round(bytes / (1024 * 1024))} MB` : `${Math.round(bytes / 1024)} KB`
}
