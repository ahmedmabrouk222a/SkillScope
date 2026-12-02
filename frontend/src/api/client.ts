const API_BASE = import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_API_BASE ?? '';

export interface HealthResponse {
  status: string;
  cbow_vocab_size: number;
  skipgram_vocab_size: number;
  indexed_jobs?: number;
  tracked_skills?: number;
}

export interface VocabResponse {
  vocab_size: number;
  curated_skills: string[];
  tracked_skills: string[];
  categorized_skills: Record<string, string[]>;
  skill_domains: Record<string, string>;
  role_archetypes?: string[];
  seniority_levels?: string[];
  work_modes?: string[];
  vocab: string[];
}

export interface CoOccurringSkill {
  skill: string;
  co_occurrences: number;
}

export interface SkillSubstituteItem {
  skill: string;
  domain: string;
  cosine: number;
  market_share_pct: number;
}

export interface SkillComplementItem {
  skill: string;
  domain: string;
  npmi: number;
  pmi: number;
  co_occurrences: number;
}

export interface SenioritySlice {
  level: string;
  count: number;
  pct: number;
}

export interface MarketSkillStat {
  skill: string;
  domain: string;
  job_count: number;
  corpus_count: number;
  market_share_pct: number;
  rarity_tier: string;
  idf: number;
  seniority_breakdown?: SenioritySlice[];
  substitutes?: SkillSubstituteItem[];
  complements?: SkillComplementItem[];
  co_occurring_skills: CoOccurringSkill[];
}

export interface SkillIntelligenceCard extends MarketSkillStat {
  network: {
    center: string;
    nodes: {
      id: string;
      domain: string;
      role: 'center' | 'substitute' | 'complement';
      market_share_pct: number;
      job_count: number;
    }[];
    edges: {
      source: string;
      target: string;
      type: 'substitute' | 'complement';
      weight: number;
      label: string;
    }[];
  };
}

export interface DomainDistributionItem {
  domain: string;
  job_count: number;
  share_pct: number;
}

export interface RoleArchetypeProfile {
  role: string;
  job_count: number;
  market_share_pct: number;
  remote_pct: number;
  seniority_distribution: SenioritySlice[];
  top_skills: {
    skill: string;
    count: number;
    share_pct: number;
    domain: string;
  }[];
}

export interface MarketOverviewResponse {
  total_jobs: number;
  tracked_skills_count: number;
  domain_distribution: DomainDistributionItem[];
  seniority_distribution?: { level: string; count: number }[];
  work_mode_distribution?: { mode: string; count: number }[];
  role_archetypes?: RoleArchetypeProfile[];
  top_demanded_skills: MarketSkillStat[];
  niche_skills: MarketSkillStat[];
}

export interface JobMatchItem {
  id: number;
  title: string;
  company: string;
  snippet: string;
  primary_domain: string;
  seniority?: string;
  work_mode?: string;
  role_archetype?: string;
  extracted_skills?: string[];
  match_score: number | null;
  matched_skills: string[];
  missing_skills: string[];
}

export interface DomainFitItem {
  domain: string;
  score_pct: number;
  matched_count: number;
}

export interface MissingSkillRecommendation {
  skill: string;
  domain: string;
  unlocked_jobs: number;
  relevant_gap_hits: number;
  market_share_pct: number;
  rarity_tier: string;
  similarity_to_stack: number;
  impact_score: number;
}

export interface CvAnalysisResponse {
  source_mode?: string;
  extracted_skills: {
    skill: string;
    domain: string;
    market_share_pct: number;
  }[];
  domain_fit: DomainFitItem[];
  top_jobs: JobMatchItem[];
  high_impact_missing_skills: MissingSkillRecommendation[];
}

export interface BattleMatchResponse {
  overall_readiness_score: number;
  user_skills: string[];
  total_jd_skills: number;
  exact_matches: {
    skill: string;
    domain: string;
    is_core: boolean;
    market_share_pct: number;
    rarity_tier: string;
    weight: number;
  }[];
  semantic_partial_matches: {
    jd_skill: string;
    matched_user_skill: string;
    domain: string;
    is_core: boolean;
    cosine_similarity: number;
    credit_pct: number;
    boost_if_exact_pct: number;
    explanation: string;
  }[];
  critical_gaps: {
    skill: string;
    domain: string;
    is_core: boolean;
    market_share_pct: number;
    unlocked_jobs: number;
    rarity_tier: string;
    score_boost_pct: number;
    ats_bullet: string;
  }[];
}

