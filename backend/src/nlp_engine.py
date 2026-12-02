"""
SkillScope Production NLP Engine (Flagship Edition).

Powered by the pre-trained Skip-Gram embedding space (W in R^{V x 100}),
the 20,000-job L2-normalized IDF-weighted vector matrix (`job_vectors.npy`),
the SQLite job store (`jobs.db`), and precomputed PMI + Cosine skill stats (`skill_stats.json`).
"""

import io
import json
import math
import re
import sqlite3
from typing import Any, Dict, List, Optional

import numpy as np
from gensim.models import Word2Vec
from pypdf import PdfReader

from src.config import (
    ALL_SKILL_TO_DOMAIN,
    JOBS_DB_PATH,
    JOB_VECTORS_PATH,
    SKILL_STATS_PATH,
    SKIPGRAM_MODEL_PATH,
    TECH_NORMALIZATION_MAP,
    TECH_SKILL_DOMAINS,
)
from src.data_loader import clean_and_tokenize


class SkillScopeEngine:
    """Applied NLP intelligence engine for job matching, CV battle mode, PMI/Cosine graphs, roles, & roadmaps."""

    def __init__(self) -> None:
        self.model: Word2Vec = Word2Vec.load(str(SKIPGRAM_MODEL_PATH))
        self.wv = self.model.wv
        self.job_vectors: np.ndarray = np.load(str(JOB_VECTORS_PATH))
        self.stats: Dict[str, Any] = json.loads(SKILL_STATS_PATH.read_text(encoding="utf-8"))
        self.skills_meta: Dict[str, Dict[str, Any]] = self.stats["skills"]
        self.token_idf: Dict[str, float] = self.stats["token_idf"]
        self.role_archetypes: Dict[str, Dict[str, Any]] = self.stats.get("role_archetypes", {})
        self.total_jobs: int = int(self.stats["total_jobs"])
        self.tracked_set = set(self.skills_meta.keys())

        # Unit vectors for fast cosine comparisons across tracked skills
        self.unit_vecs: Dict[str, np.ndarray] = {}
        for s in self.tracked_set:
            v = self.wv[s].astype(np.float64)
            n = float(np.linalg.norm(v))
            self.unit_vecs[s] = v / n if n > 0 else v

        # Precompute normalized domain centroids
        self.domain_centroids: Dict[str, np.ndarray] = {}
        for domain, core_skills in TECH_SKILL_DOMAINS.items():
            vecs = [self.wv[s] for s in core_skills if s in self.wv]
            if vecs:
                centroid = np.mean(vecs, axis=0).astype(np.float64)
                norm = float(np.linalg.norm(centroid))
                if norm > 0:
                    centroid /= norm
                self.domain_centroids[domain] = centroid

    def _get_conn(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(JOBS_DB_PATH))
        conn.row_factory = sqlite3.Row
        return conn

    def normalize_skill_list(self, raw_skills: List[str]) -> List[str]:
        seen = set()
        normalized: List[str] = []
        for raw in raw_skills:
            cleaned = raw.strip().lower()
            mapped = TECH_NORMALIZATION_MAP.get(cleaned, cleaned)
            if mapped in self.wv and mapped not in seen:
                normalized.append(mapped)
                seen.add(mapped)
        return normalized

    def extract_skills_from_text(self, text: str) -> List[str]:
        tokens = clean_and_tokenize(text)
        counts: Dict[str, int] = {}
        order: List[str] = []
        for tok in tokens:
            if tok in self.tracked_set:
                if tok not in counts:
                    order.append(tok)
                    counts[tok] = 0
                counts[tok] += 1
        order.sort(key=lambda s: -counts[s])
        return order

    def extract_text_from_pdf(self, pdf_bytes: bytes) -> str:
        reader = PdfReader(io.BytesIO(pdf_bytes))
        pages = [page.extract_text() or "" for page in reader.pages]
        return "\n".join(pages).strip()

    def build_query_vector(self, tokens: List[str]) -> Optional[np.ndarray]:
        if not tokens:
            return None
        acc = np.zeros(self.wv.vector_size, dtype=np.float64)
        total_w = 0.0
        for tok in tokens:
            if tok in self.wv:
                w = float(self.token_idf.get(tok, 1.5))
                if tok in self.tracked_set:
                    w *= 1.6
                acc += w * self.wv[tok]
                total_w += w
        if total_w == 0.0:
            return None
        acc /= total_w
        norm = float(np.linalg.norm(acc))
        if norm > 0.0:
            acc /= norm
        return acc.astype(np.float32)

    @staticmethod
    def _calibrate_match_pct(
        cosine_sim: float,
        matched_count: int,
        job_skill_count: int,
        user_skill_count: int,
    ) -> float:
        sem_score = max(0.0, min(1.0, (cosine_sim - 0.15) / 0.75))
        job_cov = matched_count / job_skill_count if job_skill_count > 0 else sem_score
        user_cov = (
            matched_count / min(user_skill_count, max(job_skill_count, 1))
            if user_skill_count > 0
            else sem_score
        )
        blended = 0.45 * sem_score + 0.35 * job_cov + 0.20 * min(1.0, user_cov)
        return round(min(99.0, max(5.0, blended * 100.0)), 1)

    def _fetch_jobs_by_ids(self, job_ids: List[int]) -> Dict[int, Dict[str, Any]]:
        if not job_ids:
            return {}
        placeholders = ",".join("?" for _ in job_ids)
        conn = self._get_conn()
        try:
            rows = conn.execute(
                f"SELECT id, title, company, snippet, primary_domain, seniority, work_mode, role_archetype, extracted_skills, token_count "
                f"FROM jobs WHERE id IN ({placeholders})",
                job_ids,
            ).fetchall()
            return {
                int(r["id"]): {
                    "id": int(r["id"]),
                    "title": r["title"],
                    "company": r["company"],
                    "snippet": r["snippet"],
                    "primary_domain": r["primary_domain"],
                    "seniority": r["seniority"],
                    "work_mode": r["work_mode"],
                    "role_archetype": r["role_archetype"],
                    "extracted_skills": json.loads(r["extracted_skills"]),
                    "token_count": int(r["token_count"]),
                }
                for r in rows
            }
        finally:
            conn.close()

    # -----------------------------------------------------------------------
    # 1. Skill Intelligence Card (Substitutes via Cosine vs Complements via PMI)
    # -----------------------------------------------------------------------
    def get_skill_intelligence(self, raw_skill: str) -> Optional[Dict[str, Any]]:
        cleaned = raw_skill.strip().lower()
        norm = TECH_NORMALIZATION_MAP.get(cleaned, cleaned)
        meta = self.skills_meta.get(norm)
        if not meta:
            return None

        substitutes = meta.get("substitutes", [])
        complements = meta.get("complements", [])

        # Build clean graph nodes & edges for Synergy Network rendering
        nodes: Dict[str, Dict[str, Any]] = {
            norm: {
                "id": norm,
                "domain": meta["domain"],
                "role": "center",
                "market_share_pct": meta["market_share_pct"],
                "job_count": meta["job_count"],
            }
        }
        edges: List[Dict[str, Any]] = []

        for sub in substitutes[:6]:
            s_name = sub["skill"]
            if s_name not in nodes:
                s_meta = self.skills_meta.get(s_name, {})
                nodes[s_name] = {
                    "id": s_name,
                    "domain": sub["domain"],
                    "role": "substitute",
                    "market_share_pct": s_meta.get("market_share_pct", sub.get("market_share_pct", 0.0)),
                    "job_count": s_meta.get("job_count", 0),
                }
            edges.append(
                {
                    "source": norm,
                    "target": s_name,
                    "type": "substitute",
                    "weight": sub["cosine"],
                    "label": f"cos {sub['cosine']:.2f}",
                }
            )

        for comp in complements[:6]:
            c_name = comp["skill"]
            if c_name not in nodes:
                c_meta = self.skills_meta.get(c_name, {})
                nodes[c_name] = {
                    "id": c_name,
                    "domain": comp["domain"],
                    "role": "complement",
                    "market_share_pct": c_meta.get("market_share_pct", 0.0),
                    "job_count": c_meta.get("job_count", 0),
                }
            edges.append(
                {
                    "source": norm,
                    "target": c_name,
                    "type": "complement",
                    "weight": comp["npmi"],
                    "label": f"NPMI {comp['npmi']:.2f}",
                }
            )

        return {
            **meta,
            "network": {
                "center": norm,
                "nodes": list(nodes.values()),
                "edges": edges,
            },
        }

    # -----------------------------------------------------------------------
    # 2. CV & Skill-Gap Analyzer
    # -----------------------------------------------------------------------
    def analyze_cv_skills(self, raw_skills: List[str]) -> Dict[str, Any]:
        user_skills = self.normalize_skill_list(raw_skills)
        user_set = set(user_skills)

        if not user_skills:
            return {
                "extracted_skills": [],
                "domain_fit": [
                    {"domain": d, "score_pct": 0.0, "matched_count": 0}
                    for d in TECH_SKILL_DOMAINS
                ],
                "top_jobs": [],
                "high_impact_missing_skills": [],
            }

        query_vec = self.build_query_vector(user_skills)
        assert query_vec is not None

        domain_fit = []
        for domain in TECH_SKILL_DOMAINS:
            centroid = self.domain_centroids.get(domain)
            cos = float(np.dot(query_vec, centroid)) if centroid is not None else 0.0
            dom_count = sum(1 for s in user_skills if ALL_SKILL_TO_DOMAIN.get(s) == domain)
            raw_pct = max(0.0, min(1.0, (cos - 0.15) / 0.70)) * 70.0 + min(30.0, dom_count * 7.5)
            domain_fit.append(
                {
                    "domain": domain,
                    "score_pct": round(min(98.0, raw_pct), 1),
                    "matched_count": dom_count,
                }
            )
        domain_fit.sort(key=lambda x: x["score_pct"], reverse=True)

        sims = self.job_vectors @ query_vec
        top_candidate_indices = np.argpartition(sims, -250)[-250:]
        top_candidate_indices = top_candidate_indices[np.argsort(sims[top_candidate_indices])[::-1]]
        candidate_ids = [int(i) + 1 for i in top_candidate_indices]
        jobs_map = self._fetch_jobs_by_ids(candidate_ids)

        scored_jobs = []
        missing_counter: Dict[str, int] = {}
        for idx in top_candidate_indices:
            jid = int(idx) + 1
            job = jobs_map.get(jid)
            if not job:
                continue
            job_skills = job["extracted_skills"]
            matched = [s for s in job_skills if s in user_set]
            missing = [s for s in job_skills if s not in user_set]
            match_pct = self._calibrate_match_pct(
                float(sims[idx]), len(matched), len(job_skills), len(user_skills)
            )
            for ms in missing:
                missing_counter[ms] = missing_counter.get(ms, 0) + 1
            scored_jobs.append(
                {
                    "id": jid,
                    "title": job["title"],
                    "company": job["company"],
                    "snippet": job["snippet"],
                    "primary_domain": job["primary_domain"],
                    "seniority": job["seniority"],
                    "work_mode": job["work_mode"],
                    "role_archetype": job["role_archetype"],
                    "match_score": match_pct,
                    "matched_skills": matched,
                    "missing_skills": missing,
                }
            )

        scored_jobs.sort(key=lambda x: (x["match_score"], len(x["matched_skills"])), reverse=True)

        candidate_missing = []
        for skill, meta in self.skills_meta.items():
            if skill in user_set or skill not in self.unit_vecs:
                continue
            sim_to_stack = float(np.dot(self.unit_vecs[skill], query_vec))
            local_gap_freq = missing_counter.get(skill, 0)
            unlocked_jobs = int(meta["job_count"])
            impact_score = (
                0.50 * max(0.0, sim_to_stack)
                + 0.30 * min(1.0, local_gap_freq / 60.0)
                + 0.20 * min(1.0, unlocked_jobs / 4000.0)
            )
            candidate_missing.append(
                {
                    "skill": skill,
                    "domain": meta["domain"],
                    "unlocked_jobs": unlocked_jobs,
                    "relevant_gap_hits": local_gap_freq,
                    "market_share_pct": meta["market_share_pct"],
                    "rarity_tier": meta["rarity_tier"],
                    "similarity_to_stack": round(max(0.0, sim_to_stack), 3),
                    "impact_score": round(impact_score, 4),
                }
            )

        candidate_missing.sort(key=lambda x: x["impact_score"], reverse=True)

        return {
            "extracted_skills": [
                {
                    "skill": s,
                    "domain": self.skills_meta[s]["domain"] if s in self.skills_meta else ALL_SKILL_TO_DOMAIN.get(s, "Backend"),
                    "market_share_pct": self.skills_meta[s]["market_share_pct"] if s in self.skills_meta else 0.0,
                }
                for s in user_skills
            ],
            "domain_fit": domain_fit,
            "top_jobs": scored_jobs[:10],
            "high_impact_missing_skills": candidate_missing[:8],
        }

    # -----------------------------------------------------------------------
    # 3. Head-to-Head CV vs. JD Battle Mode (Exact + Semantic Partial Credit + ATS Bullets)
    # -----------------------------------------------------------------------
    @staticmethod
    def _build_ats_bullet(skill: str, domain: str) -> str:
        s_title = skill.upper() if len(skill) <= 3 else skill.capitalize()
        templates = {
            "Frontend": f"Engineered responsive, accessible UI workflows using {s_title}, optimizing client-side state management and Core Web Vitals performance.",
            "Backend": f"Designed and scaled resilient backend services and APIs with {s_title}, improving request throughput, latency, and automated test coverage.",
            "AI / ML / Data": f"Built and evaluated production data/ML pipelines leveraging {s_title}, automating feature engineering, model validation, and reproducible experimentation.",
            "DevOps / Cloud": f"Automated cloud infrastructure provisioning and CI/CD deployment workflows using {s_title}, reducing release friction and strengthening reliability.",
            "Databases": f"Architected high-throughput data schemas, indexing strategies, and query optimization using {s_title} to support low-latency production workloads.",
            "Mobile": f"Developed cross-device mobile features using {s_title}, improving app startup latency, offline resilience, and crash-free session rates.",
        }
        return templates.get(domain, templates["Backend"])

    def battle_match(
        self,
        raw_user_skills: List[str],
        jd_text: str,
    ) -> Dict[str, Any]:
        user_skills = self.normalize_skill_list(raw_user_skills)
        user_set = set(user_skills)
        decoded = self.decode_jd(jd_text, user_skills)

        all_jd_skills = [
            {**item, "is_core": True} for item in decoded["core_skills"]
        ] + [
            {**item, "is_core": False} for item in decoded["bonus_skills"]
        ]

        if not all_jd_skills:
            return {
                "overall_readiness_score": 0.0,
                "user_skills": user_skills,
                "total_jd_skills": 0,
                "exact_matches": [],
                "semantic_partial_matches": [],
                "critical_gaps": [],
            }

        # Weight Core skills 1.5x vs Bonus skills 1.0x
        total_weight = sum(1.5 if s["is_core"] else 1.0 for s in all_jd_skills)
        exact_matches = []
        semantic_partial_matches = []
        critical_gaps = []
        earned_weight = 0.0

        for item in all_jd_skills:
            jd_skill = item["skill"]
            w = 1.5 if item["is_core"] else 1.0

            if jd_skill in user_set:
                earned_weight += w
                exact_matches.append(
                    {
                        "skill": jd_skill,
                        "domain": item["domain"],
                        "is_core": item["is_core"],
                        "market_share_pct": item["market_share_pct"],
                        "rarity_tier": item["rarity_tier"],
                        "weight": w,
                    }
                )
                continue

            # Check for strong Word2Vec substitute (cosine >= 0.72) in user's stack
            best_sub = None
            best_cos = 0.0
            if jd_skill in self.unit_vecs:
                jd_vec = self.unit_vecs[jd_skill]
                for u_skill in user_skills:
                    if u_skill in self.unit_vecs:
                        cos = float(np.dot(jd_vec, self.unit_vecs[u_skill]))
                        if cos > best_cos:
                            best_cos = cos
                            best_sub = u_skill

            if best_sub is not None and best_cos >= 0.72:
                credit_ratio = 0.65 * best_cos
                earned_weight += w * credit_ratio
                credit_pct = round(best_cos * 100.0, 1)
                boost_if_learned = round(((w * (1.0 - credit_ratio)) / max(total_weight, 1e-6)) * 100.0, 1)
                semantic_partial_matches.append(
                    {
                        "jd_skill": jd_skill,
                        "matched_user_skill": best_sub,
                        "domain": item["domain"],
                        "is_core": item["is_core"],
                        "cosine_similarity": round(best_cos, 3),
                        "credit_pct": credit_pct,
                        "boost_if_exact_pct": boost_if_learned,
                        "explanation": (
                            f"Your {best_sub} experience provides ~{credit_pct:.0f}% semantic substitute coverage "
                            f"for {jd_skill} (Skip-Gram cosine = {best_cos:.3f})."
                        ),
                    }
                )
            else:
                boost_pct = round((w / max(total_weight, 1e-6)) * 100.0, 1)
                critical_gaps.append(
                    {
                        "skill": jd_skill,
                        "domain": item["domain"],
                        "is_core": item["is_core"],
                        "market_share_pct": item["market_share_pct"],
                        "unlocked_jobs": item["job_count"],
                        "rarity_tier": item["rarity_tier"],
                        "score_boost_pct": boost_pct,
                        "ats_bullet": self._build_ats_bullet(jd_skill, item["domain"]),
                    }
                )

        # Blend exact + semantic substitute credit with overall IDF vector similarity
        coverage_score = earned_weight / max(total_weight, 1e-6)
        jd_tokens = clean_and_tokenize(jd_text)
        jd_vec_full = self.build_query_vector(jd_tokens)
        user_vec = self.build_query_vector(user_skills)
        sem_global = (
            float(np.dot(user_vec, jd_vec_full))
            if (user_vec is not None and jd_vec_full is not None)
            else 0.0
        )
        sem_norm = max(0.0, min(1.0, (sem_global - 0.15) / 0.70))
        readiness = round(min(99.0, max(0.0, (0.82 * coverage_score + 0.18 * sem_norm) * 100.0)), 1)

        critical_gaps.sort(key=lambda x: (x["is_core"], x["score_boost_pct"], x["market_share_pct"]), reverse=True)

        return {
            "overall_readiness_score": readiness,
            "user_skills": user_skills,
            "total_jd_skills": len(all_jd_skills),
            "exact_matches": exact_matches,
            "semantic_partial_matches": semantic_partial_matches,
            "critical_gaps": critical_gaps,
        }

    # -----------------------------------------------------------------------
    # 4. Upgradeable 20k Job Search (with Seniority & Work Mode filters)
    # -----------------------------------------------------------------------
    def search_jobs(
        self,
        q: str = "",
        domain: str = "All",
        seniority: str = "All",
        work_mode: str = "All",
        user_skills: Optional[List[str]] = None,
        rank_by_stack: bool = False,
        page: int = 1,
        page_size: int = 12,
    ) -> Dict[str, Any]:
        normalized_user = self.normalize_skill_list(user_skills or [])
        user_set = set(normalized_user)
        q_tokens = clean_and_tokenize(q)

        rank_tokens: List[str] = []
        if q_tokens:
            rank_tokens.extend(q_tokens)
        if rank_by_stack and normalized_user:
            rank_tokens.extend(normalized_user)

        query_vec = self.build_query_vector(rank_tokens) if rank_tokens else None

        conn = self._get_conn()
        try:
            where_clauses = []
            params: List[Any] = []
            if domain and domain != "All":
                where_clauses.append("primary_domain = ?")
                params.append(domain)
            if seniority and seniority != "All":
                where_clauses.append("seniority = ?")
                params.append(seniority)
            if work_mode and work_mode != "All":
                where_clauses.append("work_mode = ?")
                params.append(work_mode)

            where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""
            rows = conn.execute(
                f"SELECT id, title, company, snippet, primary_domain, seniority, work_mode, role_archetype, extracted_skills "
                f"FROM jobs {where_sql}",
                params,
            ).fetchall()
        finally:
            conn.close()

        if not rows:
            return {"total": 0, "page": page, "page_size": page_size, "jobs": []}

        q_lower = q.strip().lower()
        q_skill_tokens = set(t for t in q_tokens if t in self.tracked_set)

        if query_vec is not None:
            sims = self.job_vectors @ query_vec
            scored = []
            for r in rows:
                jid = int(r["id"])
                base_sim = float(sims[jid - 1])
                title_lower = r["title"].lower()
                kw_boost = 0.20 if (q_lower and q_lower in title_lower) else 0.0
                skills_list = json.loads(r["extracted_skills"])
                if q_skill_tokens:
                    overlap = len(q_skill_tokens & set(skills_list))
                    kw_boost += 0.10 * (overlap / len(q_skill_tokens))
                scored.append((base_sim + kw_boost, base_sim, r, skills_list))
            scored.sort(key=lambda x: x[0], reverse=True)
        else:
            scored = [(0.0, 0.0, r, json.loads(r["extracted_skills"])) for r in rows]

        total = len(scored)
        start = max(0, (page - 1) * page_size)
        page_items = scored[start : start + page_size]

        user_vec = self.build_query_vector(normalized_user) if normalized_user else None
        user_sims = (self.job_vectors @ user_vec) if user_vec is not None else None

        jobs_out = []
        for _, base_sim, r, skills_list in page_items:
            jid = int(r["id"])
            matched = [s for s in skills_list if s in user_set] if user_set else []
            missing = [s for s in skills_list if s not in user_set] if user_set else skills_list
            if user_vec is not None and user_sims is not None:
                match_pct = self._calibrate_match_pct(
                    float(user_sims[jid - 1]), len(matched), len(skills_list), len(normalized_user)
                )
            elif query_vec is not None:
                match_pct = round(min(99.0, max(10.0, ((base_sim - 0.1) / 0.75) * 100.0)), 1)
            else:
                match_pct = None

            jobs_out.append(
                {
                    "id": jid,
                    "title": r["title"],
                    "company": r["company"],
                    "snippet": r["snippet"],
                    "primary_domain": r["primary_domain"],
                    "seniority": r["seniority"],
                    "work_mode": r["work_mode"],
                    "role_archetype": r["role_archetype"],
                    "extracted_skills": skills_list,
                    "match_score": match_pct,
                    "matched_skills": matched,
                    "missing_skills": missing,
                }
            )

        return {"total": total, "page": page, "page_size": page_size, "jobs": jobs_out}

    def get_job_detail(self, job_id: int) -> Optional[Dict[str, Any]]:
        conn = self._get_conn()
        try:
            row = conn.execute(
                "SELECT id, title, company, snippet, full_text, extracted_skills, primary_domain, seniority, work_mode, role_archetype, token_count "
                "FROM jobs WHERE id = ?",
                (job_id,),
            ).fetchone()
            if not row:
                return None
            skills_list = json.loads(row["extracted_skills"])
        finally:
            conn.close()

        idx = job_id - 1
        similar_jobs = []
        if 0 <= idx < len(self.job_vectors):
            target_vec = self.job_vectors[idx]
            sims = self.job_vectors @ target_vec
            top_indices = np.argpartition(sims, -8)[-8:]
            top_indices = top_indices[np.argsort(sims[top_indices])[::-1]]
            cand_ids = [int(i) + 1 for i in top_indices if int(i) + 1 != job_id][:5]
            sim_map = self._fetch_jobs_by_ids(cand_ids)
            for cid in cand_ids:
                if cid in sim_map:
                    item = sim_map[cid]
                    item["similarity_pct"] = round(float(sims[cid - 1]) * 100.0, 1)
                    similar_jobs.append(item)

        enriched_skills = [
            {
                "skill": s,
                "domain": self.skills_meta[s]["domain"] if s in self.skills_meta else ALL_SKILL_TO_DOMAIN.get(s, "Backend"),
                "market_share_pct": self.skills_meta[s]["market_share_pct"] if s in self.skills_meta else 0.0,
                "rarity_tier": self.skills_meta[s]["rarity_tier"] if s in self.skills_meta else "Specialized",
            }
            for s in skills_list
        ]

        return {
            "id": int(row["id"]),
            "title": row["title"],
            "company": row["company"],
            "snippet": row["snippet"],
            "full_text": row["full_text"],
            "primary_domain": row["primary_domain"],
            "seniority": row["seniority"],
            "work_mode": row["work_mode"],
            "role_archetype": row["role_archetype"],
            "token_count": int(row["token_count"]),
            "extracted_skills": skills_list,
            "enriched_skills": enriched_skills,
            "similar_jobs": similar_jobs,
        }

    # -----------------------------------------------------------------------
    # 5. Stack Translator & JD Decoder
    # -----------------------------------------------------------------------
    def translate_stack(self, skill: str, from_domain: str, to_domain: str) -> Dict[str, Any]:
        cleaned = skill.strip().lower()
        norm_skill = TECH_NORMALIZATION_MAP.get(cleaned, cleaned)
        if norm_skill not in self.wv:
            raise ValueError(f"Skill '{skill}' is not in the vocabulary.")

        from_centroid = self.domain_centroids.get(from_domain)
        to_centroid = self.domain_centroids.get(to_domain)
        if from_centroid is None or to_centroid is None:
            raise ValueError(f"Invalid domain pair: {from_domain} -> {to_domain}")

        v_skill = self.wv[norm_skill].astype(np.float64)
        v_skill_norm = v_skill / max(float(np.linalg.norm(v_skill)), 1e-9)

        translated = v_skill_norm - 0.75 * from_centroid + 0.85 * to_centroid
        t_norm = float(np.linalg.norm(translated))
        if t_norm > 0:
            translated /= t_norm

        target_candidates = [
            s
            for s, meta in self.skills_meta.items()
            if meta["domain"] == to_domain and s != norm_skill and s in self.unit_vecs
        ]
        equivalents = []
        for cand in target_candidates:
            sim = float(np.dot(translated, self.unit_vecs[cand]))
            meta = self.skills_meta[cand]
            equivalents.append(
                {
                    "skill": cand,
                    "domain": to_domain,
                    "similarity_score": round(max(0.0, sim), 3),
                    "match_pct": round(max(0.0, min(99.0, ((sim + 0.1) / 0.95) * 100.0)), 1),
                    "market_share_pct": meta["market_share_pct"],
                    "job_count": meta["job_count"],
                    "rarity_tier": meta["rarity_tier"],
                }
            )
        equivalents.sort(key=lambda x: x["similarity_score"], reverse=True)
        top_equivalents = equivalents[:6]

        midpoint = v_skill_norm + to_centroid
        midpoint /= max(float(np.linalg.norm(midpoint)), 1e-9)
        top_eq_names = {e["skill"] for e in top_equivalents[:3]}

        bridges = []
        for cand, meta in self.skills_meta.items():
            if cand == norm_skill or cand in top_eq_names or cand not in self.unit_vecs:
                continue
            mid_sim = float(np.dot(midpoint, self.unit_vecs[cand]))
            if mid_sim > 0.35:
                bridges.append(
                    {
                        "skill": cand,
                        "domain": meta["domain"],
                        "bridge_score": round(mid_sim, 3),
                        "market_share_pct": meta["market_share_pct"],
                    }
                )
        bridges.sort(key=lambda x: x["bridge_score"], reverse=True)

        return {
            "source_skill": norm_skill,
            "from_domain": from_domain,
            "to_domain": to_domain,
            "equivalent_skills": top_equivalents,
            "bridge_skills": bridges[:4],
        }

    def decode_jd(self, text: str, user_skills: Optional[List[str]] = None) -> Dict[str, Any]:
        normalized_user = set(self.normalize_skill_list(user_skills or []))
        tokens = clean_and_tokenize(text)
        jd_vec = self.build_query_vector(tokens)

        bonus_cues = re.compile(
            r"(nice to have|bonus|plus|preferred|optional|advantage|familiarity with)",
            re.IGNORECASE,
        )
        bonus_line_skills = set()
        core_line_skills = set()
        for line in re.split(r"[\r\n]+|(?<=[.!?])\s+", text):
            line_skills = {t for t in clean_and_tokenize(line) if t in self.tracked_set}
            if not line_skills:
                continue
            if bonus_cues.search(line):
                bonus_line_skills.update(line_skills)
            else:
                core_line_skills.update(line_skills)

        freq: Dict[str, int] = {}
        for t in tokens:
            if t in self.tracked_set:
                freq[t] = freq.get(t, 0) + 1

        core_skills: List[Dict[str, Any]] = []
        bonus_skills: List[Dict[str, Any]] = []

        for skill, count in sorted(freq.items(), key=lambda x: -x[1]):
            meta = self.skills_meta[skill]
            centrality = 0.0
            if jd_vec is not None and skill in self.unit_vecs:
                centrality = float(np.dot(self.unit_vecs[skill], jd_vec))

            is_bonus = (skill in bonus_line_skills and skill not in core_line_skills) or (
                count == 1 and centrality < 0.42 and len(freq) > 5
            )

            entry = {
                "skill": skill,
                "domain": meta["domain"],
                "mentions": count,
                "centrality": round(max(0.0, centrality), 3),
                "market_share_pct": meta["market_share_pct"],
                "job_count": meta["job_count"],
                "rarity_tier": meta["rarity_tier"],
                "in_user_stack": skill in normalized_user,
            }
            if is_bonus:
                bonus_skills.append(entry)
            else:
                core_skills.append(entry)

        if not core_skills and bonus_skills:
            core_skills, bonus_skills = bonus_skills, []

        if normalized_user and (core_skills or bonus_skills):
            core_matched = sum(1 for s in core_skills if s["in_user_stack"])
            bonus_matched = sum(1 for s in bonus_skills if s["in_user_stack"])
            core_cov = core_matched / max(len(core_skills), 1)
            bonus_cov = bonus_matched / max(len(bonus_skills), 1) if bonus_skills else core_cov
            user_vec = self.build_query_vector(list(normalized_user))
            sem_sim = (
                float(np.dot(user_vec, jd_vec))
                if (user_vec is not None and jd_vec is not None)
                else 0.0
            )
            sem_norm = max(0.0, min(1.0, (sem_sim - 0.15) / 0.70))
            fit_pct = round(min(99.0, max(5.0, (0.55 * core_cov + 0.20 * bonus_cov + 0.25 * sem_norm) * 100.0)), 1)
        else:
            fit_pct = None

        return {
            "total_skills_detected": len(core_skills) + len(bonus_skills),
            "fit_score_pct": fit_pct,
            "core_skills": core_skills,
            "bonus_skills": bonus_skills,
        }

    # -----------------------------------------------------------------------
    # 6. Role Archetype Comparator & Phased Roadmap Generator
    # -----------------------------------------------------------------------
    def compare_roles(self, role_a: str, role_b: str) -> Dict[str, Any]:
        prof_a = self.role_archetypes.get(role_a)
        prof_b = self.role_archetypes.get(role_b)
        if not prof_a or not prof_b:
            available = list(self.role_archetypes.keys())
            raise ValueError(f"Invalid role archetype. Choose from: {', '.join(available)}")

        top_a = {s["skill"]: s for s in prof_a["top_skills"][:16]}
        top_b = {s["skill"]: s for s in prof_b["top_skills"][:16]}

        shared = []
        for s_name, sa in top_a.items():
            if s_name in top_b:
                sb = top_b[s_name]
                shared.append(
                    {
                        "skill": s_name,
                        "domain": sa["domain"],
                        "role_a_share_pct": sa["share_pct"],
                        "role_b_share_pct": sb["share_pct"],
                    }
                )
        shared.sort(key=lambda x: x["role_a_share_pct"] + x["role_b_share_pct"], reverse=True)

        unique_a = [s for k, s in top_a.items() if k not in top_b][:8]
        unique_b = [s for k, s in top_b.items() if k not in top_a][:8]

        return {
            "available_roles": list(self.role_archetypes.keys()),
            "role_a": prof_a,
            "role_b": prof_b,
            "shared_core_skills": shared,
            "unique_to_a": unique_a,
            "unique_to_b": unique_b,
            "target_role_roadmap_skills": [s["skill"] for s in prof_b["top_skills"][:9]],
        }

    def _count_jobs_matching_any(self, skills: List[str]) -> int:
        valid = [s for s in skills if s in self.tracked_set]
        if not valid:
            return 0
        placeholders = ",".join("?" for _ in valid)
        conn = self._get_conn()
        try:
            row = conn.execute(
                f"SELECT COUNT(DISTINCT job_id) AS cnt FROM job_skills WHERE skill IN ({placeholders})",
                valid,
            ).fetchone()
            return int(row["cnt"]) if row else 0
        finally:
            conn.close()

    def generate_phased_roadmap(
        self,
        raw_current_skills: List[str],
        raw_target_skills: Optional[List[str]] = None,
        target_role: Optional[str] = None,
    ) -> Dict[str, Any]:
        current = self.normalize_skill_list(raw_current_skills)
        current_set = set(current)

        targets = self.normalize_skill_list(raw_target_skills or [])
        if target_role and target_role in self.role_archetypes:
            role_skills = [s["skill"] for s in self.role_archetypes[target_role]["top_skills"][:12]]
            for rs in role_skills:
                if rs not in targets:
                    targets.append(rs)

        pending = [s for s in targets if s not in current_set and s in self.skills_meta]
        stack_vec = self.build_query_vector(current)

        scored_items = []
        for s in pending:
            meta = self.skills_meta[s]
            sim = float(np.dot(self.unit_vecs[s], stack_vec)) if (stack_vec is not None and s in self.unit_vecs) else 0.5
            scored_items.append(
                {
                    "skill": s,
                    "domain": meta["domain"],
                    "similarity_to_stack": round(max(0.0, sim), 3),
                    "market_share_pct": meta["market_share_pct"],
                    "job_count": meta["job_count"],
                    "rarity_tier": meta["rarity_tier"],
                }
            )

        # Phase 1: Quick Wins (highest semantic affinity to user's existing stack)
        # Phase 2: Core Stack Expansion (highest market share among remaining)
        # Phase 3: High-Leverage Differentiators (remaining specialized / niche tools)
        by_affinity = sorted(scored_items, key=lambda x: (x["similarity_to_stack"], x["market_share_pct"]), reverse=True)
        n = len(by_affinity)
        p1_cut = max(1, math.ceil(n / 3)) if n > 0 else 0
        phase1 = by_affinity[:p1_cut]

        remaining = sorted(by_affinity[p1_cut:], key=lambda x: x["market_share_pct"], reverse=True)
        p2_cut = max(1, math.ceil(len(remaining) / 2)) if remaining else 0
        phase2 = remaining[:p2_cut]
        phase3 = remaining[p2_cut:]

        # Cumulative unlocked market jobs per phase
        cumulative_skills = list(current)
        phases_out = []
        for idx, (title, subtitle, items) in enumerate(
            [
                ("Phase 1 · Quick Wins", "Highest semantic affinity to your existing stack — fastest ramp-up", phase1),
                ("Phase 2 · Core Stack Expansion", "High-demand ecosystem pillars unlocking broad role coverage", phase2),
                ("Phase 3 · High-Leverage Differentiators", "Specialized tools separating competitive candidates", phase3),
            ],
            1,
        ):
            cumulative_skills.extend(item["skill"] for item in items)
            cum_jobs = self._count_jobs_matching_any(cumulative_skills)
            phases_out.append(
                {
                    "phase": idx,
                    "title": title,
                    "subtitle": subtitle,
                    "skills": items,
                    "cumulative_unlocked_jobs": cum_jobs,
                }
            )

        return {
            "current_skills": current,
            "target_role": target_role,
            "total_roadmap_skills": len(scored_items),
            "baseline_jobs": self._count_jobs_matching_any(current),
            "phases": phases_out,
        }

    # -----------------------------------------------------------------------
    # 7. Market Overview
    # -----------------------------------------------------------------------
    def get_market_overview(self) -> Dict[str, Any]:
        all_skills = list(self.skills_meta.values())
        top_demanded = sorted(all_skills, key=lambda x: x["job_count"], reverse=True)[:15]
        niche_skills = sorted(
            [s for s in all_skills if s["rarity_tier"] == "High-Leverage Niche" and s["job_count"] >= 25],
            key=lambda x: x["job_count"],
            reverse=True,
        )[:12]

        return {
            "total_jobs": self.total_jobs,
            "tracked_skills_count": len(all_skills),
            "domain_distribution": self.stats["domain_distribution"],
            "seniority_distribution": self.stats.get("seniority_distribution", []),
            "work_mode_distribution": self.stats.get("work_mode_distribution", []),
            "role_archetypes": list(self.role_archetypes.values()),
            "top_demanded_skills": top_demanded,
            "niche_skills": niche_skills,
        }
