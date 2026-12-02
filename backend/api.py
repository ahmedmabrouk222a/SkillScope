"""
Part 6: FastAPI REST API for Tech Skills Word2Vec & t-SNE Explorer.

Serves live Word2Vec queries (CBOW vs. Skip-Gram), vector analogies,
dynamic 2D t-SNE projections with perplexity adjustment, vocabulary
autocomplete, and precomputed scientific benchmarks.
"""

import json
import sys
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List

import numpy as np
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from gensim.models import Word2Vec

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from src.config import (
    BENCHMARK_JSON_PATH,
    SCIENTIFIC_PRINCIPLES,
    TECH_NORMALIZATION_MAP,
    TECH_SKILL_DOMAINS,
)
from src.trainer import load_trained_models
from src.visualizer import compute_tsne_coordinates, get_in_vocab_curated_skills

app = FastAPI(
    title="Tech Skills Word2Vec & t-SNE Explorer API",
    description=(
        "Controlled scientific comparison of Word2Vec CBOW (sg=0) vs. "
        "Skip-Gram (sg=1) on real Tech Job Descriptions."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class _ModelRegistry:
    """Lazy singleton container for loaded Word2Vec models and curated skills."""

    cbow: Word2Vec | None = None
    skipgram: Word2Vec | None = None
    curated_pairs: List[tuple[str, str]] = []

    @classmethod
    def ensure_loaded(cls) -> tuple[Word2Vec, Word2Vec]:
        if cls.cbow is None or cls.skipgram is None:
            cls.cbow, cls.skipgram = load_trained_models()
            cls.curated_pairs = get_in_vocab_curated_skills(
                cls.cbow, cls.skipgram, max_total=60
            )
        return cls.cbow, cls.skipgram


def _normalize_query_term(term: str) -> str:
    """Normalize user query term using the same tech token rules as training."""
    cleaned = term.strip().lower()
    return TECH_NORMALIZATION_MAP.get(cleaned, cleaned)


@app.on_event("startup")
def startup_load_models() -> None:
    """Preload trained Word2Vec models when FastAPI starts if available."""
    try:
        _ModelRegistry.ensure_loaded()
    except FileNotFoundError as exc:
        print(f"[API Warning] Models not found on startup: {exc}")


@app.get("/api/health")
def health_check() -> Dict[str, Any]:
    """Return service status and model load readiness."""
    try:
        cbow, sg = _ModelRegistry.ensure_loaded()
        return {
            "status": "ok",
            "cbow_vocab_size": len(cbow.wv),
            "skipgram_vocab_size": len(sg.wv),
        }
    except FileNotFoundError:
        return {"status": "models_missing", "cbow_vocab_size": 0, "skipgram_vocab_size": 0}


@app.get("/api/vocab")
def get_vocab() -> Dict[str, Any]:
    """Return available vocabulary list (sorted by frequency) & categorized skills."""
    cbow, sg = _ModelRegistry.ensure_loaded()
    shared_vocab = sorted(
        (w for w in cbow.wv.key_to_index if w in sg.wv),
        key=lambda w: int(cbow.wv.get_vecattr(w, "count")),
        reverse=True,
    )

    categorized: Dict[str, List[str]] = {}
    for domain, skills in TECH_SKILL_DOMAINS.items():
        in_vocab = [s for s in skills if s in cbow.wv and s in sg.wv]
        if in_vocab:
            categorized[domain] = in_vocab

    curated_flat = [w for w, _ in _ModelRegistry.curated_pairs]
    return {
        "vocab_size": len(shared_vocab),
        "curated_skills": curated_flat,
        "categorized_skills": categorized,
        "vocab": shared_vocab,
    }


@app.get("/api/similar")
def get_similar(
    word: str = Query(..., min_length=1, description="Tech skill or vocabulary word"),
    topn: int = Query(10, ge=1, le=25, description="Number of nearest neighbors"),
) -> Dict[str, Any]:
    """Return side-by-side Top-N similar skills, cosine scores, and L2 vector norms."""
    cbow, sg = _ModelRegistry.ensure_loaded()
    normalized = _normalize_query_term(word)

    if normalized not in cbow.wv or normalized not in sg.wv:
        raise HTTPException(
            status_code=404,
            detail=f"Term '{word}' (normalized: '{normalized}') is not in the trained vocabulary.",
        )

    cbow_vec = cbow.wv[normalized]
    sg_vec = sg.wv[normalized]

    domain_lookup = {
        skill: domain
        for domain, skills in TECH_SKILL_DOMAINS.items()
        for skill in skills
    }

    cbow_neighbors = [
        {
            "word": n,
            "score": round(float(s), 4),
            "frequency": int(cbow.wv.get_vecattr(n, "count")),
        }
        for n, s in cbow.wv.most_similar(normalized, topn=topn)
    ]
    sg_neighbors = [
        {
            "word": n,
            "score": round(float(s), 4),
            "frequency": int(sg.wv.get_vecattr(n, "count")),
        }
        for n, s in sg.wv.most_similar(normalized, topn=topn)
    ]

    return {
        "query": word,
        "normalized_word": normalized,
        "domain": domain_lookup.get(normalized),
        "frequency": int(cbow.wv.get_vecattr(normalized, "count")),
        "topn": topn,
        "cbow": {
            "vector_norm": round(float(np.linalg.norm(cbow_vec)), 4),
            "vector_dim": int(cbow_vec.shape[0]),
            "vector": [round(float(x), 6) for x in cbow_vec],
            "neighbors": cbow_neighbors,
        },
        "skipgram": {
            "vector_norm": round(float(np.linalg.norm(sg_vec)), 4),
            "vector_dim": int(sg_vec.shape[0]),
            "vector": [round(float(x), 6) for x in sg_vec],
            "neighbors": sg_neighbors,
        },
        "notes": {
            "architecture": SCIENTIFIC_PRINCIPLES["shallow_architecture"],
            "orthogonality": SCIENTIFIC_PRINCIPLES["cosine_orthogonality"],
        },
    }


@app.get("/api/analogy")
def get_analogy(
    positive: str = Query(..., description="Comma-separated positive words, e.g. react,python"),
    negative: str = Query("", description="Comma-separated negative words, e.g. javascript"),
    topn: int = Query(5, ge=1, le=15, description="Number of analogy predictions"),
) -> Dict[str, Any]:
    """Return Top-N 3CosAdd vector analogy predictions from both CBOW and Skip-Gram."""
    cbow, sg = _ModelRegistry.ensure_loaded()

    pos_terms = [_normalize_query_term(t) for t in positive.split(",") if t.strip()]
    neg_terms = [_normalize_query_term(t) for t in negative.split(",") if t.strip()]

    if not pos_terms:
        raise HTTPException(status_code=400, detail="At least one positive term is required.")

    missing = [
        t for t in (pos_terms + neg_terms) if t not in cbow.wv or t not in sg.wv
    ]
    if missing:
        raise HTTPException(
            status_code=404,
            detail=f"Out-of-vocabulary term(s): {', '.join(missing)}",
        )

    cbow_results = [
        {"word": w, "score": round(float(s), 4)}
        for w, s in cbow.wv.most_similar(
            positive=pos_terms, negative=neg_terms or None, topn=topn
        )
    ]
    sg_results = [
        {"word": w, "score": round(float(s), 4)}
        for w, s in sg.wv.most_similar(
            positive=pos_terms, negative=neg_terms or None, topn=topn
        )
    ]

    return {
        "positive": pos_terms,
        "negative": neg_terms,
        "expression": f"{' + '.join(pos_terms)}"
        + (f" - {' - '.join(neg_terms)}" if neg_terms else ""),
        "cbow": cbow_results,
        "skipgram": sg_results,
    }


@lru_cache(maxsize=64)
def _cached_tsne(model_name: str, perplexity: float) -> Dict[str, Any]:
    """Memoize t-SNE projections by (model_name, perplexity) for responsive slider UI."""
    cbow, sg = _ModelRegistry.ensure_loaded()
    target_model = cbow if model_name == "cbow" else sg
    res = compute_tsne_coordinates(
        target_model, _ModelRegistry.curated_pairs, perplexity=perplexity
    )
    res["model"] = model_name
    return res


@app.get("/api/tsne")
def get_tsne(
    model: str = Query("cbow", pattern="^(cbow|skipgram)$", description="cbow or skipgram"),
    perplexity: float = Query(15.0, ge=2.0, le=50.0, description="t-SNE perplexity"),
) -> Dict[str, Any]:
    """Compute/return 2D t-SNE coordinates with skill names and domain categories."""
    _ModelRegistry.ensure_loaded()
    return _cached_tsne(model, round(float(perplexity), 1))


@app.get("/api/benchmarks")
def get_benchmarks() -> Dict[str, Any]:
    """Return training times, corpus stats, rare skills, polysemy, heatmap, and Part 1 NumPy results."""
    if not BENCHMARK_JSON_PATH.exists():
        raise HTTPException(
            status_code=404,
            detail="benchmark_data.json not found. Run `python backend/main.py` first.",
        )
    return json.loads(BENCHMARK_JSON_PATH.read_text(encoding="utf-8"))
