"""
Flagship Vector, SQLite, PMI & Role Archetype Indexer for SkillScope.

Builds production search & labor-market intelligence artifacts from the 20,000
English Tech Job Descriptions and the existing trained `outputs/models/skipgram.model`
(no model retraining):
  1. `outputs/index/jobs.db` — SQLite DB with seniority, work_mode, role_archetype, & skills
  2. `outputs/index/job_vectors.npy` — L2-normalized IDF-weighted (20000, 100) float32 matrix
  3. `outputs/index/skill_stats.json` — corpus counts, market share %, rarity tiers,
     seniority splits, Word2Vec Substitutes (cosine), Corpus Complements (NPMI),
     and Role Archetype profiles.
"""

import json
import math
import re
import sqlite3
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any, Dict, List, Tuple

import numpy as np
from datasets import load_dataset
from gensim.models import Word2Vec

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from src.config import (
    ALL_SKILL_TO_DOMAIN,
    DATA_CACHE_DIR,
    FALLBACK_HF_DATASET,
    INDEX_DIR,
    JOBS_DB_PATH,
    JOB_VECTORS_PATH,
    PRIMARY_HF_DATASET,
    ROLE_ARCHETYPES,
    SENIORITY_LEVELS,
    SKILL_STATS_PATH,
    SKIPGRAM_MODEL_PATH,
    WORK_MODES,
)
from src.data_loader import clean_and_tokenize

_LEAD_RE = re.compile(
    r"\b(lead|staff|principal|architect|head of|tech lead|team lead|director|vp|manager)\b",
    re.IGNORECASE,
)
_SENIOR_RE = re.compile(
    r"\b(senior|sr\.?|5\+\s*years|6\+\s*years|7\+\s*years|8\+\s*years|4\+\s*years)\b",
    re.IGNORECASE,
)
_JUNIOR_RE = re.compile(
    r"\b(junior|jr\.?|entry[\s\-]?level|intern|internship|trainee|graduate|0[\s\-]1\s*year)\b",
    re.IGNORECASE,
)

_HYBRID_RE = re.compile(
    r"\b(hybrid|partly remote|flexible office|days in office)\b",
    re.IGNORECASE,
)
_REMOTE_RE = re.compile(
    r"\b(remote|work from home|wfh|fully remote|100% remote|distributed team|anywhere)\b",
    re.IGNORECASE,
)


def _load_raw_job_records(max_docs: int = 20000) -> List[Dict[str, Any]]:
    try:
        print(f"[Indexer] Streaming {max_docs:,} raw job descriptions from {PRIMARY_HF_DATASET}...")
        ds = load_dataset(PRIMARY_HF_DATASET, split="train", streaming=True)
        records: List[Dict[str, Any]] = []
        for row in ds:
            title = str(row.get("Position") or row.get("position_title") or row.get("job_title") or "Software Engineer").strip()
            keyword = str(row.get("Primary Keyword") or "").strip()
            company = str(row.get("Company Name") or row.get("company_name") or "").strip()
            exp_years = str(row.get("Exp Years") or "").strip()
            body = str(row.get("Long Description") or row.get("job_description") or row.get("description") or "").strip()
            combined = " ".join(p for p in (title, keyword, body) if p).strip()
            tokens = clean_and_tokenize(combined)
            if len(tokens) >= 5:
                records.append(
                    {
                        "title": title[:160] or "Software Engineer",
                        "company": company[:120],
                        "keyword": keyword,
                        "exp_years": exp_years,
                        "full_text": body if body else combined,
                        "tokens": tokens,
                    }
                )
                if len(records) >= max_docs:
                    break
        if len(records) >= 1000:
            return records
        raise ValueError(f"Too few records ({len(records)})")
    except Exception as exc:
        print(f"[Indexer] HF stream unavailable ({exc}); checking tokenized cache / fallback...")
        cache_path = DATA_CACHE_DIR / "tokenized_corpus.json"
        if cache_path.exists():
            sentences = json.loads(cache_path.read_text(encoding="utf-8"))
            return [
                {
                    "title": f"Tech Role #{idx + 1}",
                    "company": "",
                    "keyword": "",
                    "exp_years": "",
                    "full_text": " ".join(toks),
                    "tokens": toks,
                }
                for idx, toks in enumerate(sentences[:max_docs])
            ]
        ds_fb = load_dataset(FALLBACK_HF_DATASET, split="train")
        records = []
        for row in ds_fb:
            title = str(row.get("position_title") or row.get("job_title") or "Tech Role").strip()
            body = str(row.get("job_description") or row.get("description") or "").strip()
            tokens = clean_and_tokenize(f"{title} {body}")
            if len(tokens) >= 5:
                records.append(
                    {
                        "title": title[:160],
                        "company": str(row.get("company_name") or ""),
                        "keyword": "",
                        "exp_years": "",
                        "full_text": body,
                        "tokens": tokens,
                    }
                )
                if len(records) >= max_docs:
                    break
        return records


