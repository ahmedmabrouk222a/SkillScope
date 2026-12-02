"""
Part 5: t-SNE 2D Projection, 300 DPI Static Figures, & Web Coordinate Generator.

t-SNE Caveats (explicitly surfaced in plots and web API):
  - t-SNE preserves local neighborhoods, not global geometry.
  - Output layout is sensitive to the `perplexity` hyperparameter.
  - Global inter-cluster distances and cluster sizes are NOT directly interpretable.
"""

from typing import Any, Dict, List, Tuple
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import seaborn as sns
from adjustText import adjust_text
from gensim.models import Word2Vec
from sklearn.manifold import TSNE

from src.config import (
    FIGURES_DIR,
    HEATMAP_SKILLS,
    RANDOM_SEED,
    SCIENTIFIC_PRINCIPLES,
    TECH_SKILL_DOMAINS,
)
from src.evaluator import compute_similarity_matrix

DOMAIN_COLORS: Dict[str, str] = {
    "Frontend": "#38bdf8",         # Sky Blue
    "Backend": "#a78bfa",          # Violet
    "AI / ML / Data": "#34d399",   # Emerald
    "DevOps / Cloud": "#fbbf24",   # Amber
    "Databases": "#f472b6",        # Pink
    "Mobile": "#fb7185",           # Rose
}


def get_in_vocab_curated_skills(
    cbow_model: Word2Vec,
    skipgram_model: Word2Vec,
    max_total: int = 60,
) -> List[Tuple[str, str]]:
    """
    Filter the 6-domain tech skill taxonomy to terms present in BOTH models'
    vocabularies, returning (skill, domain) pairs up to `max_total`.
    """
    selected: List[Tuple[str, str]] = []
    seen = set()
    for domain, skills in TECH_SKILL_DOMAINS.items():
        for skill in skills:
            if (
                skill not in seen
                and skill in cbow_model.wv
                and skill in skipgram_model.wv
            ):
                selected.append((skill, domain))
                seen.add(skill)
    return selected[:max_total]


def compute_tsne_coordinates(
    model: Word2Vec,
    curated_pairs: List[Tuple[str, str]],
    perplexity: float = 15.0,
) -> Dict[str, Any]:
    """
    Project selected in-vocabulary tech skill embeddings (W) to 2D via t-SNE.
    Dynamically clamps perplexity so `perplexity < n_samples` always holds.
    """
    valid_pairs = [(w, d) for w, d in curated_pairs if w in model.wv]
    n_samples = len(valid_pairs)
    if n_samples < 3:
        raise ValueError(f"Need at least 3 in-vocabulary skills for t-SNE, found {n_samples}.")

    effective_perplexity = float(min(max(2.0, perplexity), max(2.0, n_samples - 1.0)))
    vectors = np.vstack([model.wv[w] for w, _ in valid_pairs])

    tsne = TSNE(
        n_components=2,
        perplexity=effective_perplexity,
        init="pca",
        learning_rate="auto",
        random_state=RANDOM_SEED,
    )
    coords = tsne.fit_transform(vectors)

    points = []
    for idx, (word, domain) in enumerate(valid_pairs):
        points.append(
            {
                "word": word,
                "domain": domain,
                "color": DOMAIN_COLORS.get(domain, "#94a3b8"),
                "x": round(float(coords[idx, 0]), 4),
                "y": round(float(coords[idx, 1]), 4),
                "frequency": int(model.wv.get_vecattr(word, "count")),
            }
        )

    return {
        "n_samples": n_samples,
        "requested_perplexity": float(perplexity),
        "perplexity_used": effective_perplexity,
        "caveat": SCIENTIFIC_PRINCIPLES["tsne_caveats"],
        "domains": list(DOMAIN_COLORS.keys()),
        "domain_colors": DOMAIN_COLORS,
        "points": points,
    }