export interface JobSearchResponse {
  total: number;
  page: number;
  page_size: number;
  jobs: JobMatchItem[];
}

export interface JobDetailResponse {
  id: number;
  title: string;
  company: string;
  snippet: string;
  full_text: string;
  primary_domain: string;
  seniority?: string;
  work_mode?: string;
  role_archetype?: string;
  token_count: number;
  extracted_skills: string[];
  enriched_skills: {
    skill: string;
    domain: string;
    market_share_pct: number;
    rarity_tier: string;
  }[];
  similar_jobs: (JobMatchItem & { similarity_pct: number })[];
}

export interface StackTranslationResponse {
  source_skill: string;
  from_domain: string;
  to_domain: string;
  equivalent_skills: {
    skill: string;
    domain: string;
    similarity_score: number;
    match_pct: number;
    market_share_pct: number;
    job_count: number;
    rarity_tier: string;
  }[];
  bridge_skills: {
    skill: string;
    domain: string;
    bridge_score: number;
    market_share_pct: number;
  }[];
}

export interface DecodedSkillEntry {
  skill: string;
  domain: string;
  mentions: number;
  centrality: number;
  market_share_pct: number;
  job_count: number;
  rarity_tier: string;
  in_user_stack: boolean;
}

export interface JdDecodeResponse {
  total_skills_detected: number;
  fit_score_pct: number | null;
  core_skills: DecodedSkillEntry[];
  bonus_skills: DecodedSkillEntry[];
}

export interface RoleCompareResponse {
  available_roles: string[];
  role_a: RoleArchetypeProfile;
  role_b: RoleArchetypeProfile;
  shared_core_skills: {
    skill: string;
    domain: string;
    role_a_share_pct: number;
    role_b_share_pct: number;
  }[];
  unique_to_a: { skill: string; count: number; share_pct: number; domain: string }[];
  unique_to_b: { skill: string; count: number; share_pct: number; domain: string }[];
  target_role_roadmap_skills: string[];
}

export interface PhasedRoadmapItem {
  skill: string;
  domain: string;
  similarity_to_stack: number;
  market_share_pct: number;
  job_count: number;
  rarity_tier: string;
}

export interface PhasedRoadmapResponse {
  current_skills: string[];
  target_role: string | null;
  total_roadmap_skills: number;
  baseline_jobs: number;
  phases: {
    phase: number;
    title: string;
    subtitle: string;
    skills: PhasedRoadmapItem[];
    cumulative_unlocked_jobs: number;
  }[];
}

export interface EnrichedMapPoint {
  word: string;
  domain: string;
  color: string;
  x: number;
  y: number;
  frequency: number;
  job_count: number;
  market_share_pct: number;
  rarity_tier: string;
  seniority_breakdown?: SenioritySlice[];
  substitutes?: SkillSubstituteItem[];
  complements?: SkillComplementItem[];
  co_occurring_skills: CoOccurringSkill[];
}

export interface EnrichedMapResponse {
  n_samples: number;
  total_jobs: number;
  requested_perplexity: number;
  perplexity_used: number;
  caveat: string;
  domains: string[];
  domain_colors: Record<string, string>;
  points: EnrichedMapPoint[];
}

