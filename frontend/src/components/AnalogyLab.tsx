import React, { useEffect, useState } from 'react';
import { ArrowRight, Equal, Minus, Plus } from 'lucide-react';
import { AnalogyResponse, VocabResponse, apiClient } from '../api/client';
import { formatScore } from '../constants/domains';

interface AnalogyLabProps {
  vocab: VocabResponse | null;
  onExploreSkill: (skill: string) => void;
}

const SCENARIO_PRESETS = [
  {
    title: 'Frontend → Backend',
    a: 'react',
    b: 'javascript',
    c: 'python',
  },
  {
    title: 'Mobile Cross-Platform',
    a: 'kotlin',
    b: 'android',
    c: 'ios',
  },
  {
    title: 'Cloud → Database',
    a: 'aws',
    b: 'cloud',
    c: 'database',
  },
  {
    title: 'ML → Web Ecosystem',
    a: 'pytorch',
    b: 'python',
    c: 'javascript',
  },
];

export const AnalogyLab: React.FC<AnalogyLabProps> = ({ vocab, onExploreSkill }) => {
  const [termA, setTermA] = useState('react');
  const [termB, setTermB] = useState('javascript');
  const [termC, setTermC] = useState('python');
  const [result, setResult] = useState<AnalogyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const runAnalogy = async (a: string, b: string, c: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getAnalogy([a.trim(), c.trim()], [b.trim()], 5);
      setResult(res);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'Analogy query failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runAnalogy('react', 'javascript', 'python');
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runAnalogy(termA, termB, termC);
  };

  const applyScenario = (p: (typeof SCENARIO_PRESETS)[number]) => {
    setTermA(p.a);
    setTermB(p.b);
    setTermC(p.c);
    runAnalogy(p.a, p.b, p.c);
  };

  return (
    <section id="analogy" className="py-12 border-b border-[#E5E7EB] dark:border-slate-800/80 space-y-6">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB] dark:text-blue-400">
          03 · Vector Arithmetic
        </span>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white mt-1">
          Skill Analogy Calculator
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Compute linear semantic offsets (<code className="font-mono text-xs">a − b + c</code>) across both learned Word2Vec spaces.
        </p>
      </div>

      {/* Preset Scenario Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {SCENARIO_PRESETS.map((p) => {
          const isSelected = termA === p.a && termB === p.b && termC === p.c;
          return (
            <button
              key={p.title}
              type="button"
              onClick={() => applyScenario(p)}
              className={`p-3.5 rounded-xl text-left border transition-all ${
                isSelected
                  ? 'bg-blue-50/70 border-[#2563EB] dark:bg-blue-950/30 dark:border-blue-500'
                  : 'bg-white dark:bg-[#111827] border-[#E5E7EB] dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                {p.title}
              </div>
              <div className="font-mono text-xs text-slate-500 dark:text-slate-400 mt-1">
                {p.a} − {p.b} + {p.c}
              </div>
            </button>
          );
        })}
      </div>

      {/* Horizontal Calculator Input Bar */}
      <div className="platform-card p-5">
        <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1.5 flex-1 min-w-[140px]">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Skill A (+)
            </label>
            <input
              list="analogy-autocomplete"
              value={termA}
              onChange={(e) => setTermA(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg bg-[#FAFAFA] dark:bg-[#0B0F17] border border-[#E5E7EB] dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
              placeholder="react"
            />
          </div>

          <div className="pb-2.5 text-slate-400">
            <Minus className="w-4 h-4" />
          </div>

          <div className="flex flex-col gap-1.5 flex-1 min-w-[140px]">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Skill B (−)
            </label>
            <input
              list="analogy-autocomplete"
              value={termB}
              onChange={(e) => setTermB(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg bg-[#FAFAFA] dark:bg-[#0B0F17] border border-[#E5E7EB] dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
              placeholder="javascript"
            />
          </div>

          <div className="pb-2.5 text-slate-400">
            <Plus className="w-4 h-4" />
          </div>

          <div className="flex flex-col gap-1.5 flex-1 min-w-[140px]">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Skill C (+)
            </label>
            <input
              list="analogy-autocomplete"
              value={termC}
              onChange={(e) => setTermC(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg bg-[#FAFAFA] dark:bg-[#0B0F17] border border-[#E5E7EB] dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
              placeholder="python"
            />
          </div>

          <div className="pb-2.5 text-slate-400 hidden sm:block">
            <Equal className="w-4 h-4" />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <span>{loading ? 'Solving...' : 'Solve Analogy'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <datalist id="analogy-autocomplete">
          {vocab?.curated_skills.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>

      {error && (
        <div className="platform-card p-4 border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-pulse">
          <div className="platform-card h-64 bg-slate-100 dark:bg-slate-800/40" />
          <div className="platform-card h-64 bg-slate-100 dark:bg-slate-800/40" />
        </div>
      )}

      {!loading && result && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              {
                key: 'cbow',
                title: 'CBOW (sg=0) Top-5 Results',
                barColor: 'bg-[#2563EB]',
                items: result.cbow,
              },
              {
                key: 'skipgram',
                title: 'Skip-Gram (sg=1) Top-5 Results',
                barColor: 'bg-[#059669]',
                items: result.skipgram,
              },
            ].map((panel) => (
              <div key={panel.key} className="platform-card overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {panel.title}
                  </h3>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    {termA} − {termB} + {termC}
                  </span>
                </div>

                <div className="divide-y divide-[#E5E7EB]/70 dark:divide-slate-800/80">
                  {panel.items.map((item, idx) => (
                    <button
                      key={item.word}
                      type="button"
                      onClick={() => onExploreSkill(item.word)}
                      className="w-full px-5 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors space-y-1.5 group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="tabular-metric text-xs text-slate-400 w-6">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="font-mono text-sm font-medium text-slate-800 dark:text-slate-100 group-hover:text-[#2563EB] dark:group-hover:text-blue-400 transition-colors">
                            {item.word}
                          </span>
                        </div>
                        <span className="tabular-metric text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {formatScore(item.score)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${panel.barColor}`}
                          style={{
                            width: `${Math.max(4, Math.min(100, item.score * 100))}%`,
                          }}
                        />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Note: Query tokens <code className="font-mono">{`{${termA}, ${termB}, ${termC}}`}</code> are excluded from output rankings per standard <code className="font-mono">3CosAdd</code> evaluation. Click any predicted skill to inspect it in the Explorer.
          </p>
        </>
      )}
    </section>
  );
};
