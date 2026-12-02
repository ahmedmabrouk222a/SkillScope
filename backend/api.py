"""
SkillScope Production FastAPI Backend (Flagship Edition).

Serves all SkillScope SaaS product endpoints:
  - /api/market/overview
  - /api/skills/{skill} (Substitutes via Cosine + Complements via NPMI)
  - /api/analyze-cv (PDF & Skill-Gap Analyzer)
  - /api/battle-match (Head-to-Head CV vs. JD Battle Mode + Semantic Partial Credit)
  - /api/jobs/search (20k Jobs with Seniority & Work Mode filters)
  - /api/jobs/{job_id}
  - /api/translate-stack
  - /api/decode-jd
  - /api/roles/compare
  - /api/roadmap/generate
  - /api/map
Plus /methodology Word2Vec benchmark endpoints.
"""

import json
import sys
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

import numpy as np
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from gensim.models import Word2Vec
from pydantic import BaseModel, Field

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from src.config import (
    ALL_SKILL_TO_DOMAIN,
    BENCHMARK_JSON_PATH,
    ROLE_ARCHETYPES,
    SCIENTIFIC_PRINCIPLES,
    SENIORITY_LEVELS,
    TECH_NORMALIZATION_MAP,
    TECH_SKILL_DOMAINS,
    WORK_MODES,
)
from src.nlp_engine import SkillScopeEngine
from src.trainer import load_trained_models
from src.visualizer import (
    compute_enriched_map_coordinates,
    compute_tsne_coordinates,
    get_in_vocab_curated_skills,
)