def _classify_seniority(title: str, exp_years: str, full_text: str) -> str:
    head = f"{title} {exp_years}"
    if _LEAD_RE.search(head):
        return "Lead / Staff"
    if _SENIOR_RE.search(head):
        return "Senior"
    if _JUNIOR_RE.search(head):
        return "Junior / Entry"

    # Check experience years numeric hint (e.g. "5y", "1y")
    m = re.search(r"(\d+)\s*y", exp_years.lower())
    if m:
        yrs = int(m.group(1))
        if yrs >= 6:
            return "Lead / Staff"
        if yrs >= 4:
            return "Senior"
        if yrs <= 1:
            return "Junior / Entry"
        return "Mid-Level"

    body_head = full_text[:600]
    if _LEAD_RE.search(body_head):
        return "Lead / Staff"
    if _SENIOR_RE.search(body_head):
        return "Senior"
    if _JUNIOR_RE.search(body_head):
        return "Junior / Entry"
    return "Mid-Level"


def _classify_work_mode(title: str, full_text: str) -> str:
    combined = f"{title} {full_text[:1800]}"
    if _HYBRID_RE.search(combined):
        return "Hybrid"
    if _REMOTE_RE.search(combined):
        return "Remote"
    return "On-site / Unspecified"


def _classify_primary_domain(
    extracted_skills: List[str],
    keyword_hint: str,
    title: str,
) -> str:
    votes: Counter[str] = Counter()
    for s in extracted_skills:
        dom = ALL_SKILL_TO_DOMAIN.get(s)
        if dom:
            votes[dom] += 1
    if votes:
        return votes.most_common(1)[0][0]

    hint_text = f"{keyword_hint} {title}".lower()
    if any(k in hint_text for k in ("android", "ios", "mobile", "flutter", "swift", "kotlin")):
        return "Mobile"
    if any(k in hint_text for k in ("devops", "sre", "cloud", "aws", "azure", "sysadmin", "linux", "qa", "security")):
        return "DevOps / Cloud"
    if any(k in hint_text for k in ("data", "ml", "machine learning", "ai", "analytics")):
        return "AI / ML / Data"
    if any(k in hint_text for k in ("front", "react", "angular", "vue", "ui")):
        return "Frontend"
    if any(k in hint_text for k in ("sql", "database", "dba", "postgres", "mongo")):
        return "Databases"
    return "Backend"


