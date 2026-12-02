import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Plus } from 'lucide-react';
import { StackTranslationResponse, VocabResponse, apiClient } from '../api/client';
import { getDomainColor } from '../constants/domains';
import { useUserStack } from '../context/UserStackContext';

interface StackTranslatorPageProps {
  vocab: VocabResponse | null;
}

const DOMAIN_OPTIONS = [
  'Frontend',
  'Backend',
  'AI / ML / Data',
  'DevOps / Cloud',
  'Databases',
  'Mobile',
];

const QUICK_TRANSITIONS = [
  { label: 'Frontend → Backend', skill: 'react', from: 'Frontend', to: 'Backend' },
  { label: 'Backend → AI / ML', skill: 'python', from: 'Backend', to: 'AI / ML / Data' },
  { label: 'Mobile → Frontend', skill: 'kotlin', from: 'Mobile', to: 'Frontend' },
  { label: 'DevOps → Databases', skill: 'docker', from: 'DevOps / Cloud', to: 'Databases' },
];

export const StackTranslatorPage: React.FC<StackTranslatorPageProps> = ({ vocab }) => {
  const { currentSkills, roadmapSkills, addToRoadmap } = useUserStack();
  const [skill, setSkill] = useState('react');
  const [fromDomain, setFromDomain] = useState('Frontend');
  const [toDomain, setToDomain] = useState('Backend');
  const [result, setResult] = useState<StackTranslationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const runTranslate = async (s: string, fromD: string, toD: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.translateStack(s.trim(), fromD, toD);
      setResult(res);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runTranslate('react', 'Frontend', 'Backend');
  }, []);

  const currentSet = new Set(currentSkills);
  const roadmapSet = new Set(roadmapSkills);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Stack &amp; Role Translator
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Map your existing expertise onto an adjacent engineering track using domain-anchored vector analogies.
        </p>
      </div>

      {/* Quick Transitions */}
      <div className="flex flex-wrap gap-2">
        {QUICK_TRANSITIONS.map((t) => {
          const active = skill === t.skill && fromDomain === t.from && toDomain === t.to;
          return (
            <button
              key={t.label}
              type="button"
              onClick={() => {
                setSkill(t.skill);
                setFromDomain(t.from);
                setToDomain(t.to);
                runTranslate(t.skill, t.from, t.to);
              }}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                active
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-white dark:bg-[#111827] border-[#E5E7EB] dark:border-white/[0.08] text-slate-700 dark:text-slate-300 hover:border-[#2563EB]'
              }`}
            >
              {t.label} ({t.skill})
            </button>
          );
        })}
      </div>

      {/* Interactive Sentence Builder */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runTranslate(skill, fromDomain, toDomain);
        }}
        className="saas-card p-5 flex flex-wrap items-center gap-3 text-sm"
      >
        <span className="text-slate-600 dark:text-slate-400 font-medium">I know</span>

        <input
          list="translator-skills-list"
          value={skill}
          onChange={(e) => setSkill(e.target.value)}
          className="w-36 px-3 py-2 rounded-lg bg-[#FAFAFA] dark:bg-[#09090B] border border-[#E5E7EB] dark:border-white/[0.1] font-mono text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#2563EB]"
        />
        <datalist id="translator-skills-list">
          {(vocab?.tracked_skills ?? vocab?.curated_skills ?? []).map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>

        <span className="text-slate-600 dark:text-slate-400 font-medium">in</span>

        <select
          value={fromDomain}
          onChange={(e) => setFromDomain(e.target.value)}
          className="px-3 py-2 rounded-lg bg-[#FAFAFA] dark:bg-[#09090B] border border-[#E5E7EB] dark:border-white/[0.1] text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#2563EB]"
        >
          {DOMAIN_OPTIONS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <span className="text-slate-600 dark:text-slate-400 font-medium">
          — what should I learn for
        </span>

        <select
          value={toDomain}
          onChange={(e) => setToDomain(e.target.value)}
          className="px-3 py-2 rounded-lg bg-[#FAFAFA] dark:bg-[#09090B] border border-[#E5E7EB] dark:border-white/[0.1] text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#2563EB]"
        >
          {DOMAIN_OPTIONS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <button
          type="submit"
          disabled={loading}
          className="ml-auto px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
        >
          <span>{loading ? 'Translating...' : 'Translate Stack'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </form>

      {error && (
        <div className="saas-card p-4 border-rose-300 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading && !result && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
          <div className="lg:col-span-8 saas-card h-72 bg-slate-100 dark:bg-slate-800/40" />
          <div className="lg:col-span-4 saas-card h-72 bg-slate-100 dark:bg-slate-800/40" />
        </div>
      )}

      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Equivalent Tools in Target Domain (8 cols) */}
          <div className="lg:col-span-8 saas-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5E7EB] dark:border-white/[0.08] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Equivalent Tools in {result.to_domain}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Analogous role &amp; paradigm match for{' '}
                  <code className="font-mono font-semibold">{result.source_skill}</code> ({result.from_domain})
                </p>
              </div>
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: getDomainColor(result.to_domain) }}
              />
            </div>

            <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.06]">
              {result.equivalent_skills.map((item, idx) => {
                const has = currentSet.has(item.skill);
                const queued = roadmapSet.has(item.skill);
                return (
                  <div
                    key={item.skill}
                    className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="tabular-metric text-xs text-slate-400 w-5">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                            {item.skill}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {item.rarity_tier}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-metric mt-0.5">
                          {item.market_share_pct}% market share · {item.job_count.toLocaleString()} jobs
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="tabular-metric text-xs font-bold text-[#059669] dark:text-emerald-400">
                        {item.match_pct.toFixed(0)}% match
                      </span>
                      <button
                        type="button"
                        disabled={has || queued}
                        onClick={() => addToRoadmap(item.skill)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                          has
                            ? 'bg-emerald-50 text-[#059669] border border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-800/60 dark:text-emerald-300'
                            : queued
                            ? 'bg-blue-50 text-[#2563EB] border border-blue-200 dark:bg-blue-950/40 dark:border-blue-800/60 dark:text-blue-300'
                            : 'bg-[#2563EB] hover:bg-blue-700 text-white'
                        }`}
                      >
                        {has || queued ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                        {has ? 'In Stack' : queued ? 'In Roadmap' : 'Roadmap'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Step-by-Step Bridge Skills (4 cols) */}
          <div className="lg:col-span-4 saas-card p-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Step-by-Step Bridge Skills
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Intermediate technologies connecting {result.source_skill} to {result.to_domain}.
              </p>
            </div>

            <div className="space-y-2.5">
              {result.bridge_skills.map((b, idx) => {
                const has = currentSet.has(b.skill);
                const queued = roadmapSet.has(b.skill);
                return (
                  <div
                    key={b.skill}
                    className="p-3 rounded-lg saas-subcard flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-metric text-[10px] font-bold text-slate-400">
                          STEP {idx + 1}
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                          {b.skill}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 tabular-metric">
                        {b.domain} · {b.market_share_pct}% demand
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={has || queued}
                      onClick={() => addToRoadmap(b.skill)}
                      className="px-2 py-1 rounded border border-[#E5E7EB] dark:border-white/[0.1] hover:border-[#2563EB] text-[11px] font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-60"
                    >
                      {has ? '✓ Stack' : queued ? '✓ Queued' : '+ Learn'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
