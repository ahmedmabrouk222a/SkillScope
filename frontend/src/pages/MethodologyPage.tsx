import React, { useEffect, useState } from 'react';
import { BenchmarkResponse, apiClient } from '../api/client';
import { formatScore, formatSeconds } from '../constants/domains';

export const MethodologyPage: React.FC = () => {
  const [benchmarks, setBenchmarks] = useState<BenchmarkResponse | null>(null);

  useEffect(() => {
    apiClient.getBenchmarks().then(setBenchmarks).catch(() => {});
  }, []);

  return (
    <div className="max-w-4xl mx-auto space-y-8 py-4">
      <div className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-[#2563EB] dark:text-blue-400">
          Technical Methodology
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
          Word2Vec Skip-Gram Engine &amp; 20k Job Index Architecture
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          SkillScope is powered exclusively by shallow log-linear Word2Vec embeddings trained on 20,000 English tech job descriptions, paired with IDF-weighted vector aggregation and SQLite metadata indexing.
        </p>
      </div>

      {/* Corpus & Indexing Architecture */}
      <div className="saas-card p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-950 dark:text-white">
          1. Corpus &amp; IDF-Weighted Vector Retrieval
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-lg saas-subcard">
            <span className="text-slate-500 block">Corpus</span>
            <span className="tabular-metric text-base font-bold text-slate-900 dark:text-white">
              {benchmarks ? benchmarks.corpus_stats.total_documents.toLocaleString() : '20,000'} docs
            </span>
          </div>
          <div className="p-3.5 rounded-lg saas-subcard">
            <span className="text-slate-500 block">Cleaned Tokens</span>
            <span className="tabular-metric text-base font-bold text-slate-900 dark:text-white">
              {benchmarks ? benchmarks.corpus_stats.total_tokens.toLocaleString() : '5,137,497'}
            </span>
          </div>
          <div className="p-3.5 rounded-lg saas-subcard">
            <span className="text-slate-500 block">Vocab (min_count=5)</span>
            <span className="tabular-metric text-base font-bold text-slate-900 dark:text-white">
              {benchmarks ? benchmarks.corpus_stats.vocab_after_min_count.toLocaleString() : '14,378'}
            </span>
          </div>
          <div className="p-3.5 rounded-lg saas-subcard">
            <span className="text-slate-500 block">Embedding Dim</span>
            <span className="tabular-metric text-base font-bold text-slate-900 dark:text-white">
              N = 100
            </span>
          </div>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          Multi-character tech tokens are normalized prior to punctuation removal (<code className="font-mono">c++ → cplusplus</code>, <code className="font-mono">c# → csharp</code>, <code className="font-mono">node.js → nodejs</code>, <code className="font-mono">next.js → nextjs</code>, <code className="font-mono">scikit-learn → scikitlearn</code>). Each job posting is represented as an L2-normalized IDF-weighted average of its in-vocabulary Skip-Gram vectors from input matrix <code className="font-mono">W</code> (<code className="font-mono">W&apos;</code> discarded post-training), enabling sub-30ms matrix cosine search across all 20,000 jobs.
        </p>
      </div>

      {/* Why Skip-Gram Powers Production */}
      {benchmarks && (
        <div className="saas-card p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-950 dark:text-white">
            2. Controlled Comparison: Why Skip-Gram Powers SkillScope
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Both CBOW (<code className="font-mono">sg=0</code>, {formatSeconds(benchmarks.training_timing.cbow_seconds)}) and Skip-Gram (<code className="font-mono">sg=1</code>, {formatSeconds(benchmarks.training_timing.skipgram_seconds)}) were trained under identical hyperparameters (<code className="font-mono">window=5, min_count=5, negative=5, sample=1e-4, epochs=15, seed=42</code>). While CBOW trains {benchmarks.training_timing.skipgram_to_cbow_ratio?.toFixed(2)}× faster, Skip-Gram consistently preserves domain accuracy on specialized, low-frequency skills:
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] dark:border-white/[0.08] text-slate-500">
                  <th className="py-2 pr-3">Rare Skill</th>
                  <th className="py-2 pr-3 text-right">Freq</th>
                  <th className="py-2 pr-4">CBOW Top-3</th>
                  <th className="py-2">Skip-Gram Top-3 (Production)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] dark:divide-white/[0.06] font-mono">
                {benchmarks.rare_skills_comparison.map((r) => (
                  <tr key={r.skill}>
                    <td className="py-2 pr-3 font-semibold text-slate-900 dark:text-white">{r.skill}</td>
                    <td className="py-2 pr-3 text-right tabular-metric text-slate-500">{r.frequency}</td>
                    <td className="py-2 pr-4 text-slate-500">
                      {r.cbow_top.slice(0, 3).map((n) => `${n.word} (${formatScore(n.score)})`).join(', ')}
                    </td>
                    <td className="py-2 text-[#059669] dark:text-emerald-400">
                      {r.skipgram_top.slice(0, 3).map((n) => `${n.word} (${formatScore(n.score)})`).join(', ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Scientific Caveats & From-Scratch Verification */}
      {benchmarks && (
        <div className="saas-card p-6 space-y-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          <h2 className="text-base font-bold text-slate-950 dark:text-white">
            3. Architectural Scope &amp; Scientific Caveats
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Shallow Log-Linear Model:</strong> Word2Vec learns input matrix <code className="font-mono">W ∈ ℝ^(V×N)</code> and output matrix <code className="font-mono">W&apos; ∈ ℝ^(N×V)</code>. From-scratch NumPy verification on <code className="font-mono">&quot;{benchmarks.toy_verification.corpus}&quot;</code> converged as expected (CBOW: <code className="font-mono">{benchmarks.toy_verification.cbow.initial_loss.toFixed(4)} → {benchmarks.toy_verification.cbow.post_update_loss.toFixed(4)}</code>; Skip-Gram: <code className="font-mono">{benchmarks.toy_verification.skipgram.initial_loss.toFixed(4)} → {benchmarks.toy_verification.skipgram.post_update_loss.toFixed(4)}</code>).
            </li>
            <li>
              <strong>Static Embeddings:</strong> Each word type maps to one fixed vector regardless of context, blending distinct senses of ambiguous tokens (<code className="font-mono">spark</code>, <code className="font-mono">spring</code>, <code className="font-mono">rust</code>, <code className="font-mono">java</code>).
            </li>
            <li>
              <strong>Geometric Orthogonality:</strong> <code className="font-mono">cos(a, b) = 0</code> reflects geometric orthogonality in <code className="font-mono">W</code>, not necessarily zero semantic relationship.
            </li>
            <li>
              <strong>t-SNE Caveats:</strong> 2D t-SNE projections preserve local neighborhoods, are sensitive to <code className="font-mono">perplexity</code>, and global inter-cluster distances and cluster sizes are not directly interpretable.
            </li>
          </ul>
        </div>
      )}
    </div>
  );
};
