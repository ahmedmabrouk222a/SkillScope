"""
Part 3: Controlled Word2Vec Model Training (CBOW vs. Skip-Gram).

Both CBOW (sg=0) and Skip-Gram (sg=1) are trained under identical controlled
hyperparameters so differences in embedding quality, rare-word representation,
and wall-clock runtime reflect architectural differences:
  - CBOW predicts a center word from the average of its surrounding context vectors.
  - Skip-Gram predicts each surrounding context word from the center word vector.
"""

import time
from pathlib import Path
from typing import Any, Dict, List, Tuple
from gensim.models import Word2Vec

from src.config import (
    CBOW_MODEL_PATH,
    SKIPGRAM_MODEL_PATH,
    WORD2VEC_PARAMS,
)


def train_single_model(
    sentences: List[List[str]],
    sg: int,
    save_path: Path,
) -> Tuple[Word2Vec, float]:
    """
    Train a single Gensim Word2Vec model (sg=0 for CBOW, sg=1 for Skip-Gram)
    with controlled hyperparameters and save it to disk.
    """
    arch_name = "Skip-Gram (sg=1)" if sg == 1 else "CBOW (sg=0)"
    start_time = time.perf_counter()

    model = Word2Vec(
        sentences=sentences,
        sg=sg,
        vector_size=int(WORD2VEC_PARAMS["vector_size"]),
        window=int(WORD2VEC_PARAMS["window"]),
        min_count=int(WORD2VEC_PARAMS["min_count"]),
        negative=int(WORD2VEC_PARAMS["negative"]),
        sample=float(WORD2VEC_PARAMS["sample"]),
        epochs=int(WORD2VEC_PARAMS["epochs"]),
        seed=int(WORD2VEC_PARAMS["seed"]),
        workers=int(WORD2VEC_PARAMS["workers"]),
    )

    elapsed_sec = round(time.perf_counter() - start_time, 4)
    save_path.parent.mkdir(parents=True, exist_ok=True)
    model.save(str(save_path))
    print(
        f"[Trainer] {arch_name} trained in {elapsed_sec:.4f}s | "
        f"vocab={len(model.wv):,} | saved -> {save_path}"
    )
    return model, elapsed_sec


def train_models(
    sentences: List[List[str]],
) -> Tuple[Word2Vec, Word2Vec, Dict[str, Any]]:
    """
    Train both CBOW and Skip-Gram models on identical tokenized sentences
    and return both models plus controlled timing metadata.
    """
    cbow_model, cbow_time = train_single_model(
        sentences=sentences,
        sg=0,
        save_path=CBOW_MODEL_PATH,
    )
    skipgram_model, skipgram_time = train_single_model(
        sentences=sentences,
        sg=1,
        save_path=SKIPGRAM_MODEL_PATH,
    )

    speed_ratio = round(skipgram_time / cbow_time, 3) if cbow_time > 0 else None

    timing_info: Dict[str, Any] = {
        "cbow_seconds": cbow_time,
        "skipgram_seconds": skipgram_time,
        "skipgram_to_cbow_ratio": speed_ratio,
        "hyperparameters": dict(WORD2VEC_PARAMS),
        "cbow_vocab_size": len(cbow_model.wv),
        "skipgram_vocab_size": len(skipgram_model.wv),
        "cbow_model_path": str(CBOW_MODEL_PATH),
        "skipgram_model_path": str(SKIPGRAM_MODEL_PATH),
    }
    return cbow_model, skipgram_model, timing_info


def load_trained_models() -> Tuple[Word2Vec, Word2Vec]:
    """Load persisted CBOW and Skip-Gram Word2Vec models from disk."""
    cbow_model = Word2Vec.load(str(CBOW_MODEL_PATH))
    skipgram_model = Word2Vec.load(str(SKIPGRAM_MODEL_PATH))
    return cbow_model, skipgram_model
