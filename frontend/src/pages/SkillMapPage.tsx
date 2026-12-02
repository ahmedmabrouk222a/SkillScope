import React, { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { Check, Crosshair, Eye, EyeOff, Maximize2, Plus } from 'lucide-react';
import {
  EnrichedMapPoint,
  EnrichedMapResponse,
  SkillIntelligenceCard,
  apiClient,
} from '../api/client';
import { getDomainColor } from '../constants/domains';
import { useUserStack } from '../context/UserStackContext';

interface SkillMapPageProps {
  theme: 'light' | 'dark';
  onOpenSkillModal: (skill: string) => void;
}

export const SkillMapPage: React.FC<SkillMapPageProps> = ({ theme, onOpenSkillModal }) => {
  const { currentSkills, roadmapSkills, addSkill, addToRoadmap } = useUserStack();
  const [mode, setMode] = useState<'tsne' | 'synergy'>('tsne');
  const [perplexity, setPerplexity] = useState(15);
  const [showLabels, setShowLabels] = useState(true);
  const [hiddenDomains, setHiddenDomains] = useState<Set<string>>(new Set());
  const [spotlight, setSpotlight] = useState('');
  const [selectedWord, setSelectedWord] = useState<string>('python');
  const [data, setData] = useState<EnrichedMapResponse | null>(null);
  const [skillCard, setSkillCard] = useState<SkillIntelligenceCard | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      apiClient
        .getMap(perplexity)
        .then((res) => setData(res))
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 150);
    return () => clearTimeout(timer);
  }, [perplexity]);

  useEffect(() => {
    if (!selectedWord) return;
    let active = true;
    apiClient
      .getSkillCard(selectedWord)
      .then((res) => {
        if (active) setSkillCard(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedWord]);

  const pointsByDomain = useMemo(() => {
    if (!data) return {};
    const grouped: Record<string, EnrichedMapPoint[]> = {};
    for (const d of data.domains) {
      grouped[d] = data.points.filter((p) => p.domain === d);
    }
    return grouped;
  }, [data]);

  const maxJobs = useMemo(() => {
    if (!data?.points.length) return 5000;
    return Math.max(...data.points.map((p) => p.job_count), 100);
  }, [data]);

  const toggleDomain = (domain: string) => {
    setHiddenDomains((prev) => {
      const next = new Set(prev);
      if (next.has(domain)) next.delete(domain);
      else next.add(domain);
      return next;
    });
  };

  const isDark = theme === 'dark';
  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
  const axisColor = isDark ? '#334155' : '#CBD5E1';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const dotStroke = isDark ? '#09090B' : '#FFFFFF';
  const labelColor = isDark ? '#CBD5E1' : '#334155';

  const currentSet = new Set(currentSkills);
  const roadmapSet = new Set(roadmapSkills);
  const normSpotlight = spotlight.trim().toLowerCase();

  const renderNode = (color: string) => (props: any) => {
    const { cx, cy, payload } = props as {
      cx?: number;
      cy?: number;
      payload?: EnrichedMapPoint;
    };
    if (typeof cx !== 'number' || typeof cy !== 'number' || !payload) return <g />;

    const ratio = Math.sqrt(Math.max(0, payload.job_count) / maxJobs);
    const radius = 4.5 + ratio * 7.5;
    const isSel = selectedWord === payload.word;
    const isSpot = normSpotlight.length > 0 && payload.word.toLowerCase() === normSpotlight;
    const dimmed = normSpotlight.length > 0 && !payload.word.toLowerCase().includes(normSpotlight);

    return (
      <g
        opacity={dimmed ? 0.2 : 1}
        className="cursor-pointer"
        onClick={() => setSelectedWord(payload.word)}
      >
        {(isSel || isSpot) && (
          <circle
            cx={cx}
            cy={cy}
            r={radius + 5}
            fill="none"
            stroke="#2563EB"
            strokeWidth={1.75}
            strokeDasharray="3 2"
          />
        )}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill={color}
          fillOpacity={0.88}
          stroke={dotStroke}
          strokeWidth={1.5}
        />
        {(showLabels || isSel || isSpot) && !dimmed && (
          <text
            x={cx + radius + 4}
            y={cy + 3}
            fill={isSel || isSpot ? '#2563EB' : labelColor}
            fontSize={isSel || isSpot ? 11.5 : 10}
            fontWeight={isSel || isSpot ? 700 : 500}
            fontFamily="JetBrains Mono, monospace"
            pointerEvents="none"
          >
            {payload.word}
          </text>
        )}
      </g>
    );
  };

  // Compute radial SVG positions for Synergy Graph (Substitutes left, Complements right)
  const synergyLayout = useMemo(() => {
    if (!skillCard) return null;
    const cx = 360;
    const cy = 260;
    const subs = skillCard.substitutes?.slice(0, 6) ?? [];
    const comps = skillCard.complements?.slice(0, 6) ?? [];

    const positionedSubs = subs.map((s, idx) => {
      const span = Math.max(subs.length - 1, 1);
      const angle = Math.PI * 0.68 + (idx / span) * (Math.PI * 0.64);
      const dist = 185 - s.cosine * 45;
      return {
        ...s,
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist,
      };
    });

    const positionedComps = comps.map((c, idx) => {
      const span = Math.max(comps.length - 1, 1);
      const angle = -Math.PI * 0.32 + (idx / span) * (Math.PI * 0.64);
      const dist = 185 - c.npmi * 45;
      return {
        ...c,
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist,
      };
    });

    return { cx, cy, subs: positionedSubs, comps: positionedComps };
  }, [skillCard]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
            Skill Ecosystem &amp; Synergy Map
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Switch between 2D semantic clusters (node radius = market demand) and the Substitutes vs. Complements Synergy Graph.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-[#E5E7EB] dark:border-white/[0.08]">
            <button
              type="button"
              onClick={() => setMode('tsne')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                mode === 'tsne'
                  ? 'bg-white dark:bg-[#111827] text-[#2563EB] dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              2D Ecosystem Clusters (t-SNE)
            </button>
            <button
              type="button"
              onClick={() => setMode('synergy')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                mode === 'synergy'
                  ? 'bg-white dark:bg-[#111827] text-[#059669] dark:text-emerald-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Skill Synergy Graph (Cosine vs. PMI)
            </button>
          </div>

          {mode === 'tsne' && (
            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              className="px-3 py-1.5 rounded-lg saas-card text-xs font-medium inline-flex items-center gap-1.5"
            >
              {showLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {showLabels ? 'Labels' : 'Hidden'}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_350px] gap-6 items-start">
        {/* Left Canvas */}
        <div className="saas-card p-5 space-y-3">
          {mode === 'tsne' ? (
            <>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-mono tabular-metric">
                  {data ? `${data.n_samples} skills · perplexity=${data.perplexity_used} · node radius = demand` : 'Loading...'}
                </span>
                {loading && <span className="text-[#2563EB] font-mono">Updating...</span>}
              </div>

              <div className="h-[540px] w-full rounded-lg bg-[#FAFAFA] dark:bg-[#09090B] border border-[#E5E7EB] dark:border-white/[0.08] p-2">
                {data && (
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 20, right: 56, bottom: 16, left: 6 }}>
                      <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                      <XAxis type="number" dataKey="x" tick={{ fill: tickColor, fontSize: 10, fontFamily: 'JetBrains Mono' }} stroke={axisColor} tickLine={false} />
                      <YAxis type="number" dataKey="y" tick={{ fill: tickColor, fontSize: 10, fontFamily: 'JetBrains Mono' }} stroke={axisColor} tickLine={false} />
                      <ZAxis type="number" dataKey="job_count" range={[60, 320]} />
                      <Tooltip
                        cursor={{ strokeDasharray: '3 3', stroke: axisColor }}
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const pt = payload[0].payload as EnrichedMapPoint;
                          return (
                            <div className="rounded-lg bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-white/[0.12] px-3.5 py-2.5 shadow-lg text-xs space-y-1">
                              <div className="font-mono font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: getDomainColor(pt.domain) }} />
                                {pt.word}
                              </div>
                              <div className="text-slate-500">{pt.domain} · {pt.rarity_tier}</div>
                              <div className="tabular-metric font-semibold text-[#059669] dark:text-emerald-400">
                                {pt.market_share_pct}% demand ({pt.job_count.toLocaleString()} jobs)
                              </div>
                            </div>
                          );
                        }}
                      />
                      {data.domains.map((domain) => {
                        if (hiddenDomains.has(domain)) return null;
                        const pts = pointsByDomain[domain] ?? [];
                        if (!pts.length) return null;
                        const color = getDomainColor(domain);
                        return <Scatter key={domain} name={domain} data={pts} fill={color} shape={renderNode(color)} />;
                      })}
                    </ScatterChart>
                  </ResponsiveContainer>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Synergy Network for <code className="font-mono text-[#2563EB]">{selectedWord}</code>
                </span>
                <div className="flex items-center gap-4 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-[#2563EB] dark:text-blue-400">
                    <span className="w-4 border-t-2 border-dashed border-[#2563EB]" />
                    Substitutes (Cosine)
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#059669] dark:text-emerald-400">
                    <span className="w-4 border-t-2 border-[#059669]" />
                    Paired Tools (NPMI)
                  </span>
                </div>
              </div>

              <div className="h-[540px] w-full rounded-lg bg-[#FAFAFA] dark:bg-[#09090B] border border-[#E5E7EB] dark:border-white/[0.08] flex items-center justify-center overflow-hidden">
                {synergyLayout && skillCard ? (
                  <svg viewBox="0 0 720 520" className="w-full h-full">
                    {/* Left & Right Zone Headers */}
                    <text x="110" y="34" textAnchor="middle" fill="#2563EB" fontSize="11" fontWeight="700" fontFamily="Inter, sans-serif">
                      ALTERNATIVES (WORD2VEC COSINE)
                    </text>
                    <text x="610" y="34" textAnchor="middle" fill="#059669" fontSize="11" fontWeight="700" fontFamily="Inter, sans-serif">
                      PAIRED TOOLS (CORPUS NPMI)
                    </text>

                    {/* Edges: Substitutes */}
                    {synergyLayout.subs.map((s) => (
                      <g key={`sub-edge-${s.skill}`}>
                        <line
                          x1={synergyLayout.cx}
                          y1={synergyLayout.cy}
                          x2={s.x}
                          y2={s.y}
                          stroke="#2563EB"
                          strokeOpacity={0.55}
                          strokeWidth={1.5 + s.cosine * 2}
                          strokeDasharray="5 4"
                        />
                        <text
                          x={(synergyLayout.cx + s.x) / 2}
                          y={(synergyLayout.cy + s.y) / 2 - 4}
                          textAnchor="middle"
                          fill={isDark ? '#93C5FD' : '#1D4ED8'}
                          fontSize="9.5"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {s.cosine.toFixed(2)}
                        </text>
                      </g>
                    ))}

                    {/* Edges: Complements */}
                    {synergyLayout.comps.map((c) => (
                      <g key={`comp-edge-${c.skill}`}>
                        <line
                          x1={synergyLayout.cx}
                          y1={synergyLayout.cy}
                          x2={c.x}
                          y2={c.y}
                          stroke="#059669"
                          strokeOpacity={0.65}
                          strokeWidth={1.5 + c.npmi * 3}
                        />
                        <text
                          x={(synergyLayout.cx + c.x) / 2}
                          y={(synergyLayout.cy + c.y) / 2 - 4}
                          textAnchor="middle"
                          fill={isDark ? '#6EE7B7' : '#047857'}
                          fontSize="9.5"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          +{c.npmi.toFixed(2)}
                        </text>
                      </g>
                    ))}

                    {/* Center Node */}
                    <g className="cursor-pointer" onClick={() => onOpenSkillModal(skillCard.skill)}>
                      <circle
                        cx={synergyLayout.cx}
                        cy={synergyLayout.cy}
                        r={34}
                        fill={getDomainColor(skillCard.domain)}
                        stroke={dotStroke}
                        strokeWidth={3}
                      />
                      <text
                        x={synergyLayout.cx}
                        y={synergyLayout.cy + 4}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="12"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {skillCard.skill}
                      </text>
                    </g>

                    {/* Substitute Nodes */}
                    {synergyLayout.subs.map((s) => (
                      <g
                        key={`sub-node-${s.skill}`}
                        className="cursor-pointer"
                        onClick={() => setSelectedWord(s.skill)}
                      >
                        <circle
                          cx={s.x}
                          cy={s.y}
                          r={22}
                          fill={isDark ? '#1E293B' : '#FFFFFF'}
                          stroke="#2563EB"
                          strokeWidth={2}
                        />
                        <text
                          x={s.x}
                          y={s.y + 3}
                          textAnchor="middle"
                          fill={isDark ? '#F8FAFC' : '#0F172A'}
                          fontSize="10.5"
                          fontWeight="600"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {s.skill}
                        </text>
                      </g>
                    ))}

                    {/* Complement Nodes */}
                    {synergyLayout.comps.map((c) => (
                      <g
                        key={`comp-node-${c.skill}`}
                        className="cursor-pointer"
                        onClick={() => setSelectedWord(c.skill)}
                      >
                        <circle
                          cx={c.x}
                          cy={c.y}
                          r={22}
                          fill={isDark ? '#064E3B' : '#ECFDF5'}
                          stroke="#059669"
                          strokeWidth={2}
                        />
                        <text
                          x={c.x}
                          y={c.y + 3}
                          textAnchor="middle"
                          fill={isDark ? '#ECFDF5' : '#065F46'}
                          fontSize="10.5"
                          fontWeight="600"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {c.skill}
                        </text>
                      </g>
                    ))}
                  </svg>
                ) : (
                  <div className="text-xs text-slate-400">Loading synergy graph...</div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Right Inspector & Controls */}
        <aside className="space-y-4">
          <div className="saas-card p-4 space-y-3.5">
            {mode === 'tsne' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="map-perplexity" className="font-semibold text-slate-800 dark:text-slate-200">
                    Perplexity
                  </label>
                  <span className="tabular-metric font-bold text-[#2563EB]">{perplexity}</span>
                </div>
                <input
                  id="map-perplexity"
                  type="range"
                  min={5}
                  max={35}
                  step={1}
                  value={perplexity}
                  onChange={(e) => setPerplexity(Number(e.target.value))}
                  className="w-full accent-[#2563EB] cursor-pointer"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="map-search" className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                Focus Skill
              </label>
              <div className="relative">
                <Crosshair className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="map-search"
                  list="skill-map-nodes"
                  value={spotlight}
                  onChange={(e) => {
                    const v = e.target.value;
                    setSpotlight(v);
                    const hit = data?.points.find((p) => p.word.toLowerCase() === v.trim().toLowerCase());
                    if (hit) setSelectedWord(hit.word);
                  }}
                  placeholder="Jump to skill (e.g. react, python)..."
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#FAFAFA] dark:bg-[#09090B] border border-[#E5E7EB] dark:border-white/[0.08] text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
                <datalist id="skill-map-nodes">
                  {data?.points.map((p) => (
                    <option key={p.word} value={p.word} />
                  ))}
                </datalist>
              </div>
            </div>
          </div>

          {/* Dual-Metric Inspector */}
          {skillCard && (
            <div className="saas-card p-4 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Skill Intelligence
                  </div>
                  <div className="text-lg font-bold font-mono text-slate-950 dark:text-white">
                    {skillCard.skill}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenSkillModal(skillCard.skill)}
                  className="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1 hover:text-[#2563EB]"
                >
                  <Maximize2 className="w-3 h-3" />
                  Card
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg saas-subcard text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 block">Market Demand</span>
                  <span className="tabular-metric font-bold text-[#059669] dark:text-emerald-400">
                    {skillCard.market_share_pct}%
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Postings</span>
                  <span className="tabular-metric font-bold text-slate-900 dark:text-white">
                    {skillCard.job_count.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Seniority Mini-Bars */}
              {skillCard.seniority_breakdown && (
                <div className="space-y-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Seniority Split
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-center text-[10px] font-mono">
                    {skillCard.seniority_breakdown.map((s) => (
                      <div key={s.level} className="p-1.5 rounded bg-[#FAFAFA] dark:bg-[#09090B]">
                        <div className="text-slate-400 truncate">{s.level.split(' ')[0]}</div>
                        <div className="font-bold text-slate-800 dark:text-slate-200 tabular-metric">{s.pct}%</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Alternatives (Cosine) & Paired Tools (PMI) */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <div className="text-[10px] font-bold text-[#2563EB] uppercase">
                    Alternatives (Cosine)
                  </div>
                  {(skillCard.substitutes ?? []).slice(0, 4).map((s) => (
                    <button
                      key={s.skill}
                      type="button"
                      onClick={() => setSelectedWord(s.skill)}
                      className="w-full px-2 py-1 rounded bg-[#FAFAFA] dark:bg-[#09090B] flex items-center justify-between text-[11px] font-mono hover:text-[#2563EB]"
                    >
                      <span className="truncate">{s.skill}</span>
                      <span className="tabular-metric text-[#2563EB]">{s.cosine.toFixed(2)}</span>
                    </button>
                  ))}
                </div>

                <div className="space-y-1">
                  <div className="text-[10px] font-bold text-[#059669] uppercase">
                    Paired Tools (PMI)
                  </div>
                  {(skillCard.complements ?? []).slice(0, 4).map((c) => (
                    <button
                      key={c.skill}
                      type="button"
                      onClick={() => setSelectedWord(c.skill)}
                      className="w-full px-2 py-1 rounded bg-[#FAFAFA] dark:bg-[#09090B] flex items-center justify-between text-[11px] font-mono hover:text-[#059669]"
                    >
                      <span className="truncate">{c.skill}</span>
                      <span className="tabular-metric text-[#059669]">{c.npmi.toFixed(2)}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={currentSet.has(skillCard.skill)}
                  onClick={() => addSkill(skillCard.skill)}
                  className="py-2 px-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs font-semibold text-[#059669] dark:text-emerald-300 inline-flex items-center justify-center gap-1 disabled:opacity-60"
                >
                  {currentSet.has(skillCard.skill) ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  {currentSet.has(skillCard.skill) ? 'In Stack' : 'My Stack'}
                </button>
                <button
                  type="button"
                  disabled={currentSet.has(skillCard.skill) || roadmapSet.has(skillCard.skill)}
                  onClick={() => addToRoadmap(skillCard.skill)}
                  className="py-2 px-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 disabled:opacity-50"
                >
                  {roadmapSet.has(skillCard.skill) ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  {roadmapSet.has(skillCard.skill) ? 'Queued' : 'Roadmap'}
                </button>
              </div>
            </div>
          )}

          {mode === 'tsne' && data && (
            <div className="saas-card p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Domain Filters
                </span>
                {hiddenDomains.size > 0 && (
                  <button
                    type="button"
                    onClick={() => setHiddenDomains(new Set())}
                    className="text-[11px] font-medium text-[#2563EB] hover:underline"
                  >
                    Show All
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {data.domains.map((dom) => {
                  const hidden = hiddenDomains.has(dom);
                  return (
                    <button
                      key={dom}
                      type="button"
                      onClick={() => toggleDomain(dom)}
                      className={`px-2.5 py-1 rounded-full text-xs flex items-center gap-1.5 border transition-colors ${
                        hidden
                          ? 'opacity-45 bg-slate-50 dark:bg-slate-900 border-[#E5E7EB] dark:border-white/[0.06]'
                          : 'bg-white dark:bg-[#09090B] border-[#E5E7EB] dark:border-white/[0.1] text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: getDomainColor(dom) }} />
                      {dom}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
