"""Deterministic simulated predictions for MOCK_MODE (spec section 5.5).

The same input bytes always give the same probabilities. Values are derived from SHA-256
digests only (no RNG library), so they are stable across Python and NumPy versions.
Every response built from these values must carry "mock": true.
"""

from __future__ import annotations

import hashlib
import math


def _unit_floats(seed: bytes, n: int) -> list[float]:
    """n floats in [0, 1) derived from sha256(seed || counter)."""
    out = []
    for i in range(n):
        digest = hashlib.sha256(seed + i.to_bytes(4, "big")).digest()
        out.append(int.from_bytes(digest[:8], "big") / 2**64)
    return out


def mock_probabilities(seed: bytes, n_classes: int) -> list[float]:
    """A plausible-looking softmax vector: one favoured class, the rest spread out."""
    u = _unit_floats(seed, n_classes + 2)
    logits = [3.0 * x for x in u[:n_classes]]
    favoured = int(u[n_classes] * n_classes)
    logits[favoured] += 0.5 + 3.0 * u[n_classes + 1]
    peak = max(logits)
    exps = [math.exp(v - peak) for v in logits]
    total = sum(exps)
    return [e / total for e in exps]
