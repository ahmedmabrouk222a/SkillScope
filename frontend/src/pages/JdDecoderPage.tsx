import React, { useMemo, useState } from 'react';
import { Check, Copy, FileSearch, FileUp, Plus, Swords } from 'lucide-react';
import { BattleMatchResponse, JdDecodeResponse, apiClient } from '../api/client';
import { useUserStack } from '../context/UserStackContext';

const SAMPLE_JDS = [
  {
    label: 'Senior Backend / Platform',
    text: `We are seeking a Senior Backend Engineer to build scalable microservices in Python (FastAPI / Django) backed by PostgreSQL and Redis.
Required: Strong experience with Docker, REST APIs, CI/CD pipelines, and AWS cloud infrastructure.
Nice to have: Kubernetes, Terraform, Kafka, or Prometheus observability experience.`,
  },
  {
    label: 'Applied ML / Data Engineer',
    text: `Join our AI platform team to train and deploy NLP and tabular machine learning systems using Python, PyTorch, Scikit-learn, and Pandas.
Core requirements: SQL, Spark, Airflow orchestration, and Docker containerization.
Bonus: BERT transformers, CatBoost, Kubernetes, or BigQuery experience.`,
  },
];

export const JdDecoderPage: React.FC = () => {
  const { currentSkills, roadmapSkills, addSkills, addToRoadmap } = useUserStack();
  const [text, setText] = useState(SAMPLE_JDS[0].text);
  const [decoded, setDecoded] = useState<JdDecodeResponse | null>(null);
  const [battle, setBattle] = useState<BattleMatchResponse | null>(null);
  const [simulatedGaps, setSimulatedGaps] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [copiedBullet, setCopiedBullet] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runBattleAndDecode = async (jdText = text, skills = currentSkills) => {
    if (jdText.trim().length < 10) {
      setError('Paste at least a short job description (10+ characters).');
      return;
    }
    setLoading(true);
    setError(null);
    setSimulatedGaps(new Set());
    try {
      const [decRes, batRes] = await Promise.all([
        apiClient.decodeJd(jdText, skills),
        apiClient.battleMatchSkills(skills, jdText),
      ]);
      setDecoded(decRes);
      setBattle(batRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to decode job post.');
    } finally {
      setLoading(false);
    }
  };

  const handleBattlePdf = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please upload a PDF resume.');
      return;
    }
    setUploadingPdf(true);
    setError(null);
    setSimulatedGaps(new Set());
    try {
      const batRes = await apiClient.battleMatchPdf(file, text, currentSkills);
      addSkills(batRes.user_skills);
      const decRes = await apiClient.decodeJd(text, batRes.user_skills);
      setBattle(batRes);
      setDecoded(decRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF Battle match failed.');
    } finally {
      setUploadingPdf(false);
    }
  };

  const toggleSimulate = (skill: string) => {
    setSimulatedGaps((prev) => {
      const next = new Set(prev);
      if (next.has(skill)) next.delete(skill);
      else next.add(skill);
      return next;
    });
  };

  const copyBullet = async (skill: string, bullet: string) => {
    await navigator.clipboard.writeText(bullet);
    setCopiedBullet(skill);
    setTimeout(() => setCopiedBullet(null), 1800);
  };

  // Interactive "What-If" Readiness Score Simulator
  const simulatedScore = useMemo(() => {
    if (!battle) return 0;
    let boost = 0;
    for (const g of battle.critical_gaps) {
      if (simulatedGaps.has(g.skill)) boost += g.score_boost_pct * 0.82;
    }
    return Math.min(99.0, Number((battle.overall_readiness_score + boost).toFixed(1)));
  }, [battle, simulatedGaps]);

  const roadmapSet = new Set(roadmapSkills);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          JD Decoder &amp; Head-to-Head CV Battle Mode
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Compare your resume or stack directly against any job description—earning Word2Vec semantic substitute credit, simulating skill gains live, and copying ATS resume bullets.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: JD Input + CV Upload Battle Trigger (5 cols) */}
        <div className="lg:col-span-5 saas-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Target Job Description
            </span>
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_JDS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => {
                    setText(s.text);
                    runBattleAndDecode(s.text, currentSkills);
                  }}
                  className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={10}
            placeholder="Paste raw job description text here..."
            className="w-full p-3.5 rounded-lg bg-[#FAFAFA] dark:bg-[#09090B] border border-[#E5E7EB] dark:border-white/[0.1] text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#2563EB] leading-relaxed"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => runBattleAndDecode(text, currentSkills)}
              disabled={loading}
              className="py-2.5 px-4 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Swords className="w-4 h-4" />
              {loading ? 'Analyzing...' : `Battle My Stack (${currentSkills.length})`}
            </button>

            <label className="py-2.5 px-4 rounded-lg bg-white dark:bg-[#09090B] border border-[#E5E7EB] dark:border-white/[0.12] hover:border-[#2563EB] text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
              <FileUp className="w-4 h-4 text-[#059669]" />
              {uploadingPdf ? 'Parsing PDF...' : 'Upload PDF & Battle'}
              <input
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleBattlePdf(file);
                }}
              />
            </label>
          </div>

          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        </div>

        {/* Right: Battle Mode Scorecard + What-If Simulator (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {!battle ? (
            <div className="saas-card p-10 text-center space-y-2">
              <FileSearch className="w-7 h-7 text-slate-400 mx-auto" />
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Head-to-Head CV vs. Job Battle Mode
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Click &ldquo;Battle My Stack&rdquo; or upload a PDF resume to inspect Exact Matches, Word2Vec Semantic Substitute Credit, What-If Score Simulation, and ATS Resume Bullets.
              </p>
            </div>
          ) : (
            <>
              {/* Readiness Score + What-If Simulator Banner */}
              <div className="saas-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {simulatedGaps.size > 0 ? 'Simulated What-If Readiness' : 'Overall Readiness Score'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {battle.exact_matches.length} exact · {battle.semantic_partial_matches.length} semantic substitute · {battle.critical_gaps.length} gaps
                    </div>
                  </div>

                  <div className="flex items-baseline gap-3">
                    {simulatedGaps.size > 0 && (
                      <span className="tabular-metric text-sm text-slate-400 line-through">
                        {battle.overall_readiness_score.toFixed(1)}%
                      </span>
                    )}
                    <span className="tabular-metric text-3xl font-extrabold text-[#059669] dark:text-emerald-400">
                      {simulatedScore.toFixed(1)}%
                    </span>
                  </div>
                </div>

                <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#059669] transition-all duration-300"
                    style={{ width: `${simulatedScore}%` }}
                  />
                </div>
              </div>

              {/* Exact Matches (Green) */}
              <div className="saas-card p-5 space-y-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Exact Matches ({battle.exact_matches.length})
                </h2>
                {battle.exact_matches.length === 0 ? (
                  <p className="text-xs text-slate-400">No direct keyword matches found.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {battle.exact_matches.map((m) => (
                      <span
                        key={m.skill}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs font-mono font-semibold text-[#059669] dark:text-emerald-300"
                      >
                        <Check className="w-3.5 h-3.5" />
                        {m.skill}
                        <span className="text-[10px] opacity-70">{m.is_core ? 'Core' : 'Bonus'}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Semantic Substitute Credits (Blue) */}
              <div className="saas-card p-5 space-y-3">
                <div>
                  <h2 className="text-sm font-bold text-[#2563EB] dark:text-blue-400">
                    Semantic Substitute Credits ({battle.semantic_partial_matches.length})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Missing JD skills where your CV holds a strong Word2Vec functional equivalent (cosine ≥ 0.72).
                  </p>
                </div>
                {battle.semantic_partial_matches.length === 0 ? (
                  <p className="text-xs text-slate-400">No substitute-credit skills triggered for this pairing.</p>
                ) : (
                  <div className="space-y-2">
                    {battle.semantic_partial_matches.map((pm) => (
                      <div
                        key={pm.jd_skill}
                        className="p-3 rounded-lg bg-blue-50/60 dark:bg-blue-950/25 border border-blue-200 dark:border-blue-800/50 space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs font-mono">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {pm.matched_user_skill} → {pm.jd_skill}
                          </span>
                          <span className="tabular-metric font-bold text-[#2563EB] dark:text-blue-400">
                            {pm.credit_pct.toFixed(0)}% credit
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                          {pm.explanation}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Critical Gaps + What-If Simulator + Copy ATS Bullet */}
              <div className="saas-card overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E5E7EB] dark:border-white/[0.08] flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      Missing Gaps &amp; What-If Score Simulator ({battle.critical_gaps.length})
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Check skills below to simulate readiness gain, or copy ATS-ready resume bullets.
                    </p>
                  </div>
                </div>

                {battle.critical_gaps.length === 0 ? (
                  <div className="p-5 text-xs text-[#059669]">Zero critical gaps detected.</div>
                ) : (
                  <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.06]">
                    {battle.critical_gaps.map((gap) => {
                      const checked = simulatedGaps.has(gap.skill);
                      const queued = roadmapSet.has(gap.skill);
                      return (
                        <div key={gap.skill} className="p-4 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSimulate(gap.skill)}
                                className="w-4 h-4 accent-[#059669] rounded cursor-pointer"
                              />
                              <span className="font-mono text-sm font-bold text-amber-800 dark:text-amber-300">
                                {gap.skill}
                              </span>
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                {gap.is_core ? 'Core' : 'Bonus'} · {gap.domain}
                              </span>
                            </label>

                            <div className="flex items-center gap-2">
                              <span className="tabular-metric text-xs font-bold text-[#059669] dark:text-emerald-400">
                                +{gap.score_boost_pct.toFixed(1)}% potential
                              </span>
                              <button
                                type="button"
                                disabled={queued}
                                onClick={() => addToRoadmap(gap.skill)}
                                className="px-2 py-1 rounded bg-[#2563EB] hover:bg-blue-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white disabled:text-slate-500 text-[11px] font-semibold inline-flex items-center gap-1"
                              >
                                {queued ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                                {queued ? 'Queued' : 'Roadmap'}
                              </button>
                            </div>
                          </div>

                          <div className="p-2.5 rounded-lg saas-subcard flex items-start justify-between gap-3">
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                              {gap.ats_bullet}
                            </p>
                            <button
                              type="button"
                              onClick={() => copyBullet(gap.skill, gap.ats_bullet)}
                              className="px-2 py-1 rounded border border-[#E5E7EB] dark:border-white/[0.1] bg-white dark:bg-[#111827] hover:border-[#2563EB] text-[10px] font-mono text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 shrink-0"
                            >
                              {copiedBullet === gap.skill ? (
                                <>
                                  <Check className="w-3 h-3 text-[#059669]" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  Copy ATS Bullet
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {decoded && (
                <div className="text-[11px] text-slate-400 font-mono">
                  Decoded {decoded.total_skills_detected} total JD skills ({decoded.core_skills.length} Core · {decoded.bonus_skills.length} Bonus).
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
