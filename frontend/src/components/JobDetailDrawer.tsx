import React, { useEffect, useState } from 'react';
import { Bookmark, Check, Plus, X } from 'lucide-react';
import { JobDetailResponse, apiClient } from '../api/client';
import { getDomainColor } from '../constants/domains';
import { useUserStack } from '../context/UserStackContext';

interface JobDetailDrawerProps {
  jobId: number | null;
  onClose: () => void;
  onSelectJob: (jobId: number) => void;
}

export const JobDetailDrawer: React.FC<JobDetailDrawerProps> = ({
  jobId,
  onClose,
  onSelectJob,
}) => {
  const { currentSkills, roadmapSkills, addToRoadmap, toggleSavedJob, isJobSaved } =
    useUserStack();
  const [detail, setDetail] = useState<JobDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (jobId === null) {
      setDetail(null);
      return;
    }
    let active = true;
    setLoading(true);
    apiClient
      .getJobDetail(jobId)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch(() => {
        if (active) setDetail(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [jobId]);

  if (jobId === null) return null;

  const userSet = new Set(currentSkills);
  const roadmapSet = new Set(roadmapSkills);
  const saved = isJobSaved(jobId);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-full max-w-2xl bg-white dark:bg-[#111827] border-l border-[#E5E7EB] dark:border-white/[0.1] h-full flex flex-col shadow-2xl">
        <div className="px-6 py-4 border-b border-[#E5E7EB] dark:border-white/[0.08] flex items-start justify-between gap-4">
          <div className="min-w-0">
            {detail ? (
              <>
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: getDomainColor(detail.primary_domain) }}
                    />
                    {detail.primary_domain}
                  </span>
                  {detail.company && (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {detail.company}
                    </span>
                  )}
                  <span className="text-[11px] font-mono text-slate-400">
                    #{detail.id}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-950 dark:text-white leading-snug">
                  {detail.title}
                </h2>
              </>
            ) : (
              <div className="h-6 w-64 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {detail && (
              <button
                type="button"
                onClick={() =>
                  toggleSavedJob({
                    id: detail.id,
                    title: detail.title,
                    primary_domain: detail.primary_domain,
                    match_score: null,
                  })
                }
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                  saved
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'bg-white dark:bg-slate-800 border-[#E5E7EB] dark:border-white/[0.1] text-slate-700 dark:text-slate-200 hover:border-[#2563EB]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                {saved ? 'Saved' : 'Save'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close job detail"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-24 rounded-lg bg-slate-100 dark:bg-slate-800" />
              <div className="h-64 rounded-lg bg-slate-100 dark:bg-slate-800" />
            </div>
          ) : detail ? (
            <>
              {/* Extracted Skills vs User Stack */}
              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Detected Skills ({detail.enriched_skills.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {detail.enriched_skills.map((s) => {
                    const has = userSet.has(s.skill);
                    const queued = roadmapSet.has(s.skill);
                    return (
                      <div
                        key={s.skill}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-mono ${
                          has
                            ? 'bg-emerald-50 border-emerald-200 text-[#059669] dark:bg-emerald-950/40 dark:border-emerald-800/60 dark:text-emerald-300'
                            : 'bg-amber-50/70 border-amber-200 text-amber-800 dark:bg-amber-950/30 dark:border-amber-800/50 dark:text-amber-300'
                        }`}
                      >
                        {has && <Check className="w-3 h-3" />}
                        <span>{s.skill}</span>
                        <span className="text-[10px] opacity-70 tabular-metric">
                          {s.market_share_pct}%
                        </span>
                        {!has && !queued && (
                          <button
                            type="button"
                            onClick={() => addToRoadmap(s.skill)}
                            title="Add to Learning Roadmap"
                            className="ml-0.5 p-0.5 rounded hover:bg-amber-200/60 dark:hover:bg-amber-900/60"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Full Job Description */}
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Full Role Description
                </div>
                <div className="p-4 rounded-xl saas-subcard text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap max-h-80 overflow-y-auto">
                  {detail.full_text}
                </div>
              </div>

              {/* Similar Roles */}
              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Top-5 Semantically Similar Roles
                </div>
                <div className="space-y-2">
                  {detail.similar_jobs.map((sim) => (
                    <button
                      key={sim.id}
                      type="button"
                      onClick={() => onSelectJob(sim.id)}
                      className="w-full p-3 rounded-lg saas-subcard hover:border-[#2563EB] text-left flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {sim.title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {sim.primary_domain} · {sim.extracted_skills?.slice(0, 4).join(', ')}
                        </div>
                      </div>
                      <span className="tabular-metric text-xs font-bold text-[#2563EB] dark:text-blue-400 shrink-0">
                        {sim.similarity_pct}% sim
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500">Could not load role details.</p>
          )}
        </div>
      </aside>
    </div>
  );
};