app = FastAPI(
    title="SkillScope — AI Career & Labor-Market Intelligence API",
    description=(
        "Dual-metric Word2Vec Substitutes + Corpus NPMI Complements, Semantic Job Search, "
        "Head-to-Head CV vs. JD Battle Mode, Role Archetypes, and Phased Roadmaps."
    ),
    version="3.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class _Registry:
    cbow: Optional[Word2Vec] = None
    skipgram: Optional[Word2Vec] = None
    curated_pairs: List[tuple[str, str]] = []
    engine: Optional[SkillScopeEngine] = None

    @classmethod
    def ensure_models(cls) -> tuple[Word2Vec, Word2Vec]:
        if cls.cbow is None or cls.skipgram is None:
            cls.cbow, cls.skipgram = load_trained_models()
            cls.curated_pairs = get_in_vocab_curated_skills(cls.cbow, cls.skipgram, max_total=60)
        return cls.cbow, cls.skipgram

    @classmethod
    def ensure_engine(cls) -> SkillScopeEngine:
        if cls.engine is None:
            cls.engine = SkillScopeEngine()
        return cls.engine


class DecodeJdPayload(BaseModel):
    text: str = Field(..., min_length=10)
    user_skills: List[str] = Field(default_factory=list)


class RoadmapPayload(BaseModel):
    current_skills: List[str] = Field(default_factory=list)
    target_skills: List[str] = Field(default_factory=list)
    target_role: Optional[str] = None


def _normalize_query_term(term: str) -> str:
    cleaned = term.strip().lower()
    return TECH_NORMALIZATION_MAP.get(cleaned, cleaned)


@app.on_event("startup")
def startup_preload() -> None:
    try:
        _Registry.ensure_models()
        _Registry.ensure_engine()
    except FileNotFoundError as exc:
        print(f"[API Warning] Assets not found on startup: {exc}")


# ---------------------------------------------------------------------------
# Health & Vocabulary
# ---------------------------------------------------------------------------
@app.get("/api/health")
def health_check() -> Dict[str, Any]:
    try:
        cbow, sg = _Registry.ensure_models()
        engine = _Registry.ensure_engine()
        return {
            "status": "ok",
            "cbow_vocab_size": len(cbow.wv),
            "skipgram_vocab_size": len(sg.wv),
            "indexed_jobs": engine.total_jobs,
            "tracked_skills": len(engine.skills_meta),
        }
    except FileNotFoundError:
        return {"status": "models_missing", "cbow_vocab_size": 0, "skipgram_vocab_size": 0}


@app.get("/api/vocab")
def get_vocab() -> Dict[str, Any]:
    cbow, sg = _Registry.ensure_models()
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

    engine = _Registry.ensure_engine()
    tracked_skills = sorted(
        engine.skills_meta.keys(),
        key=lambda s: engine.skills_meta[s]["job_count"],
        reverse=True,
    )

    return {
        "vocab_size": len(shared_vocab),
        "curated_skills": [w for w, _ in _Registry.curated_pairs],
        "tracked_skills": tracked_skills,
        "categorized_skills": categorized,
        "skill_domains": ALL_SKILL_TO_DOMAIN,
        "role_archetypes": ROLE_ARCHETYPES,
        "seniority_levels": SENIORITY_LEVELS,
        "work_modes": WORK_MODES,
        "vocab": shared_vocab,
    }


# ---------------------------------------------------------------------------
# SkillScope Flagship Product Endpoints
# ---------------------------------------------------------------------------
@app.get("/api/market/overview")
def market_overview() -> Dict[str, Any]:
    return _Registry.ensure_engine().get_market_overview()


@app.get("/api/skills/{skill}")
def get_skill_card(skill: str) -> Dict[str, Any]:
    engine = _Registry.ensure_engine()
    card = engine.get_skill_intelligence(skill)
    if card is None:
        raise HTTPException(status_code=404, detail=f"Skill '{skill}' is not in the tracked index.")
    return card


@app.post("/api/analyze-cv")
async def analyze_cv(request: Request) -> Dict[str, Any]:
    engine = _Registry.ensure_engine()
    content_type = request.headers.get("content-type", "").lower()

    extracted_list: List[str] = []
    source_mode = "skills"

    if "multipart/form-data" in content_type:
        form = await request.form()
        upload = form.get("file")
        extra_skills_raw = form.get("skills")

        if upload is not None and hasattr(upload, "read"):
            pdf_bytes = await upload.read()
            if not pdf_bytes:
                raise HTTPException(status_code=400, detail="Uploaded PDF file is empty.")
            try:
                raw_text = engine.extract_text_from_pdf(pdf_bytes)
            except Exception as exc:
                raise HTTPException(status_code=400, detail=f"Could not extract PDF text: {exc}") from exc
            extracted_list.extend(engine.extract_skills_from_text(raw_text))
            source_mode = "pdf"

        if isinstance(extra_skills_raw, str) and extra_skills_raw.strip():
            try:
                parsed = json.loads(extra_skills_raw)
                if isinstance(parsed, list):
                    extracted_list.extend(str(x) for x in parsed)
            except json.JSONDecodeError:
                extracted_list.extend(s.strip() for s in extra_skills_raw.split(",") if s.strip())
    else:
        try:
            body = await request.json()
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Invalid JSON or multipart payload.") from exc
        if isinstance(body, dict):
            if isinstance(body.get("skills"), list):
                extracted_list.extend(str(x) for x in body["skills"])
            if isinstance(body.get("text"), str) and body["text"].strip():
                extracted_list.extend(engine.extract_skills_from_text(body["text"]))
                source_mode = "text"

    result = engine.analyze_cv_skills(extracted_list)
    result["source_mode"] = source_mode
    return result


@app.post("/api/battle-match")
async def battle_match(request: Request) -> Dict[str, Any]:
    """
    Head-to-Head CV vs. JD Battle Mode:
    Accepts either multipart/form-data (PDF `file` + `jd_text` + optional `skills`)
    OR JSON `{"user_skills": [...], "jd_text": "..."}`.
    """
    engine = _Registry.ensure_engine()
    content_type = request.headers.get("content-type", "").lower()

    user_skills: List[str] = []
    jd_text = ""

    if "multipart/form-data" in content_type:
        form = await request.form()
        upload = form.get("file")
        jd_raw = form.get("jd_text")
        skills_raw = form.get("skills") or form.get("user_skills")
        jd_text = str(jd_raw or "").strip()

        if upload is not None and hasattr(upload, "read"):
            pdf_bytes = await upload.read()
            if pdf_bytes:
                try:
                    pdf_text = engine.extract_text_from_pdf(pdf_bytes)
                    user_skills.extend(engine.extract_skills_from_text(pdf_text))
                except Exception as exc:
                    raise HTTPException(status_code=400, detail=f"PDF parse error: {exc}") from exc

        if isinstance(skills_raw, str) and skills_raw.strip():
            try:
                parsed = json.loads(skills_raw)
                if isinstance(parsed, list):
                    user_skills.extend(str(x) for x in parsed)
            except json.JSONDecodeError:
                user_skills.extend(s.strip() for s in skills_raw.split(",") if s.strip())
    else:
        try:
            body = await request.json()
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Invalid JSON payload.") from exc
        if isinstance(body, dict):
            jd_text = str(body.get("jd_text") or "").strip()
            raw_list = body.get("user_skills") or body.get("skills") or []
            if isinstance(raw_list, list):
                user_skills.extend(str(x) for x in raw_list)

    if len(jd_text) < 10:
        raise HTTPException(status_code=400, detail="Job description text must be at least 10 characters.")

    return engine.battle_match(raw_user_skills=user_skills, jd_text=jd_text)


@app.get("/api/jobs/search")
def search_jobs(
    q: str = Query(""),
    domain: str = Query("All"),
    seniority: str = Query("All"),
    work_mode: str = Query("All"),
    skills: str = Query(""),
    rank_by_stack: bool = Query(False),
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=50),
) -> Dict[str, Any]:
    engine = _Registry.ensure_engine()
    user_skills = [s.strip() for s in skills.split(",") if s.strip()] if skills else []
    return engine.search_jobs(
        q=q,
        domain=domain,
        seniority=seniority,
        work_mode=work_mode,
        user_skills=user_skills,
        rank_by_stack=rank_by_stack,
        page=page,
        page_size=page_size,
    )


