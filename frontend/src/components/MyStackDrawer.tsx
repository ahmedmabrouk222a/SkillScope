import React, { useEffect, useState } from 'react';
import { ArrowRight, Bookmark, Check, Download, FileCode2, FileText, Trash2, X } from 'lucide-react';
import { PhasedRoadmapResponse, VocabResponse, apiClient } from '../api/client';
import { useUserStack } from '../context/UserStackContext';
import { SkillAutocompleteInput } from './SkillAutocompleteInput';

interface MyStackDrawerProps {
  open: boolean;
  onClose: () => void;
  vocab: VocabResponse | null;
  onOpenJob: (jobId: number) => void;
  onNavigateCv: () => void;
}

export const MyStackDrawer: React.FC<MyStackDrawerProps> = ({
  open,
  onClose,
  vocab,
  onOpenJob,
  onNavigateCv,
}) => {
  const {
    currentSkills,
    roadmapSkills,
    targetRole,
    savedJobs,
    addSkill,
    removeSkill,
    removeFromRoadmap,
    promoteRoadmapSkill,
    toggleSavedJob,
    exportRoadmapMarkdown,
    exportRoadmapJson,
  } = useUserStack();

  const [phased, setPhased] = useState<PhasedRoadmapResponse | null>(null);
  const [loadingPhased, setLoadingPhased] = useState(false);

  useEffect(() => {
    if (!open || roadmapSkills.length === 0) {
      if (roadmapSkills.length === 0) setPhased(null);
      return;
    }
    let active = true;
    setLoadingPhased(true);
    apiClient
      .generateRoadmap(currentSkills, roadmapSkills, targetRole ?? undefined)
      .then((res) => {
        if (active) setPhased(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingPhased(false);
      });
    return () => {
      active = false;
    };
  }, [open, currentSkills, roadmapSkills, targetRole]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-full max-w-lg bg-white dark:bg-[#111827] border-l border-[#E5E7EB] dark:border-white/[0.1] h-full flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b border-[#E5E7EB] dark:border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-950 dark:text-white">
              My Skill Stack &amp; Phased Roadmap
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {targetRole ? `Target Track: ${targetRole} · ` : ''}Saved locally in browser
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Active Stack */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Current Stack ({currentSkills.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateCv();
                }}
                className="text-xs font-medium text-[#2563EB] dark:text-blue-400 inline-flex items-center gap-1 hover:underline"
              >
                Analyze Gaps <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <SkillAutocompleteInput
              vocab={vocab}
              existing={currentSkills}
              onAdd={addSkill}
              placeholder="Add skill to your stack..."
            />

            <div className="flex flex-wrap gap-1.5">
              {currentSkills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs font-mono text-[#059669] dark:text-emerald-300"
                >
                  {skill}
                  <button
                    type="button"
                    onClick={() => removeSkill(skill)}
                    aria-label={`Remove ${skill}`}
                    className="hover:text-rose-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </section>

          {/* Phased Learning Roadmap */}
          <section className="space-y-3 pt-4 border-t border-[#E5E7EB] dark:border-white/[0.08]">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Phased Learning Roadmap ({roadmapSkills.length})
              </h3>
              {phased && (
                <span className="tabular-metric text-[11px] font-mono text-slate-500">
                  Base: {phased.baseline_jobs.toLocaleString()} jobs
                </span>
              )}
            </div>

            {roadmapSkills.length === 0 ? (
              <div className="p-3.5 rounded-lg saas-subcard text-xs text-slate-500 dark:text-slate-400">
                Queue missing skills from the CV Analyzer, Role Comparator, or Skill Map to organize them into Phase 1–3 study milestones.
              </div>
            ) : loadingPhased && !phased ? (
              <div className="h-36 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
            ) : phased ? (
              <div className="space-y-3">
                {phased.phases.map((phase) =>
                  phase.skills.length === 0 ? null : (
                    <div key={phase.phase} className="p-3.5 rounded-xl saas-subcard space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            {phase.title}
                          </div>
                          <div className="text-[11px] text-slate-500">{phase.subtitle}</div>
                        </div>
                        <span className="tabular-metric px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-300 shrink-0">
                          {phase.cumulative_unlocked_jobs.toLocaleString()} jobs reach
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        {phase.skills.map((item) => (
                          <div
                            key={item.skill}
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/[0.08] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                                {item.skill}
                              </span>
                              <span className="ml-2 text-[10px] text-slate-400 tabular-metric">
                                {item.market_share_pct}% mkt · aff {item.similarity_to_stack.toFixed(2)}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => promoteRoadmapSkill(item.skill)}
                                className="px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-[#059669] dark:text-emerald-300 text-[10px] font-semibold inline-flex items-center gap-1"
                              >
                                <Check className="w-3 h-3" />
                                Learned
                              </button>
                              <button
                                type="button"
                                onClick={() => removeFromRoadmap(item.skill)}
                                aria-label={`Remove ${item.skill}`}
                                className="p-1 text-slate-400 hover:text-rose-500"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                )}
              </div>
            ) : null}
          </section>

          {/* Saved Jobs */}
          <section className="space-y-2.5 pt-4 border-t border-[#E5E7EB] dark:border-white/[0.08]">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Bookmark className="w-3.5 h-3.5" />
              Bookmarked Roles ({savedJobs.length})
            </h3>
            {savedJobs.length === 0 ? (
              <p className="text-xs text-slate-400">No bookmarked roles yet.</p>
            ) : (
              <div className="space-y-2">
                {savedJobs.map((job) => (
                  <div key={job.id} className="p-3 rounded-lg saas-subcard flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenJob(job.id);
                      }}
                      className="text-left group flex-1 min-w-0"
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-white group-hover:text-[#2563EB] truncate">
                        {job.title}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 tabular-metric">
                        {job.primary_domain}
                        {job.match_score !== null ? ` · ${job.match_score}% match` : ''}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSavedJob(job)}
                      aria-label="Remove bookmark"
                      className="p-1 text-slate-400 hover:text-rose-500 shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="p-4 border-t border-[#E5E7EB] dark:border-white/[0.08] bg-[#FAFAFA] dark:bg-[#09090B] space-y-2">
          <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" />
            Export Phased Study Plan
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => exportRoadmapMarkdown(phased)}
              className="py-2 px-3 rounded-lg bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/[0.1] hover:border-[#2563EB] text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5 text-[#2563EB]" />
              Markdown (.md)
            </button>
            <button
              type="button"
              onClick={() => exportRoadmapJson(phased)}
              className="py-2 px-3 rounded-lg bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/[0.1] hover:border-[#059669] text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5"
            >
              <FileCode2 className="w-3.5 h-3.5 text-[#059669]" />
              JSON (.json)
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
};
