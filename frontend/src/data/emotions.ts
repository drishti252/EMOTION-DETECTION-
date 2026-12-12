/**
 * Emotion labels, colours and emoji (spec section 11).
 *
 * Class ORDER is never defined here: it always comes from the backend (exported class files).
 */
import { readableOn, withAlpha } from '../lib/color'

export interface EmotionMeta {
  label: string
  name: string
  /** Base colour for bars, chips and charts. */
  color: string
  /** Darkened variant with ≥ 4.5:1 contrast on white, for text. */
  textColor: string
  /** Light tint for chip backgrounds. */
  tint: string
  emoji: string
}

const BASE: Record<string, { name: string; color: string; emoji: string }> = {
  // Facial labels
  angry: { name: 'Angry', color: '#D9453B', emoji: '\u{1F620}' },
  disgust: { name: 'Disgust', color: '#4E9A5B', emoji: '\u{1F922}' },
  fear: { name: 'Fear', color: '#8E5CC7', emoji: '\u{1F628}' },
  happy: { name: 'Happy', color: '#F5B82E', emoji: '\u{1F60A}' },
  neutral: { name: 'Neutral', color: '#8A94A6', emoji: '\u{1F610}' },
  sad: { name: 'Sad', color: '#4A7BD0', emoji: '\u{1F622}' },
  surprise: { name: 'Surprise', color: '#F08A3C', emoji: '\u{1F632}' },
  // Text labels (shared colours where the spec pairs them)
  anger: { name: 'Anger', color: '#D9453B', emoji: '\u{1F620}' },
  boredom: { name: 'Boredom', color: '#A3A3A3', emoji: '\u{1F971}' },
  empty: { name: 'Empty', color: '#6B7280', emoji: '\u{1F636}' },
  enthusiasm: { name: 'Enthusiasm', color: '#F59E0B', emoji: '\u{1F929}' },
  fun: { name: 'Fun', color: '#F2C94C', emoji: '\u{1F604}' },
  happiness: { name: 'Happiness', color: '#F5B82E', emoji: '\u{1F60A}' },
  hate: { name: 'Hate', color: '#9B2C2C', emoji: '\u{1F621}' },
  love: { name: 'Love', color: '#E0578E', emoji: '\u{1F60D}' },
  relief: { name: 'Relief', color: '#3FB6A8', emoji: '\u{1F60C}' },
  sadness: { name: 'Sadness', color: '#4A7BD0', emoji: '\u{1F622}' },
  worry: { name: 'Worry', color: '#7C6FD6', emoji: '\u{1F61F}' },
}

const cache = new Map<string, EmotionMeta>()

/** Display metadata for any label; unknown labels get a neutral fallback instead of crashing. */
export function emotionMeta(label: string): EmotionMeta {
  const key = label.toLowerCase()
  const hit = cache.get(key)
  if (hit) return hit
  const base = BASE[key] ?? {
    name: label.charAt(0).toUpperCase() + label.slice(1),
    color: '#64748B',
    emoji: '\u{2754}',
  }
  const meta: EmotionMeta = {
    label: key,
    ...base,
    textColor: readableOn(base.color),
    tint: withAlpha(base.color, 0.14),
  }
  cache.set(key, meta)
  return meta
}

/** Order used for the seven facial emotion chips on the Home hero (spec 9.1). */
export const HERO_FACE_EMOTIONS = ['happy', 'sad', 'angry', 'fear', 'surprise', 'disgust', 'neutral']