@app.get("/api/jobs/{job_id}")
def get_job_detail(job_id: int) -> Dict[str, Any]:
    detail = _Registry.ensure_engine().get_job_detail(job_id)
    if detail is None:
        raise HTTPException(status_code=404, detail=f"Job #{job_id} not found.")
    return detail


@app.get("/api/translate-stack")
def translate_stack(
    skill: str = Query(..., min_length=1),
    from_domain: str = Query(..., min_length=1),
    to_domain: str = Query(..., min_length=1),
) -> Dict[str, Any]:
    try:
        return _Registry.ensure_engine().translate_stack(skill=skill, from_domain=from_domain, to_domain=to_domain)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/decode-jd")
def decode_jd(payload: DecodeJdPayload) -> Dict[str, Any]:
    return _Registry.ensure_engine().decode_jd(text=payload.text, user_skills=payload.user_skills)


@app.get("/api/roles/compare")
def compare_roles(
    role_a: str = Query("AI / ML Engineer"),
    role_b: str = Query("Data Engineer & Analytics"),
) -> Dict[str, Any]:
    try:
        return _Registry.ensure_engine().compare_roles(role_a=role_a, role_b=role_b)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/roadmap/generate")
def generate_roadmap(payload: RoadmapPayload) -> Dict[str, Any]:
    return _Registry.ensure_engine().generate_phased_roadmap(
        raw_current_skills=payload.current_skills,
        raw_target_skills=payload.target_skills,
        target_role=payload.target_role,
    )


@lru_cache(maxsize=32)
def _cached_enriched_map(perplexity: float) -> Dict[str, Any]:
    engine = _Registry.ensure_engine()
    return compute_enriched_map_coordinates(engine.model, engine.stats, perplexity=perplexity)


@app.get("/api/map")
def get_enriched_map(perplexity: float = Query(15.0, ge=5.0, le=35.0)) -> Dict[str, Any]:
    _Registry.ensure_engine()
    return _cached_enriched_map(round(float(perplexity), 1))