def _plot_single_tsne_ax(
    ax: plt.Axes,
    tsne_result: Dict[str, Any],
    title: str,
) -> None:
    """Render one t-SNE scatter plot with domain colors and adjustText labels."""
    points = tsne_result["points"]
    ax.set_facecolor("#0f172a")

    for domain in tsne_result["domains"]:
        dom_pts = [p for p in points if p["domain"] == domain]
        if not dom_pts:
            continue
        ax.scatter(
            [p["x"] for p in dom_pts],
            [p["y"] for p in dom_pts],
            c=DOMAIN_COLORS[domain],
            label=f"{domain} ({len(dom_pts)})",
            s=75,
            alpha=0.92,
            edgecolors="#020617",
            linewidths=0.8,
            zorder=3,
        )

    texts = []
    for p in points:
        txt = ax.text(
            p["x"],
            p["y"],
            p["word"],
            fontsize=8.2,
            color="#e2e8f0",
            fontweight="medium",
            zorder=4,
        )
        texts.append(txt)

    adjust_text(
        texts,
        ax=ax,
        arrowprops=dict(arrowstyle="-", color="#64748b", lw=0.6, alpha=0.7),
        expand=(1.2, 1.3),
        force_text=(0.4, 0.5),
    )

    ax.set_title(title, fontsize=12.5, fontweight="bold", color="#f8fafc", pad=12)
    ax.set_xlabel("t-SNE Dimension 1", fontsize=10, color="#cbd5e1")
    ax.set_ylabel("t-SNE Dimension 2", fontsize=10, color="#cbd5e1")
    ax.tick_params(colors="#94a3b8", labelsize=8.5)
    ax.grid(True, linestyle="--", alpha=0.18, color="#475569", zorder=1)
    for spine in ax.spines.values():
        spine.set_color("#334155")


def save_tsne_plot(
    tsne_result: Dict[str, Any],
    title: str,
    filename: str,
) -> str:
    """Save a standalone 300 DPI t-SNE figure with caveat footer."""
    fig, ax = plt.subplots(figsize=(11, 8), facecolor="#020617")
    _plot_single_tsne_ax(ax, tsne_result, title)

    legend = ax.legend(
        loc="upper right",
        frameon=True,
        facecolor="#1e293b",
        edgecolor="#334155",
        labelcolor="#f1f5f9",
        fontsize=8.5,
        title="Skill Domain",
        title_fontsize=9,
    )
    legend.get_title().set_color("#f8fafc")

    fig.text(
        0.5,
        0.012,
        f"Note: {SCIENTIFIC_PRINCIPLES['tsne_caveats']}",
        ha="center",
        fontsize=8,
        color="#94a3b8",
        style="italic",
    )
    plt.tight_layout(rect=[0, 0.035, 1, 1])
    out_path = FIGURES_DIR / filename
    fig.savefig(out_path, dpi=300, facecolor=fig.get_facecolor())
    plt.close(fig)
    return str(out_path)


def save_side_by_side_tsne(
    cbow_tsne: Dict[str, Any],
    sg_tsne: Dict[str, Any],
    filename: str = "tsne_side_by_side.png",
) -> str:
    """Save a 300 DPI side-by-side comparison of CBOW vs. Skip-Gram t-SNE projections."""
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(18, 8.2), facecolor="#020617")

    _plot_single_tsne_ax(
        ax1,
        cbow_tsne,
        f"CBOW (sg=0) — t-SNE (perplexity={cbow_tsne['perplexity_used']:.0f}, n={cbow_tsne['n_samples']})",
    )
    _plot_single_tsne_ax(
        ax2,
        sg_tsne,
        f"Skip-Gram (sg=1) — t-SNE (perplexity={sg_tsne['perplexity_used']:.0f}, n={sg_tsne['n_samples']})",
    )

    handles, labels = ax1.get_legend_handles_labels()
    fig.legend(
        handles,
        labels,
        loc="upper center",
        ncol=6,
        frameon=True,
        facecolor="#1e293b",
        edgecolor="#334155",
        labelcolor="#f1f5f9",
        fontsize=9,
        bbox_to_anchor=(0.5, 0.98),
    )

    fig.text(
        0.5,
        0.012,
        f"Caveat: {SCIENTIFIC_PRINCIPLES['tsne_caveats']}",
        ha="center",
        fontsize=8.5,
        color="#94a3b8",
        style="italic",
    )
    plt.tight_layout(rect=[0, 0.035, 1, 0.92])
    out_path = FIGURES_DIR / filename
    fig.savefig(out_path, dpi=300, facecolor=fig.get_facecolor())
    plt.close(fig)
    return str(out_path)