export interface BenchmarkResponse {
  scientific_principles: Record<string, string>;
  toy_verification: {
    corpus: string;
    vocab: Record<string, number>;
    hyperparameters: Record<string, number>;
    cbow: { architecture: string; initial_loss: number; post_update_loss: number; verified: boolean };
    skipgram: { architecture: string; initial_loss: number; post_update_loss: number; verified: boolean };
  };
  corpus_stats: {
    dataset_name: string;
    total_documents: number;
    total_tokens: number;
    avg_tokens_per_doc: number;
    vocab_before_min_count: number;
    vocab_after_min_count: number;
    min_count_threshold: number;
    in_vocab_curated_skills_count: number;
  };
  training_timing: {
    cbow_seconds: number;
    skipgram_seconds: number;
    skipgram_to_cbow_ratio: number | null;
    hyperparameters: Record<string, string | number>;
    cbow_vocab_size: number;
    skipgram_vocab_size: number;
  };
  frequent_skills_comparison: {
    skill: string;
    frequency: number;
    cbow_top: { word: string; score: number }[];
    skipgram_top: { word: string; score: number }[];
  }[];
  rare_skills_comparison: {
    skill: string;
    frequency: number;
    cbow_top: { word: string; score: number }[];
    skipgram_top: { word: string; score: number }[];
  }[];
  polysemy_check: {
    term: string;
    frequency: number;
    note: string;
    cbow_neighbors: { word: string; score: number }[];
    skipgram_neighbors: { word: string; score: number }[];
  }[];
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, init);
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) {
        message = String(errBody.detail);
      }
    } catch {
      // keep status fallback
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const apiClient = {
  getHealth: () => fetchJson<HealthResponse>('/api/health'),
  getVocab: () => fetchJson<VocabResponse>('/api/vocab'),
  getMarketOverview: () => fetchJson<MarketOverviewResponse>('/api/market/overview'),
  getSkillCard: (skill: string) =>
    fetchJson<SkillIntelligenceCard>(`/api/skills/${encodeURIComponent(skill)}`),
  analyzeCvPdf: (file: File, existingSkills: string[] = []) => {
    const form = new FormData();
    form.append('file', file);
    if (existingSkills.length > 0) {
      form.append('skills', JSON.stringify(existingSkills));
    }
    return fetchJson<CvAnalysisResponse>('/api/analyze-cv', { method: 'POST', body: form });
  },
  analyzeCvSkills: (skills: string[]) =>
    fetchJson<CvAnalysisResponse>('/api/analyze-cv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ skills }),
    }),
  battleMatchSkills: (userSkills: string[], jdText: string) =>
    fetchJson<BattleMatchResponse>('/api/battle-match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_skills: userSkills, jd_text: jdText }),
    }),
  battleMatchPdf: (file: File, jdText: string, existingSkills: string[] = []) => {
    const form = new FormData();
    form.append('file', file);
    form.append('jd_text', jdText);
    if (existingSkills.length > 0) {
      form.append('skills', JSON.stringify(existingSkills));
    }
    return fetchJson<BattleMatchResponse>('/api/battle-match', { method: 'POST', body: form });
  },
  searchJobs: (params: {
    q?: string;
    domain?: string;
    seniority?: string;
    workMode?: string;
    skills?: string[];
    rankByStack?: boolean;
    page?: number;
    pageSize?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.domain) qs.set('domain', params.domain);
    if (params.seniority) qs.set('seniority', params.seniority);
    if (params.workMode) qs.set('work_mode', params.workMode);
    if (params.skills && params.skills.length > 0) {
      qs.set('skills', params.skills.join(','));
    }
    if (params.rankByStack) qs.set('rank_by_stack', 'true');
    qs.set('page', String(params.page ?? 1));
    qs.set('page_size', String(params.pageSize ?? 12));
    return fetchJson<JobSearchResponse>(`/api/jobs/search?${qs.toString()}`);
  },
  getJobDetail: (jobId: number) => fetchJson<JobDetailResponse>(`/api/jobs/${jobId}`),
  translateStack: (skill: string, fromDomain: string, toDomain: string) =>
    fetchJson<StackTranslationResponse>(
      `/api/translate-stack?skill=${encodeURIComponent(skill)}&from_domain=${encodeURIComponent(fromDomain)}&to_domain=${encodeURIComponent(toDomain)}`
    ),
  decodeJd: (text: string, userSkills: string[]) =>
    fetchJson<JdDecodeResponse>('/api/decode-jd', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, user_skills: userSkills }),
    }),
  compareRoles: (roleA: string, roleB: string) =>
    fetchJson<RoleCompareResponse>(
      `/api/roles/compare?role_a=${encodeURIComponent(roleA)}&role_b=${encodeURIComponent(roleB)}`
    ),
  generateRoadmap: (currentSkills: string[], targetSkills: string[], targetRole?: string) =>
    fetchJson<PhasedRoadmapResponse>('/api/roadmap/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        current_skills: currentSkills,
        target_skills: targetSkills,
        target_role: targetRole ?? null,
      }),
    }),
  getMap: (perplexity = 15) =>
    fetchJson<EnrichedMapResponse>(`/api/map?perplexity=${perplexity}`),
  getBenchmarks: () => fetchJson<BenchmarkResponse>('/api/benchmarks'),
};
