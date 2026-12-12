/**
 * Research-page content. The literature survey is spec Appendix 13.5 verbatim; the reference list
 * (references.json) was generated from Crossref records for the DOIs in the spec.
 * Metric values are NOT stored here: the page reads them from the metrics JSON files.
 */

export interface Paper {
  ref: number
  title: string
  authors: string
  venue: string
  year: number
  method: string
  gap: string
}

export const LITERATURE: Paper[] = [
  { ref: 1, title: 'Image-Text Multimodal Emotion Classification via Multi-View Attentional Network', authors: 'Yang et al.', venue: 'IEEE Trans. Multimedia', year: 2021, method: 'MVAN; TumEmo (190k pairs); interactive image-text fusion', gap: 'General social-media images, not faces' },
  { ref: 2, title: 'Multimodal Sentiment Analysis With Image-Text Interaction Network', authors: 'Zhu et al.', venue: 'IEEE Trans. Multimedia', year: 2023, method: 'Cross-modal alignment + adaptive gating', gap: 'Generic image-text; faces unexplored' },
  { ref: 3, title: 'Multimodal Aspect-Based Sentiment Analysis with External Knowledge and Multi-granularity Image-Text Features', authors: 'Liu et al.', venue: 'Neural Processing Letters', year: 2025, method: 'External knowledge + multi-granularity features', gap: 'Not tailored to facial emotion' },
  { ref: 4, title: 'Multimodal Sentiment Analysis Using Image and Text Fusion for Emotion Detection', authors: 'Deshpande et al.', venue: 'Discover Computing', year: 2025, method: 'ViT + BERT, intermediate fusion; 96.91% accuracy', gap: 'General images, not faces' },
  { ref: 5, title: 'Affective Region Recognition and Fusion Network for Target-Level Multimodal Sentiment Classification', authors: 'Jia et al.', venue: 'IEEE Trans. Emerging Topics in Computing', year: 2023, method: 'Affective regions + BERT text', gap: 'Faces with text not modelled directly' },
  { ref: 6, title: 'Multimodal Emotion Classification With Multi-Level Semantic Reasoning Network', authors: 'Zhu et al.', venue: 'IEEE Trans. Multimedia', year: 2023, method: 'MULSER: reasoning over objects, words, concepts', gap: 'General image content' },
  { ref: 7, title: 'Toward a Dual Attention Model for Image-Text Sentiment Classification', authors: 'Fatimi et al.', venue: 'IEEE AMCAI', year: 2023, method: 'Two attention mechanisms', gap: 'Does not link faces to text' },
  { ref: 8, title: 'Advancing Multimodal Emotion Analysis: Hybrid Deep Learning with Intermediate Fusion and Multi-Task Learning', authors: 'Kaya et al.', venue: 'The Visual Computer', year: 2026, method: 'Intermediate fusion + multi-task learning', gap: 'Broad visual content' },
  { ref: 9, title: 'Unsupervised Emotion Matching for Image and Text Input', authors: 'Makkar, Chadha', venue: 'IEEE IATMSI', year: 2024, method: 'Separate image/text modules, outputs combined; 84.25%', gap: 'Combination can be more accurate' },
  { ref: 10, title: 'Sentiment Analysis of Social Media User Images Based on Big Data Analysis', authors: 'Wang et al.', venue: 'Machine Intelligence and Digital Applications', year: 2025, method: 'CNN facial features + NLP, fused; AffectNet, FER-2013', gap: 'Social-media sentiment focus' },
]

export const RESEARCH_GAPS = [
  { title: 'Images, not faces', text: 'Most image–text emotion models analyse general social-media pictures (scenes, objects) rather than the facial expression of the person writing the text.', refs: [1, 2, 4, 6, 8] },
  { title: 'Faces and words rarely linked', text: 'Few studies relate what a person writes to their facial expression at the same moment; target- and aspect-level models treat faces only indirectly.', refs: [3, 5, 7] },
  { title: 'Combination without a common label space', text: 'Where separate image and text modules are combined, the label sets and evaluation protocols differ, so the benefit of combining modalities is hard to measure.', refs: [9, 10] },
]

export const LIMITATIONS = [
  { title: 'Class imbalance', text: 'Rare classes, such as disgust and fear for faces and empty, boredom and anger for text, have fewer examples and lower F1-scores than frequent classes.' },
  { title: 'Cross-dataset label alignment', text: 'The facial (7) and text (13) models use different label sets; comparing them relies on a hand-written heuristic mapping, not a learned alignment.' },
  { title: 'Text validation anomaly', text: 'Validation accuracy of the text model briefly peaked near 99.7% around epoch 65 before settling around 80%; this behaviour is under investigation, and only the stable-region test accuracy is reported.' },
  { title: 'No fusion model yet', text: 'The two models are trained and evaluated independently, on different datasets. There is no fused prediction and no combined accuracy.' },
  { title: 'Domain and detection', text: 'Short, informal tweets and frontal face images may not represent other settings; the Haar-cascade face detector can miss profile or occluded faces.' },
  { title: 'Live demo models', text: 'The live demos on this website run demonstration models, whose accuracy differs from the results reported for the project models.' },
]

