"""
Part 4: Embedding Extraction, Manual Cosine Verification, & Scientific Comparison.

Evaluates CBOW (sg=0) and Skip-Gram (sg=1) along five dimensions:
  1. Training speed (wall-clock seconds)
  2. Vector extraction (W via model.wv[word]) & manual NumPy cosine verification
  3. Frequent tech skills (Top-5 neighbors & cosine similarities)
  4. Rare tech skills near min_count (5-20 occurrences, Top-5 neighbors)
  5. Tech analogies (a - b + c = ?) & Static Embedding / Polysemy inspection

Scientific principles enforced:
  - W in R^{V x N} is extracted as final embeddings; W' in R^{N x V} is discarded.
  - cos(a, b) = 0 denotes geometric orthogonality, not necessarily zero semantic relation.
  - Static embeddings assign one vector per word type regardless of context.
"""

import json
from typing import Any, Dict, List, Tuple
import numpy as np
import pandas as pd
from gensim.models import Word2Vec

from src.config import (
    ANALOGY_QUERIES,
    ANALYSIS_MD_PATH,
    BENCHMARK_JSON_PATH,
    COMPARISON_CSV_PATH,
    FREQUENT_EVAL_SKILLS,
    HEATMAP_SKILLS,
    POLYSEMY_CANDIDATE_TERMS,
    SCIENTIFIC_PRINCIPLES,
    TECH_SKILL_DOMAINS,
)

# Extended candidate list of real tech skills for rare-skill discovery near min_count
EXTENDED_TECH_CANDIDATES: List[str] = sorted(
    {
        skill
        for skills in TECH_SKILL_DOMAINS.values()
        for skill in skills
    }
    | {
        "rust", "scala", "elixir", "clojure", "haskell", "solidity", "groovy",
        "perl", "fortran", "matlab", "sas", "spss", "stata", "julia", "r",
        "snowflake", "dbt", "pyspark", "xgboost", "lightgbm", "catboost",
        "opencv", "cuda", "onnx", "huggingface", "spacy", "nltk", "gensim",
        "prometheus", "grafana", "helm", "istio", "vault", "consul", "nomad",
        "neo4j", "clickhouse", "duckdb", "bigquery", "redshift", "snowflake",
        "celery", "rabbitmq", "grpc", "protobuf", "graphql", "apollo",
        "svelte", "nuxtjs", "gatsby", "ember", "backbone", "jquery",
        "symfony", "cakephp", "codeigniter", "springboot", "hibernate",
        "xamarin", "ionic", "cordova", "capacitor", "appium", "selenium",
        "cypress", "playwright", "jest", "mocha", "pytest", "junit",
        "tableau", "powerbi", "looker", "qlik", "superset",
        "puppet", "chef", "saltstack", "vagrant", "packer", "argocd",
    }
)


