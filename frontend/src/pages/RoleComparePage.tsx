import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Plus } from 'lucide-react';
import { RoleCompareResponse, apiClient } from '../api/client';
import { getDomainColor } from '../constants/domains';
import { useUserStack } from '../context/UserStackContext';

const ROLE_OPTIONS = [
  'Backend Engineer',
  'Frontend Engineer',
  'Full-Stack Engineer',
  'AI / ML Engineer',
  'Data Engineer & Analytics',
  'DevOps & Cloud',
  'Mobile Engineer',
  'QA & Security',
];

const QUICK_PAIRS = [
  { a: 'AI / ML Engineer', b: 'Data Engineer & Analytics' },
  { a: 'Backend Engineer', b: 'DevOps & Cloud' },
  { a: 'Frontend Engineer', b: 'Full-Stack Engineer' },
];

export const RoleComparePage: React.FC = () => {
  const { currentSkills, addRoadmapSkills } = useUserStack();
  const [roleA, setRoleA] = useState('AI / ML Engineer');
  const [roleB, setRoleB] = useState('Data Engineer & Analytics');
  const [data, setData] = useState<RoleCompareResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [adopted, setAdopted] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setAdopted(false);
    apiClient
      .compareRoles(roleA, roleB)
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [roleA, roleB]);

  const currentSet = new Set(currentSkills);

  const handleAdopt = () => {
    if (!data) return;
    addRoadmapSkills(data.target_role_roadmap_skills, data.role_b.role);
    setAdopted(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Role Archetype Comparator
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Compare engineering career tracks side-by-side across 20,000 job postings: volume, remote ratio, seniority split, and shared vs. differentiating skills.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_PAIRS.map((p) => (
            <button
              key={`${p.a}-${p.b}`}
              type="button"
              onClick={() => {
                setRoleA(p.a);
                setRoleB(p.b);
              }}
              className="px-2.5 py-1.5 rounded-lg saas-card text-[11px] font-medium hover:border-[#2563EB] transition-colors"
            >
              {p.a.split(' ')[0]} vs. {p.b.split(' ')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Role Selectors */}
      <div className="saas-card p-5 flex flex-wrap items-center gap-4">
        <div className="flex-1 min-w-[210px] space-y-1">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
            Current / Baseline Role (A)
          </label>
          <select
            value={roleA}
            onChange={(e) => setRoleA(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg bg-[#FAFAFA] dark:bg-[#09090B] border border-[#E5E7EB] dark:border-white/[0.1] text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#2563EB]"
          >
            {ROLE_OPTIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <ArrowRight className="w-5 h-5 text-slate-400 mt-5 hidden sm:block" />

        <div className="flex-1 min-w-[210px] space-y-1">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
            Target Role (B)
          </label>
          <select
            value={roleB}
            onChange={(e) => setRoleB(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg bg-[#FAFAFA] dark:bg-[#09090B] border border-[#E5E7EB] dark:border-white/[0.1] text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#059669]"
          >
            {ROLE_OPTIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        {data && (
          <button
            type="button"
            onClick={handleAdopt}
            className={`mt-5 px-4 py-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              adopted
                ? 'bg-emerald-50 text-[#059669] border border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-800/60 dark:text-emerald-300'
                : 'bg-[#059669] hover:bg-emerald-700 text-white'
            }`}
          >
            {adopted ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {adopted ? `Adopted ${data.role_b.role} Roadmap` : `Adopt Target Role Roadmap`}
          </button>
        )}
      </div>

      {loading || !data ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-pulse">
          <div className="saas-card h-72 bg-slate-100 dark:bg-slate-800/40" />
          <div className="saas-card h-72 bg-slate-100 dark:bg-slate-800/40" />
        </div>
      ) : (
        <>
          {/* Volume, Remote %, & Seniority Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              { prof: data.role_a, accent: 'text-[#2563EB] dark:text-blue-400', bar: 'bg-[#2563EB]', tag: 'Role A' },
              { prof: data.role_b, accent: 'text-[#059669] dark:text-emerald-400', bar: 'bg-[#059669]', tag: 'Role B (Target)' },
            ].map(({ prof, accent, bar, tag }) => (
              <div key={tag} className="saas-card p-5 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {tag}
                    </span>
                    <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                      {prof.role}
                    </h2>
                  </div>
                  <div className="text-right">
                    <div className={`tabular-metric text-xl font-extrabold ${accent}`}>
                      {prof.job_count.toLocaleString()} jobs
                    </div>
                    <div className="tabular-metric text-xs text-slate-500">
                      {prof.market_share_pct}% of market · {prof.remote_pct}% Remote
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-[#E5E7EB] dark:border-white/[0.06]">
                  <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Seniority Distribution
                  </div>
                  {prof.seniority_distribution.map((s) => (
                    <div key={s.level} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-600 dark:text-slate-300">{s.level}</span>
                        <span className="tabular-metric font-semibold text-slate-900 dark:text-white">
                          {s.pct}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className={`h-full rounded-full ${bar}`} style={{ width: `${s.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Shared Core Skills vs Unique Differentiators */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Shared Core Skills (6 cols) */}
            <div className="lg:col-span-6 saas-card overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E5E7EB] dark:border-white/[0.08]">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Shared Core Skills ({data.shared_core_skills.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Transferable overlap appearing in top requirements of both tracks.
                </p>
              </div>
              <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.06]">
                {data.shared_core_skills.map((s) => (
                  <div key={s.skill} className="px-5 py-2.5 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: getDomainColor(s.domain) }}
                      />
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {s.skill}
                      </span>
                      {currentSet.has(s.skill) && (
                        <span className="text-[10px] text-[#059669] font-semibold">✓ In Stack</span>
                      )}
                    </div>
                    <div className="tabular-metric flex items-center gap-4 text-slate-500">
                      <span>A: <strong className="text-[#2563EB]">{s.role_a_share_pct}%</strong></span>
                      <span>B: <strong className="text-[#059669]">{s.role_b_share_pct}%</strong></span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Unique Differentiators (6 cols) */}
            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { title: `Unique to ${data.role_a.role}`, items: data.unique_to_a, badge: 'text-[#2563EB]' },
                { title: `Unique to ${data.role_b.role}`, items: data.unique_to_b, badge: 'text-[#059669]' },
              ].map((col) => (
                <div key={col.title} className="saas-card p-4 space-y-3">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                    {col.title}
                  </h3>
                  <div className="space-y-1.5">
                    {col.items.map((item) => (
                      <div
                        key={item.skill}
                        className="px-2.5 py-2 rounded-lg saas-subcard flex items-center justify-between text-xs font-mono"
                      >
                        <span className="text-slate-800 dark:text-slate-200">{item.skill}</span>
                        <span className={`tabular-metric font-semibold ${col.badge}`}>
                          {item.share_pct}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