def save_similarity_heatmap(
    cbow_model: Word2Vec,
    skipgram_model: Word2Vec,
    filename: str = "similarity_heatmap.png",
) -> str:
    """Save a 300 DPI side-by-side cosine similarity heatmap for representative tech skills."""
    skills = [s for s in HEATMAP_SKILLS if s in cbow_model.wv and s in skipgram_model.wv]
    cbow_mat = np.array(compute_similarity_matrix(cbow_model, skills)["matrix"])
    sg_mat = np.array(compute_similarity_matrix(skipgram_model, skills)["matrix"])

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(18, 7.8), facecolor="#020617")
    cmap = sns.color_palette("mako", as_cmap=True)

    for ax, mat, title in [
        (ax1, cbow_mat, "CBOW (sg=0) — Pairwise Cosine Similarity"),
        (ax2, sg_mat, "Skip-Gram (sg=1) — Pairwise Cosine Similarity"),
    ]:
        sns.heatmap(
            mat,
            xticklabels=skills,
            yticklabels=skills,
            cmap=cmap,
            vmin=-0.2,
            vmax=1.0,
            square=True,
            linewidths=0.4,
            linecolor="#1e293b",
            cbar_kws={"shrink": 0.78},
            ax=ax,
        )
        ax.set_title(title, fontsize=12, fontweight="bold", color="#f8fafc", pad=10)
        ax.tick_params(axis="x", rotation=45, labelsize=8.5, colors="#cbd5e1")
        ax.tick_params(axis="y", rotation=0, labelsize=8.5, colors="#cbd5e1")
        cbar = ax.collections[0].colorbar
        cbar.ax.tick_params(colors="#cbd5e1", labelsize=8)

    fig.text(
        0.5,
        0.012,
        SCIENTIFIC_PRINCIPLES["cosine_orthogonality"],
        ha="center",
        fontsize=8.5,
        color="#94a3b8",
        style="italic",
    )
    plt.tight_layout(rect=[0, 0.035, 1, 1])
    out_path = FIGURES_DIR / filename
    fig.savefig(out_path, dpi=300, facecolor=fig.get_facecolor())
    plt.close(fig)
    return str(out_path)


def generate_all_visualizations(
    cbow_model: Word2Vec,
    skipgram_model: Word2Vec,
    perplexity: float = 15.0,
) -> Dict[str, Any]:
    """Compute t-SNE coordinates and save all four 300 DPI static figures."""
    FIGURES_DIR.mkdir(parents=True, exist_ok=True)
    curated_pairs = get_in_vocab_curated_skills(cbow_model, skipgram_model, max_total=60)

    cbow_tsne = compute_tsne_coordinates(cbow_model, curated_pairs, perplexity=perplexity)
    sg_tsne = compute_tsne_coordinates(skipgram_model, curated_pairs, perplexity=perplexity)

    p1 = save_tsne_plot(
        cbow_tsne,
        f"CBOW (sg=0) Tech Skills t-SNE (perplexity={cbow_tsne['perplexity_used']:.0f}, n={cbow_tsne['n_samples']})",
        "tsne_cbow.png",
    )
    p2 = save_tsne_plot(
        sg_tsne,
        f"Skip-Gram (sg=1) Tech Skills t-SNE (perplexity={sg_tsne['perplexity_used']:.0f}, n={sg_tsne['n_samples']})",
        "tsne_skipgram.png",
    )
    p3 = save_side_by_side_tsne(cbow_tsne, sg_tsne, "tsne_side_by_side.png")
    p4 = save_similarity_heatmap(cbow_model, skipgram_model, "similarity_heatmap.png")

    print(f"[Visualizer] Saved 300 DPI figures -> {FIGURES_DIR}")
    return {
        "curated_skill_count": len(curated_pairs),
        "figures": {
            "tsne_cbow": p1,
            "tsne_skipgram": p2,
            "tsne_side_by_side": p3,
            "similarity_heatmap": p4,
        },
        "cbow_tsne": cbow_tsne,
        "skipgram_tsne": sg_tsne,
    }


def compute_enriched_map_coordinates(
    skipgram_model: Word2Vec,
    skill_stats: Dict[str, Any],
    perplexity: float = 15.0,
) -> Dict[str, Any]:
    """
    Compute 2D t-SNE coordinates on Skip-Gram embeddings enriched with real
    20k-job market frequency, market share %, rarity tier, and top-5 co-occurring skills.
    """
    curated_pairs: List[Tuple[str, str]] = []
    seen = set()
    for domain, skills in TECH_SKILL_DOMAINS.items():
        for skill in skills:
            if skill not in seen and skill in skipgram_model.wv:
                curated_pairs.append((skill, domain))
                seen.add(skill)

    curated_pairs = curated_pairs[:60]
    base = compute_tsne_coordinates(skipgram_model, curated_pairs, perplexity=perplexity)
    skills_meta = skill_stats.get("skills", {})

    enriched_points = []
    for pt in base["points"]:
        word = pt["word"]
        meta = skills_meta.get(word, {})
        enriched_points.append(
            {
                **pt,
                "job_count": int(meta.get("job_count", pt["frequency"])),
                "market_share_pct": float(meta.get("market_share_pct", 0.0)),
                "rarity_tier": str(meta.get("rarity_tier", "Specialized")),
                "seniority_breakdown": meta.get("seniority_breakdown", []),
                "substitutes": meta.get("substitutes", [])[:6],
                "complements": meta.get("complements", [])[:6],
                "co_occurring_skills": meta.get("co_occurring_skills", [])[:5],
            }
        )

    base["points"] = enriched_points
    base["total_jobs"] = int(skill_stats.get("total_jobs", 20000))
    return base
