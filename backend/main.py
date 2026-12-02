"""
End-to-End CLI ML Pipeline for Deliverable 2: Word2Vec & t-SNE Explorer.

Executes Parts 1 through 5 sequentially:
  Part 1: Pure NumPy verification of CBOW & Skip-Gram on "the cat sat on the mat"
  Part 2: Real Tech Job Descriptions corpus loading, normalization, & tokenization
  Part 3: Controlled CBOW (sg=0) & Skip-Gram (sg=1) training with identical params
  Part 4: Embedding extraction, manual cosine verification, & scientific comparison
  Part 5: 300 DPI static t-SNE plots, similarity heatmaps, & JSON/MD/CSV reports
"""

import sys
from pathlib import Path

# Ensure `src.*` imports resolve whether invoked from project root or backend/
BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from src.toy_from_scratch import run_toy_verification
from src.data_loader import load_and_prepare_corpus
from src.trainer import train_models
from src.evaluator import run_full_evaluation
from src.visualizer import generate_all_visualizations


def run_pipeline() -> None:
    """Execute the complete Word2Vec training, evaluation, and visualization pipeline."""
    print("=" * 72)
    print("TECH SKILLS WORD2VEC & t-SNE EXPLORER — FULL ML PIPELINE")
    print("=" * 72)

    # Part 1: Pure NumPy verification
    print("\n[Part 1] Running from-scratch NumPy CBOW & Skip-Gram verification...")
    toy_results = run_toy_verification()
    print(
        f"  CBOW      loss: {toy_results['cbow']['initial_loss']:.4f} -> "
        f"{toy_results['cbow']['post_update_loss']:.4f} (verified={toy_results['cbow']['verified']})"
    )
    print(
        f"  Skip-Gram loss: {toy_results['skipgram']['initial_loss']:.4f} -> "
        f"{toy_results['skipgram']['post_update_loss']:.4f} (verified={toy_results['skipgram']['verified']})"
    )

    # Part 2: Corpus loading & preprocessing
    print("\n[Part 2] Loading & preprocessing real Tech Job Descriptions corpus...")
    sentences, corpus_stats = load_and_prepare_corpus()
    print(
        f"  Dataset: {corpus_stats['dataset_name']} | "
        f"Docs: {corpus_stats['total_documents']:,} | "
        f"Tokens: {corpus_stats['total_tokens']:,} | "
        f"Vocab before min_count: {corpus_stats['vocab_before_min_count']:,} | "
        f"Vocab after min_count: {corpus_stats['vocab_after_min_count']:,}"
    )

    # Part 3: Controlled training
    print("\n[Part 3] Training CBOW (sg=0) and Skip-Gram (sg=1) with identical hyperparameters...")
    cbow_model, skipgram_model, timing_info = train_models(sentences)
    print(
        f"  CBOW time: {timing_info['cbow_seconds']:.4f}s | "
        f"Skip-Gram time: {timing_info['skipgram_seconds']:.4f}s | "
        f"Ratio: {timing_info['skipgram_to_cbow_ratio']}x"
    )

    # Part 4: Evaluation & reports
    print("\n[Part 4] Evaluating embeddings, cosine verification, rare skills, analogies, & polysemy...")
    benchmark_data = run_full_evaluation(
        cbow_model=cbow_model,
        skipgram_model=skipgram_model,
        corpus_stats=corpus_stats,
        timing_info=timing_info,
        toy_results=toy_results,
    )
    print(
        f"  Verified {len(benchmark_data['embedding_verification']['cosine_verification'])} cosine pairs | "
        f"Evaluated {len(benchmark_data['frequent_skills_comparison'])} frequent & "
        f"{len(benchmark_data['rare_skills_comparison'])} rare skills."
    )

    # Part 5: t-SNE & heatmaps
    print("\n[Part 5] Generating 300 DPI t-SNE & cosine similarity heatmap figures...")
    viz_results = generate_all_visualizations(cbow_model, skipgram_model, perplexity=15.0)
    print(f"  Projected {viz_results['curated_skill_count']} curated in-vocab tech skills across 6 domains.")

    print("\n" + "=" * 72)
    print("PIPELINE COMPLETE — All models, reports, and figures generated.")
    print("=" * 72)


if __name__ == "__main__":
    run_pipeline()
