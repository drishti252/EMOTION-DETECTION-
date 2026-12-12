---
title: EmotionLens
emoji: 🙂
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
short_description: Facial and text emotion detection (research demo)
---

# EmotionLens: Multimodal Emotion Detection Using Facial Images and Text

Academic research project, Manav Rachna University (Dept. of CST).

- **Facial dashboard:** upload a photo or use your webcam. The face is auto-cropped, and the page
  shows 7 emotion probabilities and the model's evaluation results.
- **Text dashboard:** type a sentence and see 13 emotion probabilities, the cleaned text and the
  token count.

The two branches are independent: there is no fused multimodal model.

**Live models (stand-ins, labelled in the app):** the project's own trained weights were not
available, so the facial branch uses an equal-weight ensemble of two public models,
[`trpakov/vit-face-expression`](https://huggingface.co/trpakov/vit-face-expression) and
[`Tanneru/Facial-Emotion-Detection-FER-RAFDB-AffectNet-BEIT-Large`](https://huggingface.co/Tanneru/Facial-Emotion-Detection-FER-RAFDB-AffectNet-BEIT-Large)
(both Apache-2.0). The text branch uses a DistilBERT re-trained with the project's documented pipeline. The
"Model performance" sections show the results reported in the project paper.

Uploaded images and text are processed in memory only and are never stored or logged.

> Research prototype for educational purposes. Not a medical or psychological diagnostic tool.