def _classify_role_archetype(
    extracted_skills: List[str],
    keyword_hint: str,
    title: str,
) -> str:
    text = f"{title} {keyword_hint}".lower()
    skill_set = set(extracted_skills)

    # 1. Explicit QA / Security cues
    if any(k in text for k in ("qa", "quality assurance", "sdet", "test automation", "automation test", "security", "infosec", "pentest", "cyber", "appsec")):
        return "QA & Security"
    if len(skill_set & {"selenium", "cypress", "playwright", "appium", "jmeter", "webdriver", "owasp", "sonarqube"}) >= 2:
        return "QA & Security"

    # 2. Mobile
    if any(k in text for k in ("android", "ios", "mobile", "flutter", "react native", "swift", "kotlin developer")):
        return "Mobile Engineer"
    if len(skill_set & {"android", "ios", "swift", "kotlin", "flutter", "reactnative"}) >= 2:
        return "Mobile Engineer"

    # 3. AI / ML vs Data Engineering
    if any(k in text for k in ("machine learning", "ml engineer", "deep learning", "nlp", "computer vision", "ai engineer", "data scientist")):
        return "AI / ML Engineer"
    if any(k in text for k in ("data engineer", "data analyst", "analytics", "business intelligence", "bi ", "etl", "dwh", "big data")):
        return "Data Engineer & Analytics"
    if len(skill_set & {"pytorch", "tensorflow", "keras", "bert", "transformers", "xgboost", "catboost", "spacy", "opencv"}) >= 2:
        return "AI / ML Engineer"
    if len(skill_set & {"spark", "airflow", "dbt", "snowflake", "databricks", "tableau", "powerbi", "looker", "hadoop", "etl"}) >= 2:
        return "Data Engineer & Analytics"

    # 4. DevOps & Cloud
    if any(k in text for k in ("devops", "sre", "site reliability", "cloud engineer", "platform engineer", "sysadmin", "system administrator", "infrastructure")):
        return "DevOps & Cloud"
    if len(skill_set & {"kubernetes", "terraform", "ansible", "jenkins", "helm", "prometheus", "grafana", "argocd"}) >= 2:
        return "DevOps & Cloud"

    # 5. Full-Stack vs Frontend vs Backend
    if any(k in text for k in ("full stack", "fullstack", "full-stack")):
        return "Full-Stack Engineer"
    if any(k in text for k in ("frontend", "front-end", "front end", "react developer", "angular developer", "vue developer")):
        return "Frontend Engineer"

    fe_count = sum(1 for s in extracted_skills if ALL_SKILL_TO_DOMAIN.get(s) == "Frontend")
    be_count = sum(1 for s in extracted_skills if ALL_SKILL_TO_DOMAIN.get(s) == "Backend")
    if fe_count >= 2 and be_count >= 2:
        return "Full-Stack Engineer"
    if fe_count > be_count and fe_count >= 2:
        return "Frontend Engineer"
    return "Backend Engineer"


def _make_snippet(text: str, max_len: int = 230) -> str:
    cleaned = " ".join(text.replace("\r", " ").replace("\n", " ").split())
    for ch in ("**", "__", "##", "* "):
        cleaned = cleaned.replace(ch, "")
    if len(cleaned) <= max_len:
        return cleaned
    cut = cleaned[:max_len].rsplit(" ", 1)[0]
    return f"{cut}..."


