import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight } from 'lucide-react';
import { BenchmarkResponse } from '../api/client';
import { formatScore, formatSeconds } from '../constants/domains';

interface BenchmarkPanelProps {
  benchmarks: BenchmarkResponse | null;
  theme: 'light' | 'dark';
  onExploreSkill: (skill: string) => void;
}

function heatCellStyle(score: number, isDark: boolean): React.CSSProperties {
  const clamped = Math.max(-0.1, Math.min(1, score));
  const t = (clamped + 0.1) / 1.1;
  if (isDark) {
    if (score >= 0.999) {
      return { backgroundColor: 'rgba(5, 150, 105, 0.45)', color: '#ECFDF5' };
    }
    const alpha = 0.14 + Math.pow(t, 1.2) * 0.65;
    return {
      backgroundColor: `rgba(37, 99, 235, ${alpha.toFixed(2)})`,
      color: t > 0.58 ? '#EFF6FF' : '#94A3B8',
    };
  }
  // Crisp Light Mode perceptual white -> cobalt/emerald scale
  if (score >= 0.999) {
    return { backgroundColor: '#059669', color: '#FFFFFF' };
  }
  const alpha = 0.04 + Math.pow(t, 1.3) * 0.78;
  return {
    backgroundColor: `rgba(37, 99, 235, ${alpha.toFixed(2)})`,
    color: t > 0.62 ? '#FFFFFF' : '#334155',
  };
}