def manual_cosine_similarity(vec_a: np.ndarray, vec_b: np.ndarray) -> float:
    """Compute exact cosine similarity: (a . b) / (||a|| * ||b||)."""
    norm_a = float(np.linalg.norm(vec_a))
    norm_b = float(np.linalg.norm(vec_b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return float(np.dot(vec_a, vec_b) / (norm_a * norm_b))


def verify_embedding_extraction_and_cosine(
    cbow_model: Word2Vec,
    skipgram_model: Word2Vec,
    probe_pairs: List[Tuple[str, str]] | None = None,
) -> Dict[str, Any]:
    """
    Extract raw input embeddings W via model.wv[word], inspect shape and L2 norm,
    and verify manual NumPy cosine similarity against Gensim's similarity().
    """
    if probe_pairs is None:
        probe_pairs = [
            ("python", "sql"),
            ("react", "javascript"),
            ("docker", "kubernetes"),
            ("pytorch", "tensorflow"),
            ("python", "kubernetes"),
        ]

    sample_vectors: Dict[str, Any] = {}
    for word in ["python", "react", "docker"]:
        if word in cbow_model.wv and word in skipgram_model.wv:
            vec_cbow = cbow_model.wv[word]
            vec_sg = skipgram_model.wv[word]
            sample_vectors[word] = {
                "cbow_shape": list(vec_cbow.shape),
                "cbow_l2_norm": round(float(np.linalg.norm(vec_cbow)), 6),
                "cbow_preview_first5": [round(float(x), 5) for x in vec_cbow[:5]],
                "skipgram_shape": list(vec_sg.shape),
                "skipgram_l2_norm": round(float(np.linalg.norm(vec_sg)), 6),
                "skipgram_preview_first5": [round(float(x), 5) for x in vec_sg[:5]],
            }

    cosine_checks: List[Dict[str, Any]] = []
    for w1, w2 in probe_pairs:
        if w1 in cbow_model.wv and w2 in cbow_model.wv:
            cbow_manual = manual_cosine_similarity(cbow_model.wv[w1], cbow_model.wv[w2])
            cbow_gensim = float(cbow_model.wv.similarity(w1, w2))
            sg_manual = manual_cosine_similarity(skipgram_model.wv[w1], skipgram_model.wv[w2])
            sg_gensim = float(skipgram_model.wv.similarity(w1, w2))
            cosine_checks.append(
                {
                    "word_a": w1,
                    "word_b": w2,
                    "cbow_manual": round(cbow_manual, 6),
                    "cbow_gensim": round(cbow_gensim, 6),
                    "cbow_abs_diff": round(abs(cbow_manual - cbow_gensim), 8),
                    "skipgram_manual": round(sg_manual, 6),
                    "skipgram_gensim": round(sg_gensim, 6),
                    "skipgram_abs_diff": round(abs(sg_manual - sg_gensim), 8),
                    "verified": bool(
                        abs(cbow_manual - cbow_gensim) < 1e-5
                        and abs(sg_manual - sg_gensim) < 1e-5
                    ),
                }
            )

    return {
        "matrix_note": (
            "Extracted from input embedding matrix W (model.wv.vectors) of shape (V, N); "
            "output weight matrix W' is discarded after training."
        ),
        "orthogonality_note": SCIENTIFIC_PRINCIPLES["cosine_orthogonality"],
        "sample_vectors": sample_vectors,
        "cosine_verification": cosine_checks,
    }


def _top_neighbors(model: Word2Vec, word: str, topn: int = 5) -> List[Dict[str, Any]]:
    """Return top-N cosine neighbors for an in-vocabulary word."""
    if word not in model.wv:
        return []
    return [
        {"word": neighbor, "score": round(float(score), 4)}
        for neighbor, score in model.wv.most_similar(word, topn=topn)
    ]


def select_rare_tech_skills(
    model: Word2Vec,
    min_freq: int = 5,
    max_freq: int = 20,
    target_count: int = 5,
) -> List[Tuple[str, int]]:
    """
    Automatically select up to `target_count` in-vocabulary tech skills with
    low corpus frequency near min_count (default 5-20 occurrences).
    Falls back smoothly to slightly wider bounds if fewer than 5 exist in [5, 20].
    """
    in_vocab_candidates: List[Tuple[str, int]] = []
    for term in EXTENDED_TECH_CANDIDATES:
        if term in model.wv:
            count = int(model.wv.get_vecattr(term, "count"))
            in_vocab_candidates.append((term, count))

    # Primary band: [min_freq, max_freq]
    band = sorted(
        [(w, c) for w, c in in_vocab_candidates if min_freq <= c <= max_freq],
        key=lambda x: (x[1], x[0]),
    )
    if len(band) >= target_count:
        return band[:target_count]

    # Secondary fallback: widen upper bound up to 50 if corpus is very large/small
    wider = sorted(
        [(w, c) for w, c in in_vocab_candidates if min_freq <= c <= 50],
        key=lambda x: (x[1], x[0]),
    )
    if len(wider) >= target_count:
        return wider[:target_count]

    # Final fallback: lowest-frequency in-vocab curated tech skills
    in_vocab_candidates.sort(key=lambda x: (x[1], x[0]))
    return in_vocab_candidates[:target_count]


def evaluate_skill_neighbors(
    cbow_model: Word2Vec,
    skipgram_model: Word2Vec,
    skills: List[str],
    category: str,
    topn: int = 5,
) -> List[Dict[str, Any]]:
    """Compare Top-N neighbors and frequencies for a list of skills across both models."""
    rows: List[Dict[str, Any]] = []
    for skill in skills:
        if skill not in cbow_model.wv or skill not in skipgram_model.wv:
            continue
        freq = int(cbow_model.wv.get_vecattr(skill, "count"))
        cbow_neighbors = _top_neighbors(cbow_model, skill, topn=topn)
        sg_neighbors = _top_neighbors(skipgram_model, skill, topn=topn)
        rows.append(
            {
                "skill": skill,
                "category": category,
                "frequency": freq,
                "cbow_top": cbow_neighbors,
                "skipgram_top": sg_neighbors,
                "cbow_mean_top_sim": round(
                    float(np.mean([n["score"] for n in cbow_neighbors])) if cbow_neighbors else 0.0,
                    4,
                ),
                "skipgram_mean_top_sim": round(
                    float(np.mean([n["score"] for n in sg_neighbors])) if sg_neighbors else 0.0,
                    4,
                ),
            }
        )
    return rows


def evaluate_analogies(
    cbow_model: Word2Vec,
    skipgram_model: Word2Vec,
    topn: int = 5,
) -> List[Dict[str, Any]]:
    """Evaluate 3CosAdd vector analogies (positive - negative) filtered to in-vocabulary words."""
    results: List[Dict[str, Any]] = []
    for query in ANALOGY_QUERIES:
        pos = [w for w in query["positive"] if w in cbow_model.wv and w in skipgram_model.wv]
        neg = [w for w in query["negative"] if w in cbow_model.wv and w in skipgram_model.wv]
        if len(pos) != len(query["positive"]) or len(neg) != len(query["negative"]):
            continue

        cbow_preds = [
            {"word": w, "score": round(float(s), 4)}
            for w, s in cbow_model.wv.most_similar(positive=pos, negative=neg, topn=topn)
        ]
        sg_preds = [
            {"word": w, "score": round(float(s), 4)}
            for w, s in skipgram_model.wv.most_similar(positive=pos, negative=neg, topn=topn)
        ]
        results.append(
            {
                "label": query["label"],
                "positive": pos,
                "negative": neg,
                "cbow": cbow_preds,
                "skipgram": sg_preds,
            }
        )
    return results


def evaluate_polysemy(
    cbow_model: Word2Vec,
    skipgram_model: Word2Vec,
    topn: int = 8,
) -> List[Dict[str, Any]]:
    """
    Inspect ambiguous tech terms (spark, spring, rust, java) to demonstrate
    Word2Vec's static embedding limitation (one vector per word type).
    """
    sense_notes = {
        "spark": "Conflates Apache Spark (data/Scala/Hadoop) with general verbs ('spark interest/innovation').",
        "spring": "Conflates Java Spring Boot framework with seasonal or mechanical senses of 'spring'.",
        "rust": "Conflates Rust systems programming language with corrosion/material or general contexts.",
        "java": "Conflates Java programming ecosystem with geographic/coffee senses if present in text.",
    }
    checks: List[Dict[str, Any]] = []
    for term in POLYSEMY_CANDIDATE_TERMS:
        if term in cbow_model.wv and term in skipgram_model.wv:
            freq = int(cbow_model.wv.get_vecattr(term, "count"))
            checks.append(
                {
                    "term": term,
                    "frequency": freq,
                    "note": sense_notes.get(term, "Multiple contextual senses merged into one static vector."),
                    "cbow_neighbors": _top_neighbors(cbow_model, term, topn=topn),
                    "skipgram_neighbors": _top_neighbors(skipgram_model, term, topn=topn),
                }
            )
    return checks


def compute_similarity_matrix(
    model: Word2Vec,
    candidate_skills: List[str] | None = None,
) -> Dict[str, Any]:
    """Compute a pairwise cosine similarity matrix for in-vocabulary heatmap skills."""
    if candidate_skills is None:
        candidate_skills = HEATMAP_SKILLS
    skills = [s for s in candidate_skills if s in model.wv]
    n = len(skills)
    matrix = np.zeros((n, n), dtype=np.float64)
    for i in range(n):
        for j in range(n):
            if i == j:
                matrix[i, j] = 1.0
            else:
                matrix[i, j] = float(model.wv.similarity(skills[i], skills[j]))
    return {
        "skills": skills,
        "matrix": [[round(float(val), 4) for val in row] for row in matrix],
    }


def _export_comparison_csv(
    frequent_rows: List[Dict[str, Any]],
    rare_rows: List[Dict[str, Any]],
) -> pd.DataFrame:
    """Write a tidy comparison CSV across frequent and rare skills."""
    records: List[Dict[str, Any]] = []
    for row in frequent_rows + rare_rows:
        records.append(
            {
                "category": row["category"],
                "skill": row["skill"],
                "corpus_frequency": row["frequency"],
                "cbow_top5": ", ".join(f"{n['word']} ({n['score']:.3f})" for n in row["cbow_top"]),
                "skipgram_top5": ", ".join(f"{n['word']} ({n['score']:.3f})" for n in row["skipgram_top"]),
                "cbow_mean_top5_cos": row["cbow_mean_top_sim"],
                "skipgram_mean_top5_cos": row["skipgram_mean_top_sim"],
            }
        )
    df = pd.DataFrame(records)
    COMPARISON_CSV_PATH.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(COMPARISON_CSV_PATH, index=False)
    return df


def _write_analysis_markdown(benchmark_data: Dict[str, Any]) -> None:
    """Generate outputs/reports/analysis_summary.md using strictly measured metrics."""
    corpus = benchmark_data["corpus_stats"]
    timing = benchmark_data["training_timing"]
    toy = benchmark_data["toy_verification"]
    cosine_checks = benchmark_data["embedding_verification"]["cosine_verification"]
    freq_rows = benchmark_data["frequent_skills_comparison"]
    rare_rows = benchmark_data["rare_skills_comparison"]
    analogies = benchmark_data["analogies"]
    polysemy = benchmark_data["polysemy_check"]

    lines: List[str] = [
        "# Deliverable 2: Word2Vec (CBOW vs. Skip-Gram) & t-SNE Analysis Summary",
        "",
        "## 1. Scientific Scope & Architectural Principles",
        "",
        f"- **CBOW vs. Skip-Gram:** {SCIENTIFIC_PRINCIPLES['cbow_vs_skipgram']}",
        f"- **Shallow Log-Linear Architecture:** {SCIENTIFIC_PRINCIPLES['shallow_architecture']}",
        f"- **Static Embeddings:** {SCIENTIFIC_PRINCIPLES['static_embeddings']}",
        f"- **Cosine Orthogonality:** {SCIENTIFIC_PRINCIPLES['cosine_orthogonality']}",
        f"- **t-SNE Caveats:** {SCIENTIFIC_PRINCIPLES['tsne_caveats']}",
        "",
        "## 2. Part 1 — Pure NumPy Verification (`the cat sat on the mat`)",
        "",
        f"- **CBOW** (`context={{cat, on}} -> target=sat`, $\\eta=0.5$): Initial Loss = `{toy['cbow']['initial_loss']:.4f}` -> Post-Update Loss = `{toy['cbow']['post_update_loss']:.4f}` (Verified: `{toy['cbow']['verified']}`)",
        f"- **Skip-Gram** (`center=sat -> targets={{cat, on}}`, $\\eta=0.5$): Initial Loss = `{toy['skipgram']['initial_loss']:.4f}` -> Post-Update Loss = `{toy['skipgram']['post_update_loss']:.4f}` (Verified: `{toy['skipgram']['verified']}`)",
        "",
        "## 3. Part 2 — Corpus & Preprocessing Statistics",
        "",
        f"- **Dataset Source:** `{corpus['dataset_name']}`",
        f"- **Total Job Descriptions:** `{corpus['total_documents']:,}`",
        f"- **Total Cleaned Tokens:** `{corpus['total_tokens']:,}`",
        f"- **Vocabulary Size (before `min_count=5`):** `{corpus['vocab_before_min_count']:,}`",
        f"- **Vocabulary Size (after `min_count=5`):** `{corpus['vocab_after_min_count']:,}`",
        "",
        "## 4. Part 3 — Controlled Training Speed Comparison",
        "",
        "Identical hyperparameters: `vector_size=100`, `window=5`, `min_count=5`, `negative=5`, `sample=1e-4`, `epochs=15`, `seed=42`, `workers=4`.",
        "",
        "| Model | Architecture (`sg`) | Wall-Clock Time (s) | Vocabulary Size |",
        "|---|---|---:|---:|",
        f"| CBOW | `0` | {timing['cbow_seconds']:.4f} | {timing['cbow_vocab_size']:,} |",
        f"| Skip-Gram | `1` | {timing['skipgram_seconds']:.4f} | {timing['skipgram_vocab_size']:,} |",
        "",
        f"- **Speed Ratio (Skip-Gram / CBOW):** `{timing['skipgram_to_cbow_ratio']}x` (CBOW updates once per context window average, whereas Skip-Gram performs $2 \\times \\text{{window}}$ target updates per center word).",
        "",
        "## 5. Part 4 — Manual vs. Gensim Cosine Similarity Verification",
        "",
        "| Word A | Word B | CBOW Manual | CBOW Gensim | Skip-Gram Manual | Skip-Gram Gensim |",
        "|---|---|---:|---:|---:|---:|",
    ]
    for chk in cosine_checks:
        lines.append(
            f"| `{chk['word_a']}` | `{chk['word_b']}` | {chk['cbow_manual']:.6f} | {chk['cbow_gensim']:.6f} | {chk['skipgram_manual']:.6f} | {chk['skipgram_gensim']:.6f} |"
        )

    lines.extend([
        "",
        "## 6. Frequent vs. Rare Tech Skills (Top-5 Neighbors)",
        "",
        "### Frequent Tech Skills",
        "| Skill | Frequency | CBOW Top-5 | Skip-Gram Top-5 |",
        "|---|---:|---|---|",
    ])
    for r in freq_rows:
        cbow_s = ", ".join(f"{n['word']} ({n['score']:.3f})" for n in r["cbow_top"])
        sg_s = ", ".join(f"{n['word']} ({n['score']:.3f})" for n in r["skipgram_top"])
        lines.append(f"| `{r['skill']}` | {r['frequency']:,} | {cbow_s} | {sg_s} |")

    lines.extend([
        "",
        "### Rare Tech Skills (Near `min_count=5`)",
        "| Skill | Frequency | CBOW Top-5 | Skip-Gram Top-5 |",
        "|---|---:|---|---|",
    ])
    for r in rare_rows:
        cbow_s = ", ".join(f"{n['word']} ({n['score']:.3f})" for n in r["cbow_top"])
        sg_s = ", ".join(f"{n['word']} ({n['score']:.3f})" for n in r["skipgram_top"])
        lines.append(f"| `{r['skill']}` | {r['frequency']:,} | {cbow_s} | {sg_s} |")

    lines.extend([
        "",
        "## 7. Tech Skill Analogies (`3CosAdd`)",
        "",
        "| Analogy Query | CBOW Top-3 | Skip-Gram Top-3 |",
        "|---|---|---|",
    ])
    for a in analogies:
        cbow_a = ", ".join(f"{p['word']} ({p['score']:.3f})" for p in a["cbow"][:3])
        sg_a = ", ".join(f"{p['word']} ({p['score']:.3f})" for p in a["skipgram"][:3])
        lines.append(f"| `{a['label']}` | {cbow_a} | {sg_a} |")

    lines.extend([
        "",
        "## 8. Static Embedding / Polysemy Limitation",
        "",
    ])
    for p in polysemy:
        cbow_p = ", ".join(f"{n['word']} ({n['score']:.3f})" for n in p["cbow_neighbors"][:5])
        sg_p = ", ".join(f"{n['word']} ({n['score']:.3f})" for n in p["skipgram_neighbors"][:5])
        lines.append(f"- **`{p['term']}`** (freq={p['frequency']:,}): {p['note']}")
        lines.append(f"  - CBOW: {cbow_p}")
        lines.append(f"  - Skip-Gram: {sg_p}")

    ANALYSIS_MD_PATH.parent.mkdir(parents=True, exist_ok=True)
    ANALYSIS_MD_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")


def run_full_evaluation(
    cbow_model: Word2Vec,
    skipgram_model: Word2Vec,
    corpus_stats: Dict[str, Any],
    timing_info: Dict[str, Any],
    toy_results: Dict[str, Any],
) -> Dict[str, Any]:
    """Run complete Part 4 evaluation and persist CSV, JSON, and Markdown reports."""
    embedding_verification = verify_embedding_extraction_and_cosine(cbow_model, skipgram_model)

    frequent_skills = [s for s in FREQUENT_EVAL_SKILLS if s in cbow_model.wv and s in skipgram_model.wv]
    frequent_rows = evaluate_skill_neighbors(
        cbow_model, skipgram_model, frequent_skills, category="Frequent"
    )

    rare_pairs = select_rare_tech_skills(cbow_model, min_freq=5, max_freq=20, target_count=5)
    rare_skills = [w for w, _ in rare_pairs]
    rare_rows = evaluate_skill_neighbors(
        cbow_model, skipgram_model, rare_skills, category="Rare"
    )

    analogies = evaluate_analogies(cbow_model, skipgram_model, topn=5)
    polysemy = evaluate_polysemy(cbow_model, skipgram_model, topn=8)

    cbow_heatmap = compute_similarity_matrix(cbow_model)
    sg_heatmap = compute_similarity_matrix(skipgram_model)

    _export_comparison_csv(frequent_rows, rare_rows)

    benchmark_data: Dict[str, Any] = {
        "scientific_principles": SCIENTIFIC_PRINCIPLES,
        "toy_verification": toy_results,
        "corpus_stats": corpus_stats,
        "training_timing": timing_info,
        "embedding_verification": embedding_verification,
        "frequent_skills_comparison": frequent_rows,
        "rare_skills_comparison": rare_rows,
        "analogies": analogies,
        "polysemy_check": polysemy,
        "similarity_heatmap": {
            "cbow": cbow_heatmap,
            "skipgram": sg_heatmap,
        },
    }

    BENCHMARK_JSON_PATH.parent.mkdir(parents=True, exist_ok=True)
    BENCHMARK_JSON_PATH.write_text(
        json.dumps(benchmark_data, indent=2), encoding="utf-8"
    )

    _write_analysis_markdown(benchmark_data)
    print(
        f"[Evaluator] Reports saved -> {COMPARISON_CSV_PATH}, "
        f"{BENCHMARK_JSON_PATH}, {ANALYSIS_MD_PATH}"
    )
    return benchmark_data
