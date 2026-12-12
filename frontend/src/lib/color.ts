/** Small colour helpers so emotion colours stay legible as text (WCAG contrast). */

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
}

/** WCAG relative luminance (0 = black, 1 = white). */
export function luminanceOf(hex: string): number {
  return luminance(hex)
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Mix a colour towards `target` by `amount` (0..1). */
export function mix(hex: string, target: string, amount: number): string {
  const a = hexToRgb(hex)
  const b = hexToRgb(target)
  return rgbToHex([0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * amount) as [number, number, number])
}

/** Darken a colour (towards navy-black) until it reaches `minRatio` contrast on `bg`. */
export function readableOn(hex: string, bg = '#ffffff', minRatio = 4.5): string {
  let out = hex
  for (let step = 1; step <= 20 && contrastRatio(out, bg) < minRatio; step++) {
    out = mix(hex, '#0b1220', step * 0.05)
  }
  return out
}

/** Hex colour with alpha, e.g. withAlpha('#2B5CB8', 0.15). */
export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}