def build_all_indexes() -> None:
    t_start = time.perf_counter()
    INDEX_DIR.mkdir(parents=True, exist_ok=True)

    print(f"[Indexer] Loading existing Skip-Gram model -> {SKIPGRAM_MODEL_PATH}")
    sg_model = Word2Vec.load(str(SKIPGRAM_MODEL_PATH))
    wv = sg_model.wv
    vec_dim = int(wv.vector_size)

    tracked_skills = sorted(s for s in ALL_SKILL_TO_DOMAIN if s in wv)
    tracked_set = set(tracked_skills)
    print(f"[Indexer] Tracked in-vocab tech skills: {len(tracked_skills)}")

    records = _load_raw_job_records(max_docs=20000)
    n_jobs = len(records)
    print(f"[Indexer] Loaded {n_jobs:,} job postings. Extracting metadata & PMI co-occurrences...")

    doc_freq: Counter[str] = Counter()
    skill_doc_freq: Counter[str] = Counter()
    co_occur: Dict[str, Counter[str]] = defaultdict(Counter)
    skill_seniority_counts: Dict[str, Counter[str]] = defaultdict(Counter)

    job_meta_list: List[Dict[str, Any]] = []
    for rec in records:
        toks = rec["tokens"]
        unique_in_vocab = {t for t in toks if t in wv}
        doc_freq.update(unique_in_vocab)

        found_skills = sorted(unique_in_vocab & tracked_set)
        seniority = _classify_seniority(rec["title"], rec["exp_years"], rec["full_text"])
        work_mode = _classify_work_mode(rec["title"], rec["full_text"])
        primary_domain = _classify_primary_domain(found_skills, rec["keyword"], rec["title"])
        role_archetype = _classify_role_archetype(found_skills, rec["keyword"], rec["title"])

        skill_doc_freq.update(found_skills)
        for s in found_skills:
            skill_seniority_counts[s][seniority] += 1

        for i, s1 in enumerate(found_skills):
            for s2 in found_skills[i + 1 :]:
                co_occur[s1][s2] += 1
                co_occur[s2][s1] += 1

        job_meta_list.append(
            {
                "skills": found_skills,
                "seniority": seniority,
                "work_mode": work_mode,
                "primary_domain": primary_domain,
                "role_archetype": role_archetype,
            }
        )

    # Smooth IDF
    idf_map: Dict[str, float] = {
        word: math.log((n_jobs + 1.0) / (doc_freq.get(word, 0) + 1.0)) + 1.0
        for word in wv.key_to_index
    }

    # Build L2-normalized IDF-weighted job vectors (N, 100) float32
    print("[Indexer] Computing L2-normalized IDF-weighted job vectors...")
    job_vectors = np.zeros((n_jobs, vec_dim), dtype=np.float32)
    for idx, rec in enumerate(records):
        acc = np.zeros(vec_dim, dtype=np.float64)
        total_w = 0.0
        for tok in rec["tokens"]:
            if tok in wv:
                weight = idf_map[tok] * (1.6 if tok in tracked_set else 1.0)
                acc += weight * wv[tok]
                total_w += weight
        if total_w > 0.0:
            acc /= total_w
            norm = float(np.linalg.norm(acc))
            if norm > 0.0:
                acc /= norm
        job_vectors[idx] = acc.astype(np.float32)

    np.save(str(JOB_VECTORS_PATH), job_vectors)
    print(f"[Indexer] Saved job vectors {job_vectors.shape} ({job_vectors.dtype}) -> {JOB_VECTORS_PATH}")

    # Persist SQLite jobs.db
    if JOBS_DB_PATH.exists():
        JOBS_DB_PATH.unlink()

    conn = sqlite3.connect(str(JOBS_DB_PATH))
    cur = conn.cursor()
    cur.executescript(
        """
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;

        CREATE TABLE jobs (
            id INTEGER PRIMARY KEY,
            title TEXT NOT NULL,
            company TEXT NOT NULL,
            snippet TEXT NOT NULL,
            full_text TEXT NOT NULL,
            extracted_skills TEXT NOT NULL,
            primary_domain TEXT NOT NULL,
            seniority TEXT NOT NULL,
            work_mode TEXT NOT NULL,
            role_archetype TEXT NOT NULL,
            token_count INTEGER NOT NULL
        );

        CREATE TABLE job_skills (
            job_id INTEGER NOT NULL,
            skill TEXT NOT NULL
        );
        """
    )

    job_rows: List[Tuple[Any, ...]] = []
    skill_link_rows: List[Tuple[int, str]] = []
    domain_counts: Counter[str] = Counter()
    seniority_counts: Counter[str] = Counter()
    work_mode_counts: Counter[str] = Counter()

    # Role archetype aggregation
    role_counts: Counter[str] = Counter()
    role_remote_counts: Counter[str] = Counter()
    role_seniority_counts: Dict[str, Counter[str]] = defaultdict(Counter)
    role_skill_counts: Dict[str, Counter[str]] = defaultdict(Counter)

    for idx, rec in enumerate(records):
        job_id = idx + 1
        meta = job_meta_list[idx]
        skills = meta["skills"]
        dom = meta["primary_domain"]
        sen = meta["seniority"]
        wm = meta["work_mode"]
        arch = meta["role_archetype"]

        domain_counts[dom] += 1
        seniority_counts[sen] += 1
        work_mode_counts[wm] += 1
        role_counts[arch] += 1
        if wm == "Remote":
            role_remote_counts[arch] += 1
        role_seniority_counts[arch][sen] += 1
        role_skill_counts[arch].update(skills)

        job_rows.append(
            (
                job_id,
                rec["title"],
                rec["company"],
                _make_snippet(rec["full_text"], max_len=230),
                rec["full_text"],
                json.dumps(skills),
                dom,
                sen,
                wm,
                arch,
                len(rec["tokens"]),
            )
        )
        for s in skills:
            skill_link_rows.append((job_id, s))

    cur.executemany(
        "INSERT INTO jobs (id, title, company, snippet, full_text, extracted_skills, primary_domain, seniority, work_mode, role_archetype, token_count) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        job_rows,
    )
    cur.executemany("INSERT INTO job_skills (job_id, skill) VALUES (?, ?)", skill_link_rows)
    cur.executescript(
        """
        CREATE INDEX idx_jobs_domain ON jobs(primary_domain);
        CREATE INDEX idx_jobs_seniority ON jobs(seniority);
        CREATE INDEX idx_jobs_work_mode ON jobs(work_mode);
        CREATE INDEX idx_jobs_archetype ON jobs(role_archetype);
        CREATE INDEX idx_job_skills_skill ON job_skills(skill);
        CREATE INDEX idx_job_skills_job_id ON job_skills(job_id);
        """
    )
    conn.commit()
    conn.close()
    print(f"[Indexer] Saved SQLite database ({n_jobs:,} jobs) -> {JOBS_DB_PATH}")

    # Precompute normalized unit vectors for tracked skills to compute Substitutes (Cosine)
    unit_vecs: Dict[str, np.ndarray] = {}
    for s in tracked_skills:
        v = wv[s].astype(np.float64)
        n = float(np.linalg.norm(v))
        unit_vecs[s] = v / n if n > 0 else v

    # Compute Substitutes (Skip-Gram Cosine) & Complements (NPMI) per skill
    print("[Indexer] Computing Word2Vec Substitutes (Cosine) & Corpus Complements (NPMI)...")
    skills_payload: Dict[str, Any] = {}
    for skill in tracked_skills:
        job_count = int(skill_doc_freq.get(skill, 0))
        token_count = int(wv.get_vecattr(skill, "count"))
        share_pct = round((job_count / max(n_jobs, 1)) * 100.0, 2)

        if share_pct >= 8.0:
            tier = "Core"
        elif share_pct >= 2.0:
            tier = "Specialized"
        else:
            tier = "High-Leverage Niche"

        # Top-6 Substitutes via Skip-Gram cosine similarity
        vec_a = unit_vecs[skill]
        sub_cands = []
        for other in tracked_skills:
            if other == skill:
                continue
            cos = float(np.dot(vec_a, unit_vecs[other]))
            if cos > 0.25:
                sub_cands.append(
                    {
                        "skill": other,
                        "domain": ALL_SKILL_TO_DOMAIN[other],
                        "cosine": round(cos, 3),
                        "market_share_pct": round((skill_doc_freq.get(other, 0) / max(n_jobs, 1)) * 100.0, 2),
                    }
                )
        sub_cands.sort(key=lambda x: x["cosine"], reverse=True)
        substitutes = sub_cands[:6]
        substitute_names = {s["skill"] for s in substitutes[:3]}

        # Top-6 Complements via Normalized PMI across 20,000 postings
        p_x = max(job_count, 1) / max(n_jobs, 1)
        comp_cands = []
        for other, co_cnt in co_occur[skill].items():
            if co_cnt < 5 or other == skill:
                continue
            other_cnt = skill_doc_freq.get(other, 0)
            if other_cnt < 5:
                continue
            p_y = other_cnt / max(n_jobs, 1)
            p_xy = co_cnt / max(n_jobs, 1)
            if p_xy <= 0 or p_x * p_y <= 0:
                continue
            pmi = math.log(p_xy / (p_x * p_y))
            denom = -math.log(p_xy)
            npmi = pmi / denom if denom > 0 else 0.0
            if npmi <= 0:
                continue
            # Rank by NPMI weighted by log support so stable real pairings rise to top
            score = npmi * math.log1p(co_cnt)
            # Slight deprioritization if already top direct substitute so complements highlight paired ecosystem tools
            if other in substitute_names and ALL_SKILL_TO_DOMAIN[other] == ALL_SKILL_TO_DOMAIN[skill]:
                score *= 0.8
            comp_cands.append(
                {
                    "skill": other,
                    "domain": ALL_SKILL_TO_DOMAIN[other],
                    "npmi": round(npmi, 3),
                    "pmi": round(pmi, 3),
                    "co_occurrences": int(co_cnt),
                    "score": score,
                }
            )
        comp_cands.sort(key=lambda x: x["score"], reverse=True)
        complements = [
            {k: v for k, v in item.items() if k != "score"}
            for item in comp_cands[:6]
        ]

        top_co = [
            {"skill": other, "co_occurrences": int(cnt)}
            for other, cnt in co_occur[skill].most_common(8)
        ]

        sen_total = max(job_count, 1)
        sen_breakdown = [
            {
                "level": lvl,
                "count": int(skill_seniority_counts[skill].get(lvl, 0)),
                "pct": round((skill_seniority_counts[skill].get(lvl, 0) / sen_total) * 100.0, 1),
            }
            for lvl in SENIORITY_LEVELS
        ]

        skills_payload[skill] = {
            "skill": skill,
            "domain": ALL_SKILL_TO_DOMAIN[skill],
            "job_count": job_count,
            "corpus_count": token_count,
            "market_share_pct": share_pct,
            "rarity_tier": tier,
            "idf": round(float(idf_map[skill]), 4),
            "seniority_breakdown": sen_breakdown,
            "substitutes": substitutes,
            "complements": complements,
            "co_occurring_skills": top_co,
        }

    # Build Role Archetype Profiles
    role_profiles: Dict[str, Any] = {}
    for arch in ROLE_ARCHETYPES:
        cnt = int(role_counts.get(arch, 0))
        remote_cnt = int(role_remote_counts.get(arch, 0))
        remote_pct = round((remote_cnt / max(cnt, 1)) * 100.0, 1)
        sen_dist = [
            {
                "level": lvl,
                "count": int(role_seniority_counts[arch].get(lvl, 0)),
                "pct": round((role_seniority_counts[arch].get(lvl, 0) / max(cnt, 1)) * 100.0, 1),
            }
            for lvl in SENIORITY_LEVELS
        ]
        top_skills = [
            {
                "skill": s,
                "count": int(scnt),
                "share_pct": round((scnt / max(cnt, 1)) * 100.0, 1),
                "domain": ALL_SKILL_TO_DOMAIN.get(s, "Backend"),
            }
            for s, scnt in role_skill_counts[arch].most_common(20)
        ]
        role_profiles[arch] = {
            "role": arch,
            "job_count": cnt,
            "market_share_pct": round((cnt / max(n_jobs, 1)) * 100.0, 2),
            "remote_pct": remote_pct,
            "seniority_distribution": sen_dist,
            "top_skills": top_skills,
        }

    domain_distribution = [
        {
            "domain": dom,
            "job_count": int(cnt),
            "share_pct": round((cnt / max(n_jobs, 1)) * 100.0, 2),
        }
        for dom, cnt in domain_counts.most_common()
    ]

    stats_output = {
        "total_jobs": n_jobs,
        "vector_dim": vec_dim,
        "tracked_skills_count": len(tracked_skills),
        "domain_distribution": domain_distribution,
        "seniority_distribution": [
            {"level": lvl, "count": int(seniority_counts.get(lvl, 0))}
            for lvl in SENIORITY_LEVELS
        ],
        "work_mode_distribution": [
            {"mode": wm, "count": int(work_mode_counts.get(wm, 0))}
            for wm in WORK_MODES
        ],
        "role_archetypes": role_profiles,
        "token_idf": {w: round(v, 4) for w, v in idf_map.items()},
        "skills": skills_payload,
    }
    SKILL_STATS_PATH.write_text(json.dumps(stats_output, indent=2), encoding="utf-8")
    elapsed = time.perf_counter() - t_start
    print(f"[Indexer] Saved enriched skill stats ({len(tracked_skills)} skills, {len(role_profiles)} archetypes) -> {SKILL_STATS_PATH} in {elapsed:.2f}s")


if __name__ == "__main__":
    build_all_indexes()
