"""
Part 2: Real Tech Job Descriptions Corpus Loading & Preprocessing.

Downloads an English Tech Job Descriptions dataset from Hugging Face `datasets`
without requiring API keys (primary: `jacob-hugging-face/job-descriptions`,
automatic fallback: `lukebarousse/data_jobs`).

Performs domain-aware text cleaning and tokenization that preserves multi-character
tech tokens (e.g., `c++` -> `cplusplus`, `c#` -> `csharp`, `node.js` -> `nodejs`,
`next.js` -> `nextjs`, `scikit-learn` -> `scikitlearn`) and logs full corpus stats.
"""

import json
import re
from collections import Counter
from typing import Any, Dict, List, Tuple

from datasets import load_dataset

from src.config import (
    CORPUS_STATS_PATH,
    DATA_CACHE_DIR,
    FALLBACK_HF_DATASET,
    PRIMARY_HF_DATASET,
    TECH_NORMALIZATION_MAP,
    TECH_SKILL_DOMAINS,
    WORD2VEC_PARAMS,
)

# Precompile regex patterns for fast, deterministic tech token normalization
_URL_EMAIL_RE = re.compile(r"(https?://\S+|www\.\S+|\S+@\S+)", re.IGNORECASE)
_HTML_TAG_RE = re.compile(r"<[^>]+>")
_TOKEN_KEEP_RE = re.compile(r"[^a-z0-9\s]+")
_MULTI_SPACE_RE = re.compile(r"\s+")

# Special punctuation tech patterns ordered longest-first before stripping symbols
_SPECIAL_PATTERNS: List[Tuple[re.Pattern[str], str]] = [
    (re.compile(r"(?<![a-z0-9])c\+\+(?![a-z0-9])"), " cplusplus "),
    (re.compile(r"(?<![a-z0-9])c#(?![a-z0-9])"), " csharp "),
    (re.compile(r"(?<![a-z0-9])f#(?![a-z0-9])"), " fsharp "),
    (re.compile(r"(?<![a-z0-9])\.net(?![a-z0-9])"), " dotnet "),
    (re.compile(r"(?<![a-z0-9])asp\.net(?![a-z0-9])"), " aspnet "),
    (re.compile(r"\bnode\.js\b"), " nodejs "),
    (re.compile(r"\bnext\.js\b"), " nextjs "),
    (re.compile(r"\breact\.js\b"), " react "),
    (re.compile(r"\bvue\.js\b"), " vue "),
    (re.compile(r"\bangular\.js\b"), " angular "),
    (re.compile(r"\bexpress\.js\b"), " express "),
    (re.compile(r"\bnuxt\.js\b"), " nuxtjs "),
    (re.compile(r"\bscikit[\s\-]?learn\b"), " scikitlearn "),
    (re.compile(r"\breact[\s\-]native\b"), " reactnative "),
    (re.compile(r"\bobjective[\s\-]c\b"), " objectivec "),
    (re.compile(r"\bci[/\-]cd\b"), " cicd "),
    (re.compile(r"\bpower[\s\-]bi\b"), " powerbi "),
    (re.compile(r"\bgoogle\s+cloud\b"), " gcp "),
    (re.compile(r"\bamazon\s+web\s+services\b"), " aws "),
    (re.compile(r"\bmachine\s+learning\b"), " machinelearning "),
    (re.compile(r"\bdeep\s+learning\b"), " deeplearning "),
    (re.compile(r"\bnatural\s+language\s+processing\b"), " nlp "),
    (re.compile(r"\brest(?:ful)?\s+api(?:s)?\b"), " restapi "),
    (re.compile(r"\btailwind\s+css\b"), " tailwindcss "),
    (re.compile(r"\bsql\s+server\b"), " sqlserver "),
    (re.compile(r"\bms\s+sql\b"), " sqlserver "),
    (re.compile(r"\belastic\s+search\b"), " elasticsearch "),
]

_SINGLE_TOKEN_ALIAS: Dict[str, str] = {
    k: v for k, v in TECH_NORMALIZATION_MAP.items() if " " not in k and "." not in k and "+" not in k and "#" not in k and "/" not in k and "-" not in k
}


def clean_and_tokenize(text: str) -> List[str]:
    """
    Normalize tech skill variants and tokenize a job description into clean tokens.

    Preserves multi-character tech terms (`cplusplus`, `csharp`, `nodejs`, `nextjs`,
    `scikitlearn`) and single-letter languages (`r`, `c`) while filtering pure numbers
    and stray single-character artifacts.
    """
    if not text:
        return []

    lowered = text.lower()
    lowered = _HTML_TAG_RE.sub(" ", lowered)
    lowered = _URL_EMAIL_RE.sub(" ", lowered)

    for pattern, replacement in _SPECIAL_PATTERNS:
        lowered = pattern.sub(replacement, lowered)

    # Replace remaining punctuation with spaces so slash/hyphen/comma lists split cleanly
    cleaned = _TOKEN_KEEP_RE.sub(" ", lowered)
    cleaned = _MULTI_SPACE_RE.sub(" ", cleaned).strip()

    tokens: List[str] = []
    for raw_tok in cleaned.split():
        tok = _SINGLE_TOKEN_ALIAS.get(raw_tok, raw_tok)
        if tok.isdigit():
            continue
        if len(tok) == 1 and tok not in {"r", "c"}:
            continue
        tokens.append(tok)
    return tokens


