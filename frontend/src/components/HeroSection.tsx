import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { BenchmarkResponse, VocabResponse } from '../api/client';
import { getDomainColor } from '../constants/domains';

interface HeroSectionProps {
  vocab: VocabResponse | null;
  benchmarks: BenchmarkResponse | null;
  selectedSkill: string;
  onSelectSkill: (skill: string, scrollToExplore?: boolean) => void;
  focusSignal: number;
}

const POPULAR_SKILLS = ['python', 'react', 'docker', 'pytorch', 'postgresql', 'catboost'];

export const HeroSection: React.FC<HeroSectionProps> = ({
  vocab,
  benchmarks,
  selectedSkill,
  onSelectSkill,
  focusSignal,
}) => {
  const [query, setQuery] = useState(selectedSkill);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setQuery(selectedSkill);
  }, [selectedSkill]);

  useEffect(() => {
    if (focusSignal > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 120);
    }
  }, [focusSignal]);

  const domainLookup = useMemo(() => {
    const map: Record<string, string> = {};
    if (!vocab) return map;
    for (const [domain, skills] of Object.entries(vocab.categorized_skills)) {
      for (const s of skills) map[s] = domain;
    }
    return map;
  }, [vocab]);

  const suggestions = useMemo(() => {
    if (!vocab) return [];
    const q = query.trim().toLowerCase();
    const curatedSet = new Set(vocab.curated_skills);
    const pool = Array.from(new Set([...vocab.curated_skills, ...vocab.vocab]));
    const filtered = q
      ? pool.filter((w) => w.toLowerCase().includes(q))
      : vocab.curated_skills;
    return filtered
      .sort((a, b) => {
        const aPrefix = q && a.startsWith(q) ? 0 : 1;
        const bPrefix = q && b.startsWith(q) ? 0 : 1;
        if (aPrefix !== bPrefix) return aPrefix - bPrefix;
        const aCurated = curatedSet.has(a) ? 0 : 1;
        const bCurated = curatedSet.has(b) ? 0 : 1;
        return aCurated - bCurated;
      })
      .slice(0, 9);
  }, [vocab, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [suggestions.length, query]);

  const triggerSearch = (skill: string) => {
    const cleaned = skill.trim();
    if (!cleaned) return;
    setQuery(cleaned);
    setIsOpen(false);
    onSelectSkill(cleaned, true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setIsOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (suggestions.length ? (prev + 1) % suggestions.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        suggestions.length ? (prev - 1 + suggestions.length) % suggestions.length : 0
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (isOpen && suggestions[activeIndex]) {
        triggerSearch(suggestions[activeIndex]);
      } else {
        triggerSearch(query);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      inputRef.current?.blur();
    }
  };

  const totalDocs = benchmarks?.corpus_stats.total_documents ?? 20000;
  const totalTokensM = benchmarks
    ? (benchmarks.corpus_stats.total_tokens / 1_000_000).toFixed(2)
    : '5.14';
  const vocabCount = vocab?.vocab_size ?? benchmarks?.corpus_stats.vocab_after_min_count ?? 14378;
  const vectorDim = benchmarks?.training_timing.hyperparameters.vector_size ?? 100;

  return (
    <section className="pt-10 pb-12 sm:pt-14 sm:pb-16 border-b border-[#E5E7EB] dark:border-slate-800/80">
      <div className="max-w-4xl mx-auto text-center space-y-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 dark:bg-blue-950/50 dark:border-blue-800/60 dark:text-blue-300 text-xs font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
          NLP Semantic Analysis · {totalDocs.toLocaleString()} Tech Job Descriptions
        </div>

        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-950 dark:text-white leading-[1.12]">
          Discover how tech skills relate across the software ecosystem.
        </h1>

        <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
          Explore semantic similarity, domain clusters, and vector analogies learned directly from{' '}
          {totalTokensM}M+ job description tokens using CBOW and Skip-Gram.
        </p>

        {/* Live Interactive Hero Search Box */}
        <div className="max-w-2xl mx-auto pt-2">
          <div className="relative">
            <div className="flex items-center bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-slate-700 rounded-xl shadow-sm focus-within:border-[#2563EB] focus-within:ring-4 focus-within:ring-blue-600/10 transition-all">
              <Search className="w-5 h-5 text-slate-400 ml-4 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onFocus={() => setIsOpen(true)}
                onBlur={() => setTimeout(() => setIsOpen(false), 160)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setIsOpen(true);
                }}
                onKeyDown={handleKeyDown}
                placeholder="Search any tech skill (e.g., python, c++, node.js, pytorch, catboost)..."
                className="w-full px-3.5 py-3.5 bg-transparent text-sm sm:text-base font-mono text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => triggerSearch(query)}
                className="mr-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
              >
                <span>Analyze</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {isOpen && suggestions.length > 0 && (
              <div className="absolute z-30 mt-2 w-full text-left rounded-xl bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-slate-700 shadow-xl overflow-hidden max-h-72 overflow-y-auto">
                {suggestions.map((item, idx) => {
                  const dom = domainLookup[item];
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={item}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onMouseDown={() => triggerSearch(item)}
                      className={`w-full px-4 py-2.5 text-sm flex items-center justify-between transition-colors ${
                        active
                          ? 'bg-blue-50 text-[#2563EB] dark:bg-slate-800 dark:text-blue-400'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <span className="font-mono font-medium">{item}</span>
                      {dom && (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: getDomainColor(dom) }}
                          />
                          {dom}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Popular Skill Tags */}
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">Popular:</span>
            {POPULAR_SKILLS.map((skill) => {
              const isCurrent = selectedSkill.toLowerCase() === skill;
              return (
                <button
                  key={skill}
                  type="button"
                  onClick={() => triggerSearch(skill)}
                  className={`px-3 py-1 rounded-full text-xs font-mono transition-colors border ${
                    isCurrent
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-[#E5E7EB] dark:border-slate-700 hover:border-[#2563EB] hover:text-[#2563EB] dark:hover:text-blue-400'
                  }`}
                >
                  {skill}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4-Column Key Stats Strip */}
        <div className="pt-6 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 text-left">
          {[
            {
              value: totalDocs.toLocaleString(),
              label: 'Job Postings Analyzed',
            },
            {
              value: `${totalTokensM}M`,
              label: 'Processed Tokens',
            },
            {
              value: vocabCount.toLocaleString(),
              label: 'Indexed Vocabulary',
            },
            {
              value: `${vectorDim}-Dim`,
              label: 'Vector Space (W)',
            },
          ].map((stat) => (
            <div key={stat.label} className="platform-card p-4 sm:p-5">
              <div className="tabular-metric text-xl sm:text-2xl font-bold text-slate-950 dark:text-white">
                {stat.value}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
