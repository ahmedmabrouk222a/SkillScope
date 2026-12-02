import React, { useEffect, useState } from 'react';
import { Bookmark, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { JobMatchItem, apiClient } from '../api/client';
import { getDomainColor } from '../constants/domains';
import { useUserStack } from '../context/UserStackContext';

interface JobExplorerPageProps {
  onOpenJob: (jobId: number) => void;
}

const DOMAINS = ['All', 'Backend', 'Frontend', 'AI / ML / Data', 'DevOps / Cloud', 'Databases', 'Mobile'];
const SENIORITY_FILTERS = ['All', 'Junior / Entry', 'Mid-Level', 'Senior', 'Lead / Staff'];
const WORK_MODE_FILTERS = ['All', 'Remote', 'Hybrid'];

export const JobExplorerPage: React.FC<JobExplorerPageProps> = ({ onOpenJob }) => {
  const { currentSkills, toggleSavedJob, isJobSaved } = useUserStack();
  const [query, setQuery] = useState('scalable backend python docker');
  const [domain, setDomain] = useState('All');
  const [seniority, setSeniority] = useState('All');
  const [workMode, setWorkMode] = useState('All');
  const [rankByStack, setRankByStack] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [jobs, setJobs] = useState<JobMatchItem[]>([]);
  const [loading, setLoading] = useState(true);

  const pageSize = 12;

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      apiClient
        .searchJobs({
          q: query,
          domain,
          seniority,
          workMode,
          skills: currentSkills,
          rankByStack,
          page,
          pageSize,
        })
        .then((res) => {
          setJobs(res.jobs);
          setTotal(res.total);
        })
        .catch(() => {
          setJobs([]);
          setTotal(0);
        })
        .finally(() => setLoading(false));
    }, 180);
    return () => clearTimeout(timer);
  }, [query, domain, seniority, workMode, currentSkills, rankByStack, page]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          Semantic Job Explorer
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Search 20,000 indexed engineering roles filtered by domain, seniority level, and remote/hybrid work mode.
        </p>
      </div>

      {/* Search & Multi-Facet Filter Bar */}
      <div className="saas-card p-4 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Describe ideal role or stack (e.g. scalable backend python docker, react typescript)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#FAFAFA] dark:bg-[#09090B] border border-[#E5E7EB] dark:border-white/[0.1] text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setRankByStack((v) => !v);
              setPage(1);
            }}
            className={`px-4 py-2.5 rounded-lg border text-xs font-semibold transition-colors shrink-0 ${
              rankByStack
                ? 'bg-emerald-50 border-emerald-200 text-[#059669] dark:bg-emerald-950/40 dark:border-emerald-800/60 dark:text-emerald-300'
                : 'bg-white dark:bg-[#09090B] border-[#E5E7EB] dark:border-white/[0.1] text-slate-600 dark:text-slate-300'
            }`}
          >
            {rankByStack ? '✓ Ranked by My Stack Match' : 'Rank by My Stack Match'}
          </button>
        </div>

        {/* Domain Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-400 mr-1">Domain:</span>
            {DOMAINS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setDomain(d);
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                  domain === d
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'bg-white dark:bg-[#09090B] border-[#E5E7EB] dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:border-slate-400'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
          <span className="tabular-metric text-xs text-slate-500">
            {total.toLocaleString()} roles matched
          </span>
        </div>

        {/* Seniority & Work Mode Pills */}
        <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#E5E7EB] dark:border-white/[0.06]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-400 mr-1">Seniority:</span>
            {SENIORITY_FILTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setSeniority(s);
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                  seniority === s
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white'
                    : 'bg-[#FAFAFA] dark:bg-[#09090B] border-[#E5E7EB] dark:border-white/[0.08] text-slate-600 dark:text-slate-300'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-400 mr-1">Work Mode:</span>
            {WORK_MODE_FILTERS.map((wm) => (
              <button
                key={wm}
                type="button"
                onClick={() => {
                  setWorkMode(wm);
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                  workMode === wm
                    ? 'bg-[#059669] text-white border-[#059669]'
                    : 'bg-[#FAFAFA] dark:bg-[#09090B] border-[#E5E7EB] dark:border-white/[0.08] text-slate-600 dark:text-slate-300'
                }`}
              >
                {wm}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Job Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="saas-card h-52 bg-slate-100 dark:bg-slate-800/40" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className="saas-card p-10 text-center text-sm text-slate-500">
          No jobs matched those filters. Try resetting Seniority or Work Mode filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {jobs.map((job) => {
            const saved = isJobSaved(job.id);
            return (
              <div
                key={job.id}
                className="saas-card p-5 flex flex-col justify-between gap-4 hover:border-[#2563EB]/60 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: getDomainColor(job.primary_domain) }} />
                        {job.primary_domain}
                      </span>
                      {job.seniority && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                          {job.seniority}
                        </span>
                      )}
                      {job.work_mode === 'Remote' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-blue-50 text-[#2563EB] dark:bg-blue-950/50 dark:text-blue-300">
                          Remote
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {job.match_score !== null && (
                        <span className="tabular-metric px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-[#059669] border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60">
                          {job.match_score.toFixed(0)}%
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          toggleSavedJob({
                            id: job.id,
                            title: job.title,
                            primary_domain: job.primary_domain,
                            match_score: job.match_score,
                          })
                        }
                        aria-label="Bookmark job"
                        className={`p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 ${
                          saved ? 'text-[#2563EB]' : 'text-slate-400'
                        }`}
                      >
                        <Bookmark className="w-3.5 h-3.5" fill={saved ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  </div>

                  <button type="button" onClick={() => onOpenJob(job.id)} className="text-left block w-full group">
                    <h3 className="text-sm font-bold text-slate-950 dark:text-white group-hover:text-[#2563EB] dark:group-hover:text-blue-400 line-clamp-2 transition-colors">
                      {job.title}
                    </h3>
                    {job.company && <div className="text-xs text-slate-500 mt-0.5">{job.company}</div>}
                  </button>

                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed">
                    {job.snippet}
                  </p>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#E5E7EB] dark:border-white/[0.06]">
                  <div className="flex flex-wrap gap-1.5">
                    {job.matched_skills.slice(0, 4).map((s) => (
                      <span key={s} className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-[#059669] dark:text-emerald-300 font-mono text-[10px]">
                        ✓ {s}
                      </span>
                    ))}
                    {job.missing_skills.slice(0, 3).map((s) => (
                      <span key={s} className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 font-mono text-[10px]">
                        + {s}
                      </span>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenJob(job.id)}
                    className="w-full py-1.5 rounded-lg bg-[#FAFAFA] dark:bg-[#09090B] hover:border-[#2563EB] border border-[#E5E7EB] dark:border-white/[0.08] text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    Inspect Full Role
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {total > pageSize && (
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3.5 py-2 rounded-lg saas-card text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </button>
          <span className="tabular-metric text-xs text-slate-500">
            Page {page} of {totalPages.toLocaleString()}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3.5 py-2 rounded-lg saas-card text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
