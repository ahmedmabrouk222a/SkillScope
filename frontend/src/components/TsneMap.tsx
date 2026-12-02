import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { ArrowUpRight, ChevronDown, ChevronRight, Crosshair, Eye, EyeOff } from 'lucide-react';
import { NeighborItem, TsnePoint, TsneResponse, apiClient } from '../api/client';
import { formatScore, getDomainColor } from '../constants/domains';

interface TsneMapProps {
  theme: 'light' | 'dark';
  externalSpotlight: { word: string; seq: number } | null;
  onExploreSkill: (skill: string) => void;
}

export const TsneMap: React.FC<TsneMapProps> = ({
  theme,
  externalSpotlight,
  onExploreSkill,
}) => {
  const [model, setModel] = useState<'cbow' | 'skipgram'>('skipgram');
  const [perplexity, setPerplexity] = useState<number>(15);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [hiddenDomains, setHiddenDomains] = useState<Set<string>>(new Set());
  const [spotlightQuery, setSpotlightQuery] = useState<string>('');
  const [inspectedPoint, setInspectedPoint] = useState<TsnePoint | null>(null);
  const [topNeighbors, setTopNeighbors] = useState<NeighborItem[]>([]);
  const [loadingNeighbors, setLoadingNeighbors] = useState<boolean>(false);
  const [caveatsOpen, setCaveatsOpen] = useState<boolean>(false);
  const [data, setData] = useState<TsneResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const neighborCache = useRef<Record<string, { cbow: NeighborItem[]; skipgram: NeighborItem[] }>>({});

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiClient.getTsne(model, perplexity);
        setData(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load t-SNE coordinates.');
      } finally {
        setLoading(false);
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [model, perplexity]);

  // Sync spotlight when user clicks "View on t-SNE Map" in Explorer
  useEffect(() => {
    if (!externalSpotlight?.word) return;
    setSpotlightQuery(externalSpotlight.word);
    if (data) {
      const match = data.points.find(
        (p) => p.word.toLowerCase() === externalSpotlight.word.toLowerCase()
      );
      if (match) setInspectedPoint(match);
    }
  }, [externalSpotlight, data]);

  // Default inspected point once data arrives
  useEffect(() => {
    if (!data || inspectedPoint) return;
    const defaultPt =
      data.points.find((p) => p.word === 'pytorch') ?? data.points[0] ?? null;
    if (defaultPt) setInspectedPoint(defaultPt);
  }, [data, inspectedPoint]);

  // Fetch top 3 nearest neighbors for inspected point
  useEffect(() => {
    if (!inspectedPoint) return;
    const word = inspectedPoint.word;
    const cached = neighborCache.current[word];
    if (cached) {
      setTopNeighbors(model === 'cbow' ? cached.cbow : cached.skipgram);
      return;
    }
    let active = true;
    setLoadingNeighbors(true);
    apiClient
      .getSimilar(word, 3)
      .then((res) => {
        neighborCache.current[word] = {
          cbow: res.cbow.neighbors,
          skipgram: res.skipgram.neighbors,
        };
        if (active) {
          setTopNeighbors(model === 'cbow' ? res.cbow.neighbors : res.skipgram.neighbors);
        }
      })
      .catch(() => {
        if (active) setTopNeighbors([]);
      })
      .finally(() => {
        if (active) setLoadingNeighbors(false);
      });
    return () => {
      active = false;
    };
  }, [inspectedPoint, model]);

  const pointsByDomain = useMemo(() => {
    if (!data) return {};
    const grouped: Record<string, TsnePoint[]> = {};
    for (const domain of data.domains) {
      grouped[domain] = data.points.filter((p) => p.domain === domain);
    }
    return grouped;
  }, [data]);

  const normalizedSpotlight = spotlightQuery.trim().toLowerCase();

  const toggleDomain = (domain: string) => {
    setHiddenDomains((prev) => {
      const next = new Set(prev);
      if (next.has(domain)) next.delete(domain);
      else next.add(domain);
      return next;
    });
  };

  const isolateDomain = (domain: string) => {
    if (!data) return;
    const others = data.domains.filter((d) => d !== domain);
    const alreadySolo = !hiddenDomains.has(domain) && others.every((d) => hiddenDomains.has(d));
    setHiddenDomains(alreadySolo ? new Set() : new Set(others));
  };

  const isDark = theme === 'dark';
  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
  const axisColor = isDark ? '#334155' : '#CBD5E1';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const dotStroke = isDark ? '#0B0F17' : '#FFFFFF';
  const labelColor = isDark ? '#CBD5E1' : '#334155';

  const renderDot = (color: string) => (props: any) => {
    const { cx, cy, payload } = props as { cx?: number; cy?: number; payload?: TsnePoint };
    if (typeof cx !== 'number' || typeof cy !== 'number' || !payload) return <g />;

    const isSpotlight =
      normalizedSpotlight.length > 0 &&
      payload.word.toLowerCase() === normalizedSpotlight;
    const isSelected = inspectedPoint?.word === payload.word;
    const isDimmed =
      normalizedSpotlight.length > 0 &&
      !payload.word.toLowerCase().includes(normalizedSpotlight);

    return (
      <g
        opacity={isDimmed ? 0.2 : 1}
        className="cursor-pointer"
        onClick={() => setInspectedPoint(payload)}
      >
        {(isSpotlight || isSelected) && (
          <>
            <circle
              cx={cx}
              cy={cy}
              r={13}
              fill="none"
              stroke="#2563EB"
              strokeWidth={1.75}
              strokeDasharray="3 2"
            />
            <circle cx={cx} cy={cy} r={9} fill="rgba(37, 99, 235, 0.12)" />
          </>
        )}
        <circle
          cx={cx}
          cy={cy}
          r={isSpotlight || isSelected ? 6.5 : 5.5}
          fill={color}
          stroke={dotStroke}
          strokeWidth={1.6}
        />
        {(showLabels || isSpotlight || isSelected) && !isDimmed && (
          <text
            x={cx + 8}
            y={cy + 3}
            fill={isSpotlight || isSelected ? '#2563EB' : labelColor}
            fontSize={isSpotlight || isSelected ? 11.5 : 10.5}
            fontWeight={isSpotlight || isSelected ? 700 : 500}
            fontFamily="JetBrains Mono, monospace"
            pointerEvents="none"
          >
            {payload.word}
          </text>
        )}
      </g>
    );
  };

  return (
    <section id="map" className="py-12 border-b border-[#E5E7EB] dark:border-slate-800/80 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#2563EB] dark:text-blue-400">
            02 · Dimensionality Reduction
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white mt-1">
            Interactive Tech Skill Map (2D t-SNE)
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Visualizing local neighborhood clustering across 60 in-vocabulary tech skills in 6 software domains.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-[#E5E7EB] dark:border-slate-800 w-fit">
          {(['cbow', 'skipgram'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModel(m)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                model === m
                  ? 'bg-white dark:bg-[#111827] text-[#2563EB] dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {m === 'cbow' ? 'CBOW (sg=0)' : 'Skip-Gram (sg=1)'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_330px] gap-6 items-start">
        {/* Left 72%: Scatter Visualization */}
        <div className="platform-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-metric">
              {data
                ? `${model.toUpperCase()} · n = ${data.n_samples} skills · perplexity = ${data.perplexity_used} · init = pca`
                : 'Computing 2D manifold...'}
            </div>
            <div className="flex items-center gap-2">
              {loading && (
                <span className="text-xs font-mono text-[#2563EB] dark:text-blue-400">
                  Updating...
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowLabels((v) => !v)}
                className="px-2.5 py-1 rounded-md bg-slate-50 dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5"
              >
                {showLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                {showLabels ? 'Labels On' : 'Labels Off'}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200 mb-3">
              {error}
            </div>
          )}

          {!data && loading ? (
            <div className="h-[540px] w-full rounded-lg bg-slate-100 dark:bg-slate-800/40 animate-pulse" />
          ) : (
            <div className="h-[540px] w-full rounded-lg bg-[#FAFAFA] dark:bg-[#0B0F17] border border-[#E5E7EB] dark:border-slate-800 p-2">
              {data && (
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 20, right: 56, bottom: 16, left: 6 }}>
                    <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                    <XAxis
                      type="number"
                      dataKey="x"
                      name="t-SNE 1"
                      tick={{ fill: tickColor, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      stroke={axisColor}
                      tickLine={false}
                    />
                    <YAxis
                      type="number"
                      dataKey="y"
                      name="t-SNE 2"
                      tick={{ fill: tickColor, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      stroke={axisColor}
                      tickLine={false}
                    />
                    <ZAxis type="number" dataKey="frequency" range={[55, 130]} />
                    <Tooltip
                      cursor={{ strokeDasharray: '3 3', stroke: axisColor }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const pt = payload[0].payload as TsnePoint;
                        const col = getDomainColor(pt.domain);
                        return (
                          <div className="rounded-lg bg-white dark:bg-[#111827] border border-[#E5E7EB] dark:border-slate-700 px-3.5 py-2.5 shadow-lg text-xs space-y-1">
                            <div className="font-mono font-bold text-slate-900 dark:text-white flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: col }} />
                              {pt.word}
                            </div>
                            <div className="text-slate-500 dark:text-slate-400">{pt.domain}</div>
                            <div className="tabular-metric text-slate-700 dark:text-slate-300">
                              ({pt.x.toFixed(2)}, {pt.y.toFixed(2)}) · freq {pt.frequency.toLocaleString()}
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
                      return (
                        <Scatter
                          key={domain}
                          name={domain}
                          data={pts}
                          fill={color}
                          shape={renderDot(color)}
                        />
                      );
                    })}
                  </ScatterChart>
                </ResponsiveContainer>
              )}
            </div>
          )}
        </div>

        {/* Right 28%: Controls & Skill Inspector */}
        <aside className="space-y-4">
          {/* Perplexity & Spotlight Search */}
          <div className="platform-card p-4 space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="tsne-perplexity" className="font-semibold text-slate-800 dark:text-slate-200">
                  Perplexity
                </label>
                <span className="tabular-metric font-bold text-[#2563EB] dark:text-blue-400">
                  {data ? data.perplexity_used : perplexity}
                </span>
              </div>
              <input
                id="tsne-perplexity"
                type="range"
                min={5}
                max={35}
                step={1}
                value={perplexity}
                onChange={(e) => setPerplexity(Number(e.target.value))}
                className="w-full accent-[#2563EB] cursor-pointer"
              />
              <div className="flex justify-between text-[10px] font-mono text-slate-400">
                <span>5 (tight local)</span>
                <span>35 (broader)</span>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E5E7EB] dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="find-skill-map" className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Find Skill on Map
                </label>
                {spotlightQuery && (
                  <button
                    type="button"
                    onClick={() => setSpotlightQuery('')}
                    className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="relative">
                <Crosshair className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="find-skill-map"
                  list="map-skills-datalist"
                  value={spotlightQuery}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSpotlightQuery(val);
                    const match = data?.points.find(
                      (p) => p.word.toLowerCase() === val.trim().toLowerCase()
                    );
                    if (match) setInspectedPoint(match);
                  }}
                  placeholder="Spotlight a skill (e.g. react, docker)..."
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#FAFAFA] dark:bg-[#0B0F17] border border-[#E5E7EB] dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#2563EB]"
                />
                <datalist id="map-skills-datalist">
                  {data?.points.map((p) => (
                    <option key={p.word} value={p.word} />
                  ))}
                </datalist>
              </div>
            </div>
          </div>

          {/* Clicked / Selected Skill Inspector Card with Top-3 Nearest Neighbors */}
          {inspectedPoint && (
            <div className="platform-card p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                    Selected Map Node
                  </div>
                  <div className="text-base font-bold font-mono text-slate-950 dark:text-white mt-0.5">
                    {inspectedPoint.word}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: getDomainColor(inspectedPoint.domain) }}
                  />
                  {inspectedPoint.domain}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-[#FAFAFA] dark:bg-[#0B0F17] border border-[#E5E7EB] dark:border-slate-800 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px]">2D Coords</span>
                  <span className="tabular-metric font-medium text-slate-800 dark:text-slate-200">
                    ({inspectedPoint.x.toFixed(2)}, {inspectedPoint.y.toFixed(2)})
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Postings Freq</span>
                  <span className="tabular-metric font-medium text-slate-800 dark:text-slate-200">
                    {inspectedPoint.frequency.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Top 3 Nearest Neighbors ({model === 'cbow' ? 'CBOW' : 'Skip-Gram'})
                </div>
                {loadingNeighbors ? (
                  <div className="h-16 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
                ) : (
                  <div className="space-y-1">
                    {topNeighbors.slice(0, 3).map((n) => (
                      <button
                        key={n.word}
                        type="button"
                        onClick={() => onExploreSkill(n.word)}
                        className="w-full px-2.5 py-1.5 rounded-md bg-slate-50 dark:bg-slate-800/60 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-between text-xs font-mono transition-colors"
                      >
                        <span className="text-slate-800 dark:text-slate-200">{n.word}</span>
                        <span className="tabular-metric text-[#059669] dark:text-emerald-400 font-semibold">
                          {formatScore(n.score)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => onExploreSkill(inspectedPoint.word)}
                className="w-full py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>Open in Skill Explorer</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Domain Filter Pills */}
          {data && (
            <div className="platform-card p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Domain Clusters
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
              <p className="text-[11px] text-slate-400">
                Click to toggle · Double-click to isolate
              </p>
              <div className="flex flex-wrap gap-1.5">
                {data.domains.map((domain) => {
                  const count = pointsByDomain[domain]?.length ?? 0;
                  if (!count) return null;
                  const hidden = hiddenDomains.has(domain);
                  const color = getDomainColor(domain);
                  return (
                    <button
                      key={domain}
                      type="button"
                      onClick={() => toggleDomain(domain)}
                      onDoubleClick={() => isolateDomain(domain)}
                      className={`px-2.5 py-1 rounded-full text-xs flex items-center gap-1.5 border transition-colors ${
                        hidden
                          ? 'bg-slate-50 dark:bg-slate-900 border-[#E5E7EB] dark:border-slate-800 text-slate-400 opacity-55'
                          : 'bg-white dark:bg-slate-800 border-[#E5E7EB] dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <span>{domain}</span>
                      <span className="tabular-metric text-[10px] text-slate-400">({count})</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Collapsible Scientific Caveats Accordion */}
          <div className="platform-card overflow-hidden">
            <button
              type="button"
              onClick={() => setCaveatsOpen((v) => !v)}
              className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            >
              <span>How to Read t-SNE (Scientific Caveats)</span>
              {caveatsOpen ? (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-400" />
              )}
            </button>
            {caveatsOpen && (
              <div className="px-4 pb-4 pt-2 border-t border-[#E5E7EB] dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 space-y-2 leading-relaxed">
                <p>
                  {data?.caveat ??
                    't-SNE preserves local neighborhoods, is sensitive to perplexity, and global inter-cluster distances and cluster sizes are not directly interpretable.'}
                </p>
                <p className="text-[11px] text-slate-500">
                  Vectors originate from input matrix <code className="font-mono">W</code> (<code className="font-mono">W&apos;</code> discarded) using PCA initialization and deterministic <code className="font-mono">random_state=42</code>.
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
};
