import React, { useEffect, useMemo, useState } from 'react';
import { Check, Compass, Copy, Info, MapPin } from 'lucide-react';
import { NeighborItem, SimilarResponse, VocabResponse, apiClient } from '../api/client';
import { formatScore, getDomainColor } from '../constants/domains';

interface SimilarityExplorerProps {
  vocab: VocabResponse | null;
  selectedSkill: string;
  onSelectSkill: (skill: string) => void;
  onViewOnMap: (skill: string) => void;
}

const FALLBACK_SUGGESTIONS = ['python', 'react', 'docker', 'pytorch', 'postgresql', 'aws'];

export const SimilarityExplorer: React.FC<SimilarityExplorerProps> = ({
  vocab,
  selectedSkill,
  onSelectSkill,
  onViewOnMap,
}) => {
  const [topN, setTopN] = useState<number>(10);
  const [data, setData] = useState<SimilarResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [oovError, setOovError] = useState<string | null>(null);
  const [copiedToast, setCopiedToast] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setOovError(null);
    apiClient
      .getSimilar(selectedSkill, topN)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setData(null);
          setOovError(err instanceof Error ? err.message : 'Term not found in vocabulary.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedSkill, topN]);

  const domainLookup = useMemo(() => {
    const map: Record<string, string> = {};
    if (!vocab) return map;
    for (const [domain, skills] of Object.entries(vocab.categorized_skills)) {
      for (const s of skills) map[s] = domain;
    }
    return map;
  }, [vocab]);

  const consensusSet = useMemo(() => {
    if (!data) return new Set<string>();
    const cbowWords = new Set(data.cbow.neighbors.map((n) => n.word));
    const both = new Set<string>();
    for (const n of data.skipgram.neighbors) {
      if (cbowWords.has(n.word)) both.add(n.word);
    }
    return both;
  }, [data]);

  const closeAlternatives = useMemo(() => {
    if (!vocab) return FALLBACK_SUGGESTIONS;
    const q = selectedSkill.trim().toLowerCase();
    const matches = vocab.vocab.filter((w) => w.includes(q.slice(0, 3))).slice(0, 6);
    return matches.length > 0 ? matches : vocab.curated_skills.slice(0, 6);
  }, [vocab, selectedSkill]);

  const handleCopyVector = async () => {
    const vec = data?.skipgram.vector ?? data?.cbow.vector;
    if (!vec) return;
    await navigator.clipboard.writeText(JSON.stringify(vec));
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 2000);
  };

  const resolvedDomain = data?.domain ?? (data ? domainLookup[data.normalized_word] : null);
  const domainColor = getDomainColor(resolvedDomain);
  const isOnCuratedMap = Boolean(
    data && vocab?.curated_skills.includes(data.normalized_word)
  );

  return (
    <section id="explore" className="py-12 border-b border-[#E5E7EB] dark:border-slate-800/80 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB] dark:text-blue-400">
            01 · Nearest Neighbor Analysis
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white mt-1">
            Skill Similarity Explorer
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Side-by-side cosine similarity rankings from the learned input embedding matrix{' '}
            <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
              W ∈ ℝ^(V×100)
            </code>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="topn-select" className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Show:
          </label>
          <select
            id="topn-select"
            value={topN}
            onChange={(e) => setTopN(Number(e.target.value))}
            className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-slate-700 text-xs font-mono text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#2563EB]"
          >
            <option value={5}>Top 5</option>
            <option value={10}>Top 10</option>
            <option value={15}>Top 15</option>
          </select>
        </div>
      </div>

      {/* Toast Confirmation */}
      {copiedToast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xl text-xs font-medium flex items-center gap-2">
          <Check className="w-4 h-4 text-[#059669]" />
          Copied 100-D embedding vector JSON to clipboard
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="space-y-4 animate-pulse">
          <div className="platform-card h-20 bg-slate-100 dark:bg-slate-800/50" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="platform-card h-96 bg-slate-100 dark:bg-slate-800/50" />
            <div className="platform-card h-96 bg-slate-100 dark:bg-slate-800/50" />
          </div>
        </div>
      )}

      {/* Out-of-Vocabulary Friendly Empty State */}
      {!loading && oovError && (
        <div className="platform-card p-8 text-center space-y-4">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
            <Compass className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              &ldquo;{selectedSkill}&rdquo; is not in the indexed vocabulary
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {oovError} Tokens require at least 5 occurrences (<code className="font-mono">min_count=5</code>) across the 20k job postings. Try one of these skills:
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {closeAlternatives.map((alt) => (
              <button
                key={alt}
                type="button"
                onClick={() => onSelectSkill(alt)}
                className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 hover:border-[#2563EB] text-xs font-mono text-slate-700 dark:text-slate-200 transition-colors"
              >
                {alt}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Selected Skill Header + Side-by-Side Comparison */}
      {!loading && data && (
        <>
          <div className="platform-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 sm:gap-5">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Selected Skill
                </div>
                <div className="flex items-center gap-2.5 mt-0.5">
                  <span className="text-xl font-bold font-mono text-slate-950 dark:text-white">
                    {data.normalized_word}
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: domainColor }}
                    />
                    {resolvedDomain ?? 'Corpus Skill'}
                  </span>
                </div>
              </div>

              <div className="hidden sm:block h-9 w-px bg-[#E5E7EB] dark:bg-slate-800" />

              <div className="flex flex-wrap items-center gap-5 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Postings Freq</span>
                  <span className="tabular-metric font-semibold text-sm text-slate-900 dark:text-slate-100">
                    {data.frequency.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">CBOW ‖w‖₂</span>
                  <span className="tabular-metric font-semibold text-sm text-slate-900 dark:text-slate-100">
                    {formatScore(data.cbow.vector_norm)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Skip-Gram ‖w‖₂</span>
                  <span className="tabular-metric font-semibold text-sm text-slate-900 dark:text-slate-100">
                    {formatScore(data.skipgram.vector_norm)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Consensus</span>
                  <span className="tabular-metric font-semibold text-sm text-[#059669] dark:text-emerald-400">
                    {consensusSet.size} / {data.topn}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {(data.skipgram.vector || data.cbow.vector) && (
                <button
                  type="button"
                  onClick={handleCopyVector}
                  className="px-3.5 py-2 rounded-lg bg-white dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  Copy 100-D Vector
                </button>
              )}

              {isOnCuratedMap && (
                <button
                  type="button"
                  onClick={() => onViewOnMap(data.normalized_word)}
                  className="px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  View on t-SNE Map
                </button>
              )}
            </div>
          </div>

          {/* Side-by-Side CBOW vs Skip-Gram Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[
              {
                key: 'cbow',
                title: 'CBOW (sg=0)',
                desc: 'Predicts center word from averaged surrounding context window',
                badge: 'Faster Training',
                badgeClass: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/60',
                barColor: 'bg-[#2563EB]',
                items: data.cbow.neighbors,
              },
              {
                key: 'skipgram',
                title: 'Skip-Gram (sg=1)',
                desc: 'Predicts surrounding context words from a single center word',
                badge: 'Stronger Rare Terms',
                badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
                barColor: 'bg-[#059669]',
                items: data.skipgram.neighbors,
              },
            ].map((panel) => (
              <div key={panel.key} className="platform-card overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {panel.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {panel.desc}
                    </p>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border shrink-0 ${panel.badgeClass}`}>
                    {panel.badge}
                  </span>
                </div>

                <div className="divide-y divide-[#E5E7EB]/70 dark:divide-slate-800/80">
                  {panel.items.map((item: NeighborItem, idx: number) => {
                    const isConsensus = consensusSet.has(item.word);
                    const pct = Math.max(4, Math.min(100, item.score * 100));
                    return (
                      <button
                        key={item.word}
                        type="button"
                        onClick={() => onSelectSkill(item.word)}
                        className="w-full px-5 py-3 flex items-center gap-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors text-left group"
                      >
                        <span className="tabular-metric text-xs text-slate-400 w-6 shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>

                        <div className="w-36 sm:w-44 shrink-0 flex items-center gap-2 min-w-0">
                          <span className="font-mono text-sm font-medium text-slate-800 dark:text-slate-100 group-hover:text-[#2563EB] dark:group-hover:text-blue-400 truncate transition-colors">
                            {item.word}
                          </span>
                          {isConsensus && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-[#059669] border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60 shrink-0">
                              Consensus
                            </span>
                          )}
                        </div>

                        <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${panel.barColor}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>

                        <span className="tabular-metric text-xs font-semibold text-slate-700 dark:text-slate-200 w-12 text-right shrink-0">
                          {formatScore(item.score)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <span>
              Click any neighbor row to pivot the explorer. Embeddings come from input matrix{' '}
              <code className="font-mono">W</code> (<code className="font-mono">W&apos;</code> discarded post-training), and{' '}
              <code className="font-mono">cos(a, b) = 0</code> reflects geometric orthogonality rather than guaranteed absence of semantic relation.
            </span>
          </div>
        </>
      )}
    </section>
  );
};
