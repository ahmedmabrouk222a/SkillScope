import React, { useEffect, useState } from 'react';
import { Check, FileUp, Plus, Sparkles, X } from 'lucide-react';
import { CvAnalysisResponse, VocabResponse, apiClient } from '../api/client';
import { SkillAutocompleteInput } from '../components/SkillAutocompleteInput';
import { getDomainColor } from '../constants/domains';
import { useUserStack } from '../context/UserStackContext';

interface CvAnalyzerPageProps {
  vocab: VocabResponse | null;
  onOpenJob: (jobId: number) => void;
}

export const CvAnalyzerPage: React.FC<CvAnalyzerPageProps> = ({ vocab, onOpenJob }) => {
  const {
    currentSkills,
    roadmapSkills,
    addSkill,
    addSkills,
    removeSkill,
    addToRoadmap,
  } = useUserStack();

  const [analysis, setAnalysis] = useState<CvAnalysisResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiClient
      .analyzeCvSkills(currentSkills)
      .then((res) => {
        if (active) setAnalysis(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to analyze stack.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentSkills]);

  const handlePdfUpload = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please upload a PDF resume (.pdf).');
      return;
    }
    setUploading(true);
    setError(null);
    setPdfNotice(null);
    try {
      const res = await apiClient.analyzeCvPdf(file, currentSkills);
      const extractedNames = res.extracted_skills.map((s) => s.skill);
      addSkills(extractedNames);
      setAnalysis(res);
      setPdfNotice(`Parsed "${file.name}" — synced ${extractedNames.length} recognized skills to My Stack.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF parsing failed.');
    } finally {
      setUploading(false);
    }
  };

  const roadmapSet = new Set(roadmapSkills);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
          CV &amp; Skill-Gap Analyzer
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Upload a PDF resume or refine your skill tags to benchmark domain fit, top matching roles, and high-impact next skills.
        </p>
      </div>

      {/* Upload + Skill Stack Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* PDF Dropzone (5 cols) */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const file = e.dataTransfer.files?.[0];
            if (file) handlePdfUpload(file);
          }}
          className={`lg:col-span-5 saas-card p-6 border-2 border-dashed flex flex-col items-center justify-center text-center gap-3 transition-colors ${
            dragActive
              ? 'border-[#2563EB] bg-blue-50/50 dark:bg-blue-950/20'
              : 'border-[#E5E7EB] dark:border-white/[0.12]'
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-400 flex items-center justify-center">
            <FileUp className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              {uploading ? 'Extracting skills from PDF...' : 'Drop your PDF resume here'}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Parsed locally in memory · Zero data stored on server
            </p>
          </div>
          <label className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer transition-colors">
            Choose PDF File
            <input
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handlePdfUpload(file);
              }}
            />
          </label>
          {pdfNotice && (
            <div className="text-xs font-medium text-[#059669] dark:text-emerald-400">
              {pdfNotice}
            </div>
          )}
        </div>

        {/* Active Stack Chip Editor (7 cols) */}
        <div className="lg:col-span-7 saas-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Your Active Skill Stack ({currentSkills.length})
            </h2>
            <span className="text-xs text-slate-400">Synced with My Stack</span>
          </div>

          <SkillAutocompleteInput
            vocab={vocab}
            existing={currentSkills}
            onAdd={addSkill}
            placeholder="Add skill to analyze (e.g. kubernetes, fastapi, pytorch)..."
          />

          <div className="flex flex-wrap gap-2">
            {currentSkills.length === 0 ? (
              <p className="text-xs text-slate-400">
                Add at least one skill or upload a PDF resume to compute job matches.
              </p>
            ) : (
              currentSkills.map((skill) => (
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
              ))
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="saas-card p-4 border-rose-300 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading && !analysis && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
          <div className="lg:col-span-4 saas-card h-72 bg-slate-100 dark:bg-slate-800/40" />
          <div className="lg:col-span-8 saas-card h-72 bg-slate-100 dark:bg-slate-800/40" />
        </div>
      )}

      {analysis && (
        <div className="space-y-6">
          {/* Domain Fit Breakdown + High-Impact Next Skills */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Domain Fit (4 cols) */}
            <div className="lg:col-span-4 saas-card p-5 space-y-4">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Domain Fit Breakdown
              </h2>
              <div className="space-y-3">
                {analysis.domain_fit.map((d) => (
                  <div key={d.domain} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: getDomainColor(d.domain) }}
                        />
                        {d.domain}
                      </span>
                      <span className="tabular-metric font-semibold text-slate-900 dark:text-white">
                        {d.score_pct.toFixed(0)}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${d.score_pct}%`,
                          backgroundColor: getDomainColor(d.domain),
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* High-Impact Next Skills to Learn (8 cols) */}
            <div className="lg:col-span-8 saas-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#059669]" />
                    High-Impact Next Skills to Learn
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ranked by alignment with your current stack and total market demand across 20,000 roles.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {analysis.high_impact_missing_skills.map((rec) => {
                  const queued = roadmapSet.has(rec.skill);
                  return (
                    <div
                      key={rec.skill}
                      className="p-3.5 rounded-lg saas-subcard flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                            {rec.skill}
                          </span>
                          <span
                            className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-white dark:bg-slate-900 border border-[#E5E7EB] dark:border-white/[0.08] text-slate-600 dark:text-slate-300"
                          >
                            {rec.domain}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-metric">
                          Unlocks{' '}
                          <strong className="text-[#059669] dark:text-emerald-400">
                            +{rec.unlocked_jobs.toLocaleString()}
                          </strong>{' '}
                          jobs ({rec.market_share_pct}% market)
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => addToRoadmap(rec.skill)}
                        disabled={queued}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 shrink-0 transition-colors ${
                          queued
                            ? 'bg-emerald-50 text-[#059669] border border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-800/60 dark:text-emerald-300'
                            : 'bg-[#2563EB] hover:bg-blue-700 text-white'
                        }`}
                      >
                        {queued ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        {queued ? 'Queued' : 'Roadmap'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Top Matching Roles */}
          <div className="saas-card overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5E7EB] dark:border-white/[0.08] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Top Matching Roles ({analysis.top_jobs.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click any role to inspect its full description and similar postings.
                </p>
              </div>
            </div>

            <div className="divide-y divide-[#E5E7EB] dark:divide-white/[0.06]">
              {analysis.top_jobs.map((job) => (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => onOpenJob(job.id)}
                  className="w-full p-5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors space-y-2.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-semibold text-sm text-slate-950 dark:text-white truncate">
                        {job.title}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                        {job.primary_domain}
                      </span>
                    </div>
                    {job.match_score !== null && (
                      <span className="tabular-metric px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-[#059669] border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60 w-fit shrink-0">
                        {job.match_score.toFixed(1)}% Match
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                    {job.snippet}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {job.matched_skills.slice(0, 6).map((s) => (
                      <span
                        key={s}
                        className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-[#059669] dark:text-emerald-300 font-mono text-[11px]"
                      >
                        ✓ {s}
                      </span>
                    ))}
                    {job.missing_skills.slice(0, 5).map((s) => (
                      <span
                        key={s}
                        className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 font-mono text-[11px]"
                      >
                        + {s}
                      </span>
                    ))}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