export const FUTURE_WORK = [
  { title: 'True multimodal fusion', text: 'Collect paired face–text samples from the same moment and train early-, late- or attention-based fusion models evaluated on one shared test set.' },
  { title: 'Unified emotion taxonomy', text: 'Align both modalities to one label space, or learn the cross-modal mapping from data instead of a fixed table.' },
  { title: 'Handling imbalance', text: 'Class-weighted or focal loss, targeted augmentation and additional data for rare emotions.' },
  { title: 'Robust evaluation', text: 'Resolve the validation anomaly, add repeated runs or k-fold cross-validation with confidence intervals, and test across datasets.' },
  { title: 'Explainability and fairness', text: 'Grad-CAM heatmaps for faces, word-influence scores for text, and performance checks across demographic groups.' },
  { title: 'More modalities', text: 'Extend to speech prosody and video sequences for real-time, context-aware emotion recognition.' },
]

/** CNN layers from the documented architecture. Shapes assume 'valid' 3×3 convolutions and 2×2 pooling,
 *  the only configuration consistent with the reported 9,827,655 trainable parameters. */
export const CNN_LAYERS = [
  { kind: 'input', name: 'Input', shape: '224×224×3', params: 0 },
  { kind: 'conv', name: 'Conv2D 32 · 3×3 · ReLU', shape: '222×222×32', params: 896 },
  { kind: 'pool', name: 'MaxPool 2×2', shape: '111×111×32', params: 0 },
  { kind: 'conv', name: 'Conv2D 64 · 3×3 · ReLU', shape: '109×109×64', params: 18_496 },
  { kind: 'pool', name: 'MaxPool 2×2', shape: '54×54×64', params: 0 },
  { kind: 'conv', name: 'Conv2D 128 · 3×3 · ReLU', shape: '52×52×128', params: 73_856 },
  { kind: 'pool', name: 'MaxPool 2×2', shape: '26×26×128', params: 0 },
  { kind: 'conv', name: 'Conv2D 256 · 3×3 · ReLU', shape: '24×24×256', params: 295_168 },
  { kind: 'pool', name: 'MaxPool 2×2', shape: '12×12×256', params: 0 },
  { kind: 'flat', name: 'Flatten', shape: '36,864', params: 0 },
  { kind: 'dense', name: 'Dense 256 · ReLU', shape: '256', params: 9_437_440 },
  { kind: 'drop', name: 'Dropout 0.5', shape: '256', params: 0 },
  { kind: 'out', name: 'Dense 7 · softmax', shape: '7', params: 1_799 },
] as const

/** distilbert-base-uncased, as recorded in the model's config.json. */
export const DISTILBERT_BLOCKS = [
  { kind: 'input', name: 'Cleaned text', detail: 'URLs, @mentions, # and symbols removed; contractions expanded; lower-cased' },
  { kind: 'tok', name: 'WordPiece tokenizer', detail: '30,522-token uncased vocabulary · [CLS] … [SEP] · truncated at 128 tokens' },
  { kind: 'emb', name: 'Embeddings', detail: 'Token + learned position embeddings, 768-d' },
  { kind: 'tf', name: '6 × Transformer block', detail: '12-head self-attention · feed-forward 3,072 (GELU) · residual + LayerNorm' },
  { kind: 'cls', name: '[CLS] representation', detail: '768-d summary vector of the whole sentence' },
  { kind: 'head', name: 'Classification head', detail: 'Dense 768 + ReLU → dropout 0.2 → Dense 13' },
  { kind: 'out', name: 'Softmax', detail: '13 emotion probabilities' },
] as const

export const TOC = [
  { id: 'overview', label: 'Overview' },
  { id: 'methodology', label: 'Methodology' },
  { id: 'data', label: 'Data & preprocessing' },
  { id: 'architecture', label: 'Model architectures' },
  { id: 'training', label: 'Training & hyper-parameters' },
  { id: 'evaluation', label: 'Evaluation' },
  { id: 'literature', label: 'Literature survey' },
  { id: 'gaps', label: 'Research gaps' },
  { id: 'limitations', label: 'Limitations & future work' },
  { id: 'team', label: 'Team' },
  { id: 'references', label: 'References' },
]
