"""Heuristic comparison of the two independent models (spec section 8).

The 13 text labels are mapped onto the 7 facial labels with a fixed, hand-written table. This is NOT a
fused prediction: each model runs on its own input, and this module only compares their top labels.
Mirrored in frontend/src/data/emotions.ts (TEXT_TO_FACE) - keep both in sync.
"""

from __future__ import annotations

FACE_TO_TEXT: dict[str, list[str]] = {
    "happy": ["happiness", "fun", "enthusiasm", "love", "relief"],
    "sad": ["sadness", "empty"],
    "angry": ["anger", "hate"],
    "fear": ["worry"],
    "surprise": ["surprise"],
    "neutral": ["neutral", "boredom"],
    "disgust": [],  # no text equivalent: always "not comparable"
}

TEXT_TO_FACE: dict[str, str] = {t: f for f, texts in FACE_TO_TEXT.items() for t in texts}

DISCLAIMER = "Heuristic comparison of two independent models – not a fused prediction."


def agreement(face_label: str, text_label: str) -> dict:
    """Compare the facial and text top labels.

    status is "consistent", "mismatch" or "not_comparable". The message states observations only; a
    possible reason for a mismatch is phrased as one interpretation, never as a conclusion.
    """
    mapped = TEXT_TO_FACE.get(text_label)
    base = {"face_label": face_label, "text_label": text_label, "mapped_text_label": mapped, "disclaimer": DISCLAIMER}

    if not FACE_TO_TEXT.get(face_label) or mapped is None:
        reason = (
            f"The face shows {face_label}, which has no equivalent among the 13 text emotions"
            if not FACE_TO_TEXT.get(face_label)
            else f"The text label {text_label} has no facial equivalent"
        )
        return {**base, "status": "not_comparable", "message": f"{reason}, so the two predictions cannot be compared."}

    if mapped == face_label:
        return {
            **base,
            "status": "consistent",
            "message": f"Both point the same way: the text reads as {text_label} (maps to {mapped}) and the face shows {face_label}.",
        }

    return {
        **base,
        "status": "mismatch",
        "message": (
            f"Text suggests {mapped} but the face shows {face_label}. One possible interpretation is that the person "
            f"may be masking their feelings; the difference could equally come from an error by either model."
        ),
    }
