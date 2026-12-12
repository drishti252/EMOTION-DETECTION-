/** Response types for the FastAPI backend (spec sections 5 and 10). */

export interface Probability {
  label: string
  score: number
}

/**
 * Where live-prediction weights come from:
 *  project      - the research team's own trained model
 *  reproduction - re-trained for this demo by re-running the project's documented pipeline
 *  substitute   - a different public model with the same label set
 */
export type Provenance = 'project' | 'reproduction' | 'substitute'

export interface ModelCard {
  provenance: Provenance
  name: string
  short_name?: string
  summary?: string
  architecture?: string
  preprocessing?: string
  training_data?: string
  source_url?: string
  revision?: string
  license?: string
  reported_metrics?: {
    test_accuracy?: number
    val_accuracy?: number
    dataset?: string
    source?: string
  }
  measured_metrics?: {
    test_accuracy?: number
    macro_f1?: number
    weighted_f1?: number
    test_samples?: number
    val_accuracy?: number
    val_samples?: number
    checkpoint_epoch?: number
    source?: string
  }
}

export interface ModelHealth {
  name: string
  loaded: boolean
  mock: boolean
  available: boolean
  reason: string | null
  classes: string[]
  provenance: Provenance | null
  card: ModelCard | null
}

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** One model's own top prediction inside an averaged ensemble. */
export interface MemberVote {
  name: string
  predicted_label: string
  confidence: number
}

export interface TextPrediction {
  modality: 'text'
  input_text: string
  cleaned_text: string
  num_tokens: number
  truncated: boolean
  tokens_approximate: boolean
  max_tokens: number
  predicted_label: string
  confidence: number
  probabilities: Probability[]
  inference_ms: number
  model: string
  provenance: Provenance | null
  /** Per-model votes when several models are averaged; null for a single model. */
  ensemble?: MemberVote[] | null
  mock: boolean
}

export interface FacePrediction {
  modality: 'face'
  predicted_label: string
  confidence: number
  probabilities: Probability[]
  face_detected: boolean
  face_box: Box | null
  auto_crop: boolean
  image_size: { w: number; h: number }
  inference_ms: number
  model: string
  provenance: Provenance | null
  /** Per-model votes when several models are averaged; null for a single model. */
  ensemble?: MemberVote[] | null
  mock: boolean
}

export interface Health {
  status: 'ok'
  mock_mode: boolean
  mock_mode_setting: 'auto' | 'on' | 'off'
  face_model_loaded: boolean
  text_model_loaded: boolean
  face: ModelHealth
  text: ModelHealth
  versions: Record<string, string | null>
  limits: {
    max_upload_bytes: number
    max_text_chars: number
    max_tokens: number
    batch_max_rows: number
  }
}

export interface PerClassMetric {
  label: string
  precision: number | null
  recall: number | null
  f1: number | null
  support: number | null
}

/** Keras history keys; Hugging Face exports are normalised to the same shape. */
export interface TrainingHistory {
  epoch?: number[]
  accuracy?: number[]
  val_accuracy?: number[]
  loss?: number[]
  val_loss?: number[]
}

export interface OverallMetrics {
  accuracy: number | null
  loss?: number | null
  macro_precision?: number | null
  macro_recall?: number | null
  macro_f1: number | null
  weighted_f1: number | null
  evaluated_samples?: number | null
}

export interface ModelMetrics<Notes = Record<string, unknown>> {
  model: string
  source?: string
  classes: string[]
  dataset: Record<string, number | null>
  display?: { accuracy_decimals?: number }
  overall: OverallMetrics
  per_class: PerClassMetric[]
  confusion_matrix: number[][] | null
  training_history: TrainingHistory | null
  notes: Notes
  architecture?: {
    framework?: string
    base_model?: string
    input?: string
    layers?: string[]
    output?: string
  }
  preprocessing?: Record<string, string | string[]>
  training?: Record<string, string | number | boolean | null>
  insights?: Record<string, string>
}

export interface FaceNotes {
  best_epoch: number | null
  stopped_epoch: number | null
  params: number | null
}

export interface TextNotes {
  best_epoch: number | null
  peak_val_accuracy?: number | null
  peak_val_accuracy_flagged?: boolean
  lr?: number | null
  weight_decay?: number | null
  max_len: number | null
  batch_size?: string | null
  fp16?: boolean | null
  hardware?: string | null
  honesty_note?: string
  support_note?: string
}

export type FaceMetrics = ModelMetrics<FaceNotes>
export type TextMetrics = ModelMetrics<TextNotes>

export interface ApiErrorBody {
  error: { code: string; message: string }
}
