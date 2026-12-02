import React, { useEffect, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { SkillIntelligenceCard, apiClient } from '../api/client';
import { getDomainColor } from '../constants/domains';
import { useUserStack } from '../context/UserStackContext';

interface SkillDetailModalProps {
  skill: string | null;
  onClose: () => void;
  onSelectSkill: (skill: string) => void;
}

export const SkillDetailModal: React.FC<SkillDetailModalProps> = ({
  skill,
  onClose,
  onSelectSkill,
}) => {
  const { currentSkills, roadmapSkills, addSkill, addToRoadmap } = useUserStack();
  const [card, setCard] = useState<SkillIntelligenceCard | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!skill) {
      setCard(null);
      return;
    }
    let active = true;
    setLoading(true);
    apiClient
      .getSkillCard(skill)
      .then((res) => {
        if (active) setCard(res);
      })
      .catch(() => {
        if (active) setCard(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [skill]);

  if (!skill) return null;

  const has = currentSkills.includes(skill);
  const queued = roadmapSkills.includes(skill);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-2xl bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/[0.1] rounded-2xl shadow-2xl overflow-hidden max-h-[88vh] flex flex-col">
        <div className="px-6 py-4 border-b border-[#E5E7EB] dark:border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xl font-bold text-slate-950 dark:text-white">
              {skill}
            </span>
            {card && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: getDomainColor(card.domain) }}
                />
                {card.domain} · {card.rarity_tier}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close skill modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {loading ? (
            <div className="h-56 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ) : card ? (
            <>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-lg saas-subcard">
                  <span className="text-slate-400 block">Market Share</span>
                  <span className="tabular-metric text-lg font-bold text-[#059669] dark:text-emerald-400">
                    {card.market_share_pct}%
                  </span>
                </div>
                <div className="p-3 rounded-lg saas-subcard">
                  <span className="text-slate-400 block">Job Postings</span>
                  <span className="tabular-metric text-lg font-bold text-slate-900 dark:text-white">
                    {card.job_count.toLocaleString()}
                  </span>
                </div>
                <div className="p-3 rounded-lg saas-subcard">
                  <span className="text-slate-400 block">Corpus Mentions</span>
                  <span className="tabular-metric text-lg font-bold text-slate-900 dark:text-white">
                    {card.corpus_count.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Seniority Breakdown */}
              {card.seniority_breakdown && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Seniority Demand Split
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {card.seniority_breakdown.map((s) => (
                      <div key={s.level} className="p-2.5 rounded-lg saas-subcard text-xs">
                        <div className="text-[11px] text-slate-500">{s.level}</div>
                        <div className="tabular-metric font-bold text-slate-900 dark:text-white mt-0.5">
                          {s.pct}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Dual-Metric: Substitutes vs Complements */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl saas-subcard space-y-2.5">
                  <div>
                    <div className="text-xs font-bold text-[#2563EB] dark:text-blue-400">
                      Substitutes (Skip-Gram Cosine)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Functionally interchangeable tools
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {(card.substitutes ?? []).map((sub) => (
                      <button
                        key={sub.skill}
                        type="button"
                        onClick={() => onSelectSkill(sub.skill)}
                        className="w-full px-2.5 py-1.5 rounded bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/[0.08] hover:border-[#2563EB] flex items-center justify-between text-xs font-mono"
                      >
                        <span className="text-slate-800 dark:text-slate-200">{sub.skill}</span>
                        <span className="tabular-metric text-[#2563EB] dark:text-blue-400 font-semibold">
                          cos {sub.cosine.toFixed(2)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl saas-subcard space-y-2.5">
                  <div>
                    <div className="text-xs font-bold text-[#059669] dark:text-emerald-400">
                      Paired Tools (Corpus NPMI)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Frequently co-required ecosystem companions
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {(card.complements ?? []).map((comp) => (
                      <button
                        key={comp.skill}
                        type="button"
                        onClick={() => onSelectSkill(comp.skill)}
                        className="w-full px-2.5 py-1.5 rounded bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/[0.08] hover:border-[#059669] flex items-center justify-between text-xs font-mono"
                      >
                        <span className="text-slate-800 dark:text-slate-200">{comp.skill}</span>
                        <span className="tabular-metric text-[#059669] dark:text-emerald-400 font-semibold">
                          NPMI {comp.npmi.toFixed(2)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-500">Skill intelligence unavailable.</p>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-[#E5E7EB] dark:border-white/[0.08] flex items-center justify-end gap-2.5 bg-[#FAFAFA] dark:bg-[#09090B]">
          <button
            type="button"
            disabled={has}
            onClick={() => addSkill(skill)}
            className="px-3.5 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs font-semibold text-[#059669] dark:text-emerald-300 inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            {has ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {has ? 'In My Stack' : 'Add to My Stack'}
          </button>
          <button
            type="button"
            disabled={has || queued}
            onClick={() => addToRoadmap(skill)}
            className="px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {queued ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {queued ? 'In Roadmap' : 'Add to Roadmap'}
          </button>
        </div>
      </div>
    </div>
  );
};