# ---------------------------------------------------------------------------
# Quiet Methodology & Benchmark Endpoints
# ---------------------------------------------------------------------------
@app.get("/api/similar")
def get_similar(word: str = Query(..., min_length=1), topn: int = Query(10, ge=1, le=25)) -> Dict[str, Any]:
    cbow, sg = _Registry.ensure_models()
    normalized = _normalize_query_term(word)
    if normalized not in cbow.wv or normalized not in sg.wv:
        raise HTTPException(status_code=404, detail=f"Term '{word}' is not in vocabulary.")
    cbow_vec = cbow.wv[normalized]
    sg_vec = sg.wv[normalized]
    return {
        "query": word,
        "normalized_word": normalized,
        "domain": ALL_SKILL_TO_DOMAIN.get(normalized),
        "frequency": int(cbow.wv.get_vecattr(normalized, "count")),
        "topn": topn,
        "cbow": {
            "vector_norm": round(float(np.linalg.norm(cbow_vec)), 4),
            "vector_dim": int(cbow_vec.shape[0]),
            "vector": [round(float(x), 6) for x in cbow_vec],
            "neighbors": [{"word": n, "score": round(float(s), 4)} for n, s in cbow.wv.most_similar(normalized, topn=topn)],
        },
        "skipgram": {
            "vector_norm": round(float(np.linalg.norm(sg_vec)), 4),
            "vector_dim": int(sg_vec.shape[0]),
            "vector": [round(float(x), 6) for x in sg_vec],
            "neighbors": [{"word": n, "score": round(float(s), 4)} for n, s in sg.wv.most_similar(normalized, topn=topn)],
        },
        "notes": {
            "architecture": SCIENTIFIC_PRINCIPLES["shallow_architecture"],
            "orthogonality": SCIENTIFIC_PRINCIPLES["cosine_orthogonality"],
        },
    }


@app.get("/api/analogy")
def get_analogy(positive: str = Query(...), negative: str = Query(""), topn: int = Query(5, ge=1, le=15)) -> Dict[str, Any]:
    cbow, sg = _Registry.ensure_models()
    pos_terms = [_normalize_query_term(t) for t in positive.split(",") if t.strip()]
    neg_terms = [_normalize_query_term(t) for t in negative.split(",") if t.strip()]
    if not pos_terms:
        raise HTTPException(status_code=400, detail="At least one positive term is required.")
    missing = [t for t in (pos_terms + neg_terms) if t not in cbow.wv or t not in sg.wv]
    if missing:
        raise HTTPException(status_code=404, detail=f"Out-of-vocabulary term(s): {', '.join(missing)}")
    return {
        "positive": pos_terms,
        "negative": neg_terms,
        "expression": f"{' + '.join(pos_terms)}" + (f" - {' - '.join(neg_terms)}" if neg_terms else ""),
        "cbow": [{"word": w, "score": round(float(s), 4)} for w, s in cbow.wv.most_similar(positive=pos_terms, negative=neg_terms or None, topn=topn)],
        "skipgram": [{"word": w, "score": round(float(s), 4)} for w, s in sg.wv.most_similar(positive=pos_terms, negative=neg_terms or None, topn=topn)],
    }


@lru_cache(maxsize=64)
def _cached_tsne(model_name: str, perplexity: float) -> Dict[str, Any]:
    cbow, sg = _Registry.ensure_models()
    target_model = cbow if model_name == "cbow" else sg
    res = compute_tsne_coordinates(target_model, _Registry.curated_pairs, perplexity=perplexity)
    res["model"] = model_name
    return res


@app.get("/api/tsne")
def get_tsne(model: str = Query("cbow", pattern="^(cbow|skipgram)$"), perplexity: float = Query(15.0, ge=2.0, le=50.0)) -> Dict[str, Any]:
    _Registry.ensure_models()
    return _cached_tsne(model, round(float(perplexity), 1))


@app.get("/api/benchmarks")
def get_benchmarks() -> Dict[str, Any]:
    if not BENCHMARK_JSON_PATH.exists():
        raise HTTPException(status_code=404, detail="benchmark_data.json not found.")
    return json.loads(BENCHMARK_JSON_PATH.read_text(encoding="utf-8"))