def _extract_documents_from_iterable(dataset: Any, max_docs: int) -> List[str]:
    """Extract combined text documents from a streaming or in-memory HF Dataset."""
    preferred_cols = [
        "Position",
        "Primary Keyword",
        "Long Description",
        "position_title",
        "job_title",
        "job_title_short",
        "job_description",
        "description",
        "text",
        "job_skills",
        "skills",
    ]
    docs: List[str] = []
    active_cols: List[str] | None = None

    for row in dataset:
        if active_cols is None:
            cols = set(row.keys())
            active_cols = [c for c in preferred_cols if c in cols]
            if not active_cols:
                active_cols = [k for k, v in row.items() if isinstance(v, str)]
        parts = []
        for col in active_cols:
            val = row.get(col)
            if isinstance(val, str) and val.strip():
                parts.append(val.strip())
            elif isinstance(val, list):
                parts.append(" ".join(str(x) for x in val if x))
        combined = " ".join(parts).strip()
        if combined:
            docs.append(combined)
            if len(docs) >= max_docs:
                break
    return docs


def _download_raw_documents(max_docs: int = 20000) -> Tuple[List[str], str]:
    """
    Download English tech job descriptions from Hugging Face without API keys.
    Tries PRIMARY_HF_DATASET first (streaming up to max_docs) and falls back to FALLBACK_HF_DATASET.
    """
    try:
        print(f"[DataLoader] Downloading primary dataset: {PRIMARY_HF_DATASET} (up to {max_docs:,} docs)...")
        ds = load_dataset(PRIMARY_HF_DATASET, split="train", streaming=True)
        docs = _extract_documents_from_iterable(ds, max_docs=max_docs)
        if len(docs) >= 1000:
            return docs, f"{PRIMARY_HF_DATASET} (sample={len(docs):,})"
        raise ValueError(f"Primary dataset returned too few documents ({len(docs)}).")
    except Exception as primary_err:
        print(
            f"[DataLoader] Primary dataset failed ({primary_err}). "
            f"Falling back to: {FALLBACK_HF_DATASET}..."
        )
        ds_fb = load_dataset(FALLBACK_HF_DATASET, split="train")
        docs = _extract_documents_from_iterable(ds_fb, max_docs=max_docs)
        if not docs:
            raise RuntimeError(
                f"Both primary ({PRIMARY_HF_DATASET}) and fallback ({FALLBACK_HF_DATASET}) datasets failed."
            ) from primary_err
        return docs, f"{FALLBACK_HF_DATASET} ({len(docs):,} rows)"


def load_and_prepare_corpus(use_cache: bool = True) -> Tuple[List[List[str]], Dict[str, Any]]:
    """
    Load, clean, and tokenize the Tech Job Descriptions corpus, compute and log
    vocabulary and frequency statistics, and return (tokenized_sentences, corpus_stats).
    """
    cache_tokens_path = DATA_CACHE_DIR / "tokenized_corpus.json"
    min_count = int(WORD2VEC_PARAMS["min_count"])

    if use_cache and cache_tokens_path.exists() and CORPUS_STATS_PATH.exists():
        cached_sentences = json.loads(cache_tokens_path.read_text(encoding="utf-8"))
        cached_stats = json.loads(CORPUS_STATS_PATH.read_text(encoding="utf-8"))
        print(
            f"[DataLoader] Loaded cached corpus ({cached_stats['dataset_name']}, "
            f"{cached_stats['total_documents']:,} docs, {cached_stats['total_tokens']:,} tokens)."
        )
        return cached_sentences, cached_stats

    raw_docs, dataset_name = _download_raw_documents()
    sentences: List[List[str]] = []
    token_counts: Counter[str] = Counter()

    for doc in raw_docs:
        tokens = clean_and_tokenize(doc)
        if len(tokens) >= 5:
            sentences.append(tokens)
            token_counts.update(tokens)

    total_tokens = sum(token_counts.values())
    vocab_before = len(token_counts)
    vocab_after_dict = {tok: cnt for tok, cnt in token_counts.items() if cnt >= min_count}
    vocab_after = len(vocab_after_dict)

    # Track domain skill frequencies (frequent vs. rare)
    curated_skills = sorted({s for skills in TECH_SKILL_DOMAINS.values() for s in skills})
    skill_frequencies = {
        s: int(token_counts.get(s, 0))
        for s in curated_skills
        if token_counts.get(s, 0) >= min_count
    }
    sorted_skills = sorted(skill_frequencies.items(), key=lambda x: x[1], reverse=True)

    corpus_stats: Dict[str, Any] = {
        "dataset_name": dataset_name,
        "total_documents": len(sentences),
        "total_tokens": int(total_tokens),
        "avg_tokens_per_doc": round(total_tokens / max(len(sentences), 1), 2),
        "vocab_before_min_count": int(vocab_before),
        "vocab_after_min_count": int(vocab_after),
        "min_count_threshold": min_count,
        "in_vocab_curated_skills_count": len(skill_frequencies),
        "top_frequent_skills": [
            {"skill": s, "count": c} for s, c in sorted_skills[:10]
        ],
        "lowest_in_vocab_curated_skills": [
            {"skill": s, "count": c} for s, c in sorted_skills[-10:]
        ],
        "sample_normalized_tokens": {
            tok: int(token_counts.get(tok, 0))
            for tok in ["cplusplus", "csharp", "nodejs", "nextjs", "scikitlearn", "python", "sql", "aws", "docker"]
        },
    }

    DATA_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cache_tokens_path.write_text(json.dumps(sentences), encoding="utf-8")
    CORPUS_STATS_PATH.parent.mkdir(parents=True, exist_ok=True)
    CORPUS_STATS_PATH.write_text(json.dumps(corpus_stats, indent=2), encoding="utf-8")

    return sentences, corpus_stats
