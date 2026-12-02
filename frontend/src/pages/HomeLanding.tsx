import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Check, FileSearch, Layers, Plus, Upload } from 'lucide-react';
import { MarketOverviewResponse, VocabResponse, apiClient } from '../api/client';
import { SkillAutocompleteInput } from '../components/SkillAutocompleteInput';
import { getDomainColor } from '../constants/domains';
import { useUserStack } from '../context/UserStackContext';

export type PageRoute =
  | 'dashboard'
  | 'cv'
  | 'jobs'
  | 'roles'
  | 'translator'
  | 'decoder'
  | 'map'
  | 'methodology';

interface HomeLandingProps {
  vocab: VocabResponse | null;
  onNavigate: (page: PageRoute) => void;
}

export const HomeLanding: React.FC<HomeLandingProps> = ({ vocab, onNavigate }) => {
  const { currentSkills, roadmapSkills, addSkill, removeSkill, addToRoadmap } = useUserStack();
  const [market, setMarket] = useState<MarketOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .getMarketOverview()
      .then(setMarket)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const currentSet = new Set(currentSkills);
  const roadmapSet = new Set(roadmapSkills);

  return (
    <div className="space-y-10">
      {/* Product Hero */}
      <section className="pt-4 pb-2 space-y-6">
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-[#2563EB] dark:bg-blue-950/50 dark:border-blue-800/60 dark:text-blue-300 text-xs font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
            Tech Labor Market Intelligence · {market ? market.total_jobs.toLocaleString() : '20,000'} Real Job Postings
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-950 dark:text-white leading-[1.12]">
            Turn 20,000 real tech job postings into your personal career roadmap.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
            Benchmark your resume against live industry demand, discover which next skills unlock the most roles, decode job requirements, and translate your stack across domains.
          </p>
        </div>

        {/* 3 Quick-Start Product Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Card 1: Upload Resume */}
          <div className="saas-card p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/60 flex items-center justify-center text-[#2563EB] dark:text-blue-400">
                <Upload className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-slate-950 dark:text-white">
                Upload Resume (PDF)
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Extract your tech skills automatically, compute domain readiness, and identify high-impact skill gaps.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('cv')}
              className="w-full py-2.5 px-4 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Analyze CV &amp; Gaps</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Card 2: Build Your Skill Stack */}
          <div className="saas-card p-5 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-center text-[#059669] dark:text-emerald-400">
                  <Layers className="w-4 h-4" />
                </div>
                <span className="tabular-metric text-xs font-semibold text-[#059669] dark:text-emerald-400">
                  {currentSkills.length} active
                </span>
              </div>
              <h2 className="text-base font-bold text-slate-950 dark:text-white">
                Build Your Skill Stack
              </h2>
              <SkillAutocompleteInput
                vocab={vocab}
                existing={currentSkills}
                onAdd={addSkill}
                placeholder="Type skill (e.g. react, aws)..."
              />
            </div>

            <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto pt-1">
              {currentSkills.map((skill) => (
                <button
                  key={skill}
                  type="button"
                  onClick={() => removeSkill(skill)}
                  title="Click to remove"
                  className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-[11px] font-mono text-[#059669] dark:text-emerald-300 hover:line-through"
                >
                  {skill} ×
                </button>
              ))}
            </div>
          </div>

          {/* Card 3: Decode a Job Post */}
          <div className="saas-card p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 border border-[#E5E7EB] dark:border-white/[0.1] flex items-center justify-center text-slate-700 dark:text-slate-300">
                <FileSearch className="w-4 h-4" />
              </div>
              <h2 className="text-base font-bold text-slate-950 dark:text-white">
                Decode a Job Post
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Paste any raw LinkedIn or company listing to split Core vs. Bonus requirements and compute your Fit Score.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('decoder')}
              className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Open JD Decoder</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Live Market Pulse */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-slate-950 dark:text-white">
              Live Market Pulse
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Skill demand and domain composition indexed across {market ? market.total_jobs.toLocaleString() : '20,000'} job descriptions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('jobs')}
            className="text-xs font-semibold text-[#2563EB] dark:text-blue-400 inline-flex items-center gap-1 hover:underline w-fit"
          >
            Browse all 20,000 roles <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {loading || !market ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-pulse">
            <div className="lg:col-span-7 saas-card h-80 bg-slate-100 dark:bg-slate-800/40" />
            <div className="lg:col-span-5 saas-card h-80 bg-slate-100 dark:bg-slate-800/40" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Top Demanded Skills Chart (7 cols) */}
            <div className="lg:col-span-7 saas-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Top In-Demand Skills (% of Job Postings)
                </h3>
                <span className="tabular-metric text-[11px] text-slate-500">
                  {market.tracked_skills_count} tracked skills
                </span>
              </div>

              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={market.top_demanded_skills.slice(0, 12)}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fill: '#64748B', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      unit="%"
                    />
                    <YAxis
                      type="category"
                      dataKey="skill"
                      width={96}
                      tick={{ fill: '#64748B', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(37, 99, 235, 0.06)' }}
                      contentStyle={{
                        backgroundColor: '#111827',
                        borderColor: 'rgba(255,255,255,0.12)',
                        borderRadius: '8px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                      formatter={(val: number, _name, item: any) => [
                        `${val}% (${item.payload.job_count.toLocaleString()} jobs)`,
                        'Market Share',
                      ]}
                    />
                    <Bar dataKey="market_share_pct" fill="#2563EB" radius={[0, 5, 5, 0]} barSize={16} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Domain Distribution + High-Leverage Niche Skills (5 cols) */}
            <div className="lg:col-span-5 space-y-5">
              <div className="saas-card p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Domain Share Across 20,000 Jobs
                </h3>
                <div className="space-y-2.5">
                  {market.domain_distribution.map((d) => (
                    <div key={d.domain} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: getDomainColor(d.domain) }}
                          />
                          {d.domain}
                        </span>
                        <span className="tabular-metric text-slate-500 dark:text-slate-400">
                          {d.share_pct}% ({d.job_count.toLocaleString()})
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, d.share_pct)}%`,
                            backgroundColor: getDomainColor(d.domain),
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="saas-card p-5 space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    High-Leverage Niche Skills
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Specialized tools with lower competition and focused role demand.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {market.niche_skills.slice(0, 10).map((item) => {
                    const has = currentSet.has(item.skill);
                    const queued = roadmapSet.has(item.skill);
                    return (
                      <button
                        key={item.skill}
                        type="button"
                        onClick={() => !has && addToRoadmap(item.skill)}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-mono inline-flex items-center gap-1.5 transition-colors ${
                          has
                            ? 'bg-emerald-50 border-emerald-200 text-[#059669] dark:bg-emerald-950/40 dark:border-emerald-800/60 dark:text-emerald-300'
                            : queued
                            ? 'bg-blue-50 border-blue-200 text-[#2563EB] dark:bg-blue-950/40 dark:border-blue-800/60 dark:text-blue-300'
                            : 'bg-[#FAFAFA] dark:bg-[#09090B] border-[#E5E7EB] dark:border-white/[0.08] text-slate-700 dark:text-slate-200 hover:border-[#2563EB]'
                        }`}
                        title={has ? 'In your stack' : queued ? 'In roadmap' : 'Click to add to Roadmap'}
                      >
                        {has ? (
                          <Check className="w-3 h-3" />
                        ) : !queued ? (
                          <Plus className="w-3 h-3 text-slate-400" />
                        ) : null}
                        <span>{item.skill}</span>
                        <span className="tabular-metric text-[10px] text-slate-400">
                          {item.job_count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