export const BenchmarkPanel: React.FC<BenchmarkPanelProps> = ({
  benchmarks,
  theme,
  onExploreSkill,
}) => {
  const [skillFilter, setSkillFilter] = useState<'rare' | 'frequent'>('rare');
  const [matrixModel, setMatrixModel] = useState<'skipgram' | 'cbow'>('skipgram');
  const [hoveredCell, setHoveredCell] = useState<{ i: number; j: number } | null>(null);
  const [polysemyTerm, setPolysemyTerm] = useState<string>('spark');
  const [numpyDrawerOpen, setNumpyDrawerOpen] = useState<boolean>(false);

  if (!benchmarks) {
    return (
      <section id="benchmarks" className="py-12 space-y-6">
        <div className="platform-card h-72 animate-pulse bg-slate-100 dark:bg-slate-800/40" />
      </section>
    );
  }

  const speedRatio =
    benchmarks.training_timing.skipgram_to_cbow_ratio ??
    benchmarks.training_timing.skipgram_seconds /
      Math.max(benchmarks.training_timing.cbow_seconds, 0.001);

  const tableRows =
    skillFilter === 'rare'
      ? benchmarks.rare_skills_comparison
      : benchmarks.frequent_skills_comparison;

  const cbowMat = benchmarks.similarity_heatmap.cbow;
  const sgMat = benchmarks.similarity_heatmap.skipgram;
  const activeMat = matrixModel === 'cbow' ? cbowMat : sgMat;

  const activePolysemy =
    benchmarks.polysemy_check.find((p) => p.term === polysemyTerm) ??
    benchmarks.polysemy_check[0];

  const isDark = theme === 'dark';

  return (
    <section id="benchmarks" className="py-12 space-y-8">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB] dark:text-blue-400">
          04 · Controlled Empirical Study
        </span>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white mt-1">
          Research Findings &amp; Benchmarks
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Controlled CBOW (<code className="font-mono text-xs">sg=0</code>) vs. Skip-Gram (<code className="font-mono text-xs">sg=1</code>) comparison with identical hyperparameters (<code className="font-mono text-xs">vector_size=100, window=5, min_count=5, negative=5, epochs=15, seed=42</code>).
        </p>
      </div>

      {/* 1. Training Efficiency vs Rare-Word Quality */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="platform-card p-5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              CBOW Training Time (sg=0)
            </div>
            <div className="tabular-metric text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white mt-1">
              {formatSeconds(benchmarks.training_timing.cbow_seconds)}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Single gradient update per averaged context window
            </p>
          </div>

          <div className="platform-card p-5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Skip-Gram Training Time (sg=1)
            </div>
            <div className="tabular-metric text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white mt-1">
              {formatSeconds(benchmarks.training_timing.skipgram_seconds)}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Predicts each surrounding target word independently
            </p>
          </div>

          <div className="platform-card p-5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Controlled Speed Ratio
            </div>
            <div className="tabular-metric text-2xl sm:text-3xl font-bold text-[#059669] dark:text-emerald-400 mt-1">
              {speedRatio.toFixed(2)}× faster
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              CBOW speedup at identical corpus &amp; negative sampling
            </p>
          </div>
        </div>

        {/* Frequent vs Rare Skills Table */}
        <div className="platform-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Training Speed vs. Rare-Word Representation
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {skillFilter === 'rare'
                  ? 'On low-frequency skills (freq 5–6), Skip-Gram retains domain coherence (e.g., catboost → xgboost, scikit) while CBOW averages introduce noise.'
                  : 'On frequent skills (1k–5k occurrences), both models recover consistent ecosystems.'}
              </p>
            </div>

            <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 w-fit shrink-0">
              <button
                type="button"
                onClick={() => setSkillFilter('rare')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  skillFilter === 'rare'
                    ? 'bg-white dark:bg-[#111827] text-[#2563EB] dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Rare Skills (freq 5–15)
              </button>
              <button
                type="button"
                onClick={() => setSkillFilter('frequent')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  skillFilter === 'frequent'
                    ? 'bg-white dark:bg-[#111827] text-[#2563EB] dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Frequent Skills
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">Skill</th>
                  <th className="py-3 px-3 text-right">Freq</th>
                  <th className="py-3 px-5">CBOW (sg=0) Top-5</th>
                  <th className="py-3 px-5">Skip-Gram (sg=1) Top-5</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]/70 dark:divide-slate-800/80">
                {tableRows.map((row) => (
                  <tr key={row.skill} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onExploreSkill(row.skill)}
                        className="font-mono text-sm font-semibold text-[#2563EB] dark:text-blue-400 hover:underline"
                      >
                        {row.skill}
                      </button>
                    </td>
                    <td className="py-3.5 px-3 tabular-metric text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {row.frequency.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex flex-wrap gap-1.5">
                        {row.cbow_top.map((n) => (
                          <span
                            key={n.word}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-mono text-[11px]"
                          >
                            <span>{n.word}</span>
                            <span className="tabular-metric text-slate-400">
                              {formatScore(n.score)}
                            </span>
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex flex-wrap gap-1.5">
                        {row.skipgram_top.map((n) => (
                          <span
                            key={n.word}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 text-slate-800 dark:text-slate-100 font-mono text-[11px]"
                          >
                            <span>{n.word}</span>
                            <span className="tabular-metric text-[#059669] dark:text-emerald-400 font-semibold">
                              {formatScore(n.score)}
                            </span>
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 2. Pairwise Cosine Similarity Matrix + 3. Polysemy Case Study */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Matrix (7 cols) */}
        <div className="xl:col-span-7 platform-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Pairwise Cosine Similarity Matrix
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Block-diagonal structure confirms domain clustering; <code className="font-mono">cos(a, b) = 0</code> indicates geometric orthogonality.
              </p>
            </div>
            <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 w-fit shrink-0">
              {(['cbow', 'skipgram'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMatrixModel(m)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                    matrixModel === m
                      ? 'bg-white dark:bg-[#111827] text-[#2563EB] dark:text-blue-400 shadow-sm'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {m === 'cbow' ? 'CBOW' : 'Skip-Gram'}
                </button>
              ))}
            </div>
          </div>

          <div className="px-3.5 py-2.5 rounded-lg bg-[#FAFAFA] dark:bg-[#0B0F17] border border-[#E5E7EB] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            {hoveredCell ? (
              <>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {activeMat.skills[hoveredCell.i]} ↔ {activeMat.skills[hoveredCell.j]}
                </span>
                <div className="flex items-center gap-4 tabular-metric">
                  <span className="text-slate-600 dark:text-slate-300">
                    CBOW:{' '}
                    <strong>
                      {formatScore(cbowMat.matrix[hoveredCell.i][hoveredCell.j])}
                    </strong>
                  </span>
                  <span className="text-[#059669] dark:text-emerald-400">
                    Skip-Gram:{' '}
                    <strong>
                      {formatScore(sgMat.matrix[hoveredCell.i][hoveredCell.j])}
                    </strong>
                  </span>
                </div>
              </>
            ) : (
              <span className="text-slate-400">
                Hover over any matrix cell to compare exact CBOW &amp; Skip-Gram cosine scores
              </span>
            )}
          </div>

          <div className="overflow-x-auto pb-1">
            <table className="border-collapse text-[10px] font-mono">
              <thead>
                <tr>
                  <th className="p-1" />
                  {activeMat.skills.map((s) => (
                    <th
                      key={s}
                      className="p-0.5 text-slate-500 dark:text-slate-400 font-normal -rotate-45 origin-bottom-left h-14 align-bottom"
                    >
                      {s}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {activeMat.skills.map((rowSkill, i) => (
                  <tr key={rowSkill}>
                    <td className="pr-2 py-0.5 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {rowSkill}
                    </td>
                    {activeMat.matrix[i].map((val, j) => (
                      <td
                        key={`${rowSkill}-${activeMat.skills[j]}`}
                        onMouseEnter={() => setHoveredCell({ i, j })}
                        onMouseLeave={() => setHoveredCell(null)}
                        style={heatCellStyle(val, isDark)}
                        className="w-6 h-6 text-center border border-white/60 dark:border-[#0B0F17] text-[9px] tabular-metric cursor-crosshair select-none"
                      >
                        {val.toFixed(1)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 3. Static Embedding Limitation: Polysemy Case Study (5 cols) */}
        <div className="xl:col-span-5 platform-card p-5 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Static Embedding Limitation (Polysemy)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Word2Vec assigns one fixed vector per word type regardless of sentence context, conflating distinct domains under a single point.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {benchmarks.polysemy_check.map((p) => {
              const active = activePolysemy?.term === p.term;
              return (
                <button
                  key={p.term}
                  type="button"
                  onClick={() => setPolysemyTerm(p.term)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-colors border ${
                    active
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-[#E5E7EB] dark:border-slate-700 hover:border-slate-400'
                  }`}
                >
                  {p.term}
                </button>
              );
            })}
          </div>

          {activePolysemy && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-lg bg-[#FAFAFA] dark:bg-[#0B0F17] border border-[#E5E7EB] dark:border-slate-800 space-y-1">
                <div className="flex items-center justify-between text-xs font-mono">
                  <button
                    type="button"
                    onClick={() => onExploreSkill(activePolysemy.term)}
                    className="font-bold text-[#2563EB] dark:text-blue-400 hover:underline"
                  >
                    {activePolysemy.term}
                  </button>
                  <span className="tabular-metric text-slate-500 dark:text-slate-400">
                    freq {activePolysemy.frequency.toLocaleString()}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {activePolysemy.note}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  {
                    label: 'CBOW (sg=0)',
                    items: activePolysemy.cbow_neighbors.slice(0, 6),
                    scoreClass: 'text-[#2563EB] dark:text-blue-400',
                  },
                  {
                    label: 'Skip-Gram (sg=1)',
                    items: activePolysemy.skipgram_neighbors.slice(0, 6),
                    scoreClass: 'text-[#059669] dark:text-emerald-400',
                  },
                ].map((col) => (
                  <div
                    key={col.label}
                    className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-[#E5E7EB] dark:border-slate-800 space-y-2"
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      {col.label}
                    </div>
                    <div className="space-y-1">
                      {col.items.map((n) => (
                        <button
                          key={n.word}
                          type="button"
                          onClick={() => onExploreSkill(n.word)}
                          className="w-full flex items-center justify-between text-xs font-mono hover:text-[#2563EB] transition-colors"
                        >
                          <span className="text-slate-800 dark:text-slate-200 truncate">
                            {n.word}
                          </span>
                          <span className={`tabular-metric font-semibold ${col.scoreClass}`}>
                            {formatScore(n.score)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 4. Mathematical Sanity Check (Collapsible Technical Drawer) */}
      <div className="platform-card overflow-hidden">
        <button
          type="button"
          onClick={() => setNumpyDrawerOpen((v) => !v)}
          className="w-full px-5 py-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
        >
          <div className="flex items-center gap-3 text-left">
            {numpyDrawerOpen ? (
              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            )}
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Mathematical Sanity Check — From-Scratch NumPy Verification
              </div>
              <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                Corpus: &ldquo;{benchmarks.toy_verification.corpus}&rdquo; · V=5, N=3, C=2, η=0.5 · Shallow log-linear W &amp; W&apos;
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-[#059669] border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60 shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Verified
          </span>
        </button>

        {numpyDrawerOpen && (
          <div className="p-5 border-t border-[#E5E7EB] dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4">
            {[benchmarks.toy_verification.cbow, benchmarks.toy_verification.skipgram].map(
              (item) => (
                <div
                  key={item.architecture}
                  className="p-4 rounded-lg bg-[#FAFAFA] dark:bg-[#0B0F17] border border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {item.architecture}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      1 full forward pass, cross-entropy loss, backprop, &amp; SGD step
                    </div>
                  </div>
                  <div className="tabular-metric text-sm text-right shrink-0">
                    <span className="text-slate-500">{item.initial_loss.toFixed(4)}</span>
                    <span className="text-slate-400 mx-1.5">→</span>
                    <span className="font-bold text-[#059669] dark:text-emerald-400">
                      {item.post_update_loss.toFixed(4)}
                    </span>
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </div>
    </section>
  );
};
